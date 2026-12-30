using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.IO.Pipes;
using System.Linq;
using System.Text;
using System.Security.Cryptography;
using System.Web.Script.Serialization;
using Map = System.Collections.Generic.Dictionary<string, object>;

// 修改器只解密最小展示摘要。授权文件必须单独携带，绝不从正式版派生私钥。
internal sealed class PetSnapshot
{
    internal const int Min = 1, Max = 50;
    internal readonly int Level;
    internal readonly string Name, Experience, Branch, Idle;
    private readonly string body, hash;
    private static readonly UTF8Encoding Utf8 = new UTF8Encoding(false, true);

    // 仅在本次解锁会话中借用密钥，不从磁盘重复导入。
    private readonly RSA rsa;

    // 签名对象绑定文件摘要和目标等级，重复调级不叠加指令。
    private byte[] Command(int level)
    {
        return Utf8.GetBytes("PetArena.Level.v1\n" + hash + "\n" + level.ToString(CultureInfo.InvariantCulture));
    }

    // 完整校验备份摘要和待执行指令。游戏仍会用原 Windows 账户独立验证完整密文。
    internal PetSnapshot(byte[] bytes, RSA owner)
    {
        if (owner == null) throw new ArgumentNullException("owner");
        rsa = owner;
        string[] parts = Utf8.GetString(bytes).Split('\n');
        if ((parts.Length != 5 && parts.Length != 7) || parts[0] != "PA3")
            throw new InvalidDataException("需要新版加密存档。");
        using (var sha = SHA256.Create())
            hash = Convert.ToBase64String(sha.ComputeHash(Utf8.GetBytes(String.Join("\n", parts.Take(4)))));
        if (parts[4] != hash) throw new InvalidDataException("存档摘要异常。");
        body = String.Join("\n", parts.Take(5));
        var json = Utf8.GetString(rsa.Decrypt(Convert.FromBase64String(parts[2]), RSAEncryptionPadding.OaepSHA256));
        var pet = new JavaScriptSerializer().Deserialize<Map>(json);
        Level = (int)pet["level"];
        Name = (string)pet["name"];
        Experience = Convert.ToString(pet["exp"], CultureInfo.InvariantCulture);
        Branch = Equals(pet["branch"], "armor") ? "铁壁型" : Equals(pet["branch"], "flame") ? "烈焰型" : "未选择";
        Idle = (bool)pet["active"] ? "已开启" : "未开启";
        if (parts.Length == 7)
        {
            Level = Int32.Parse(parts[5], CultureInfo.InvariantCulture);
            if (parts[5] != Level.ToString(CultureInfo.InvariantCulture) ||
                !rsa.VerifyData(Command(Level), Convert.FromBase64String(parts[6]), HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1))
                throw new InvalidDataException("调级签名校验失败。");
        }
        if (Level < Min || Level > Max) throw new InvalidDataException("等级超出范围。");
    }

    // 仅追加签名授权，不解密或重新生成游戏的经验、挂机和进化信息。
    internal byte[] AtLevel(int target)
    {
        if (target < Min || target > Max) throw new ArgumentOutOfRangeException("target", "等级范围为 1–50。");
        var sig = rsa.SignData(Command(target), HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
        return Utf8.GetBytes(body + "\n" + target.ToString(CultureInfo.InvariantCulture) + "\n" + Convert.ToBase64String(sig));
    }
}

// 只在实际保存或恢复期间占用游戏的跨版本管道，平时允许用户随时打开游戏。
internal static class GameGuard
{
    // 兼容没有共享管道的旧便携版，以及开发时的 Electron 主窗口。
    internal static bool Running()
    {
        bool found = false;
        foreach (string name in new[] { "桌宠擂台", "PetArena-Portable", "electron" })
        {
            foreach (var proc in Process.GetProcessesByName(name))
            {
                using (proc)
                {
                    try { if (name != "electron" || proc.MainWindowTitle == "桌宠擂台") found = true; }
                    catch (InvalidOperationException) { /* 检查过程中进程已经退出。 */ }
                }
            }
        }
        return found;
    }

    // 与 electron/instance.cjs 共享管道名，不结束已有进程或连接到游戏。
    internal static IDisposable Acquire()
    {
        if (Running()) throw new IOException("请先完全退出游戏，再重新读取存档。");
        try
        {
            return new NamedPipeServerStream("cn.workbuddy.petarena.instance", PipeDirection.InOut, 1);
        }
        catch (IOException)
        {
            throw new IOException("游戏或另一个修改器正在使用存档，请稍后重新读取。");
        }
    }
}

// 游戏目录只读定位，测试时使用独立临时目录和测试锁，不接触玩家进度。
internal sealed class SaveStore
{
    internal readonly string FileName, BackupDir;
    private readonly Func<IDisposable> acquire;
    private byte[] snapshot;
    private readonly RSA rsa;

    // 所有备份均位于同一磁盘，以便 Windows 原子替换并保留上一份文件。
    internal SaveStore(string folder, Func<IDisposable> guard, RSA owner)
    {
        if (owner == null) throw new ArgumentNullException("owner");
        rsa = owner;
        FileName = Path.Combine(folder, "save.pa3");
        BackupDir = Path.Combine(folder, "protected-backups");
        acquire = guard;
    }

    // 签发通用礼包不需要读取任何存档。只允许固定结构和固定域，不能签任意命令。
    internal string IssueGift(uint[] values)
    {
        if (values == null || (values.Length != 15 && values.Length != 16 && values.Length != 17 && values.Length != 19 && values.Length != 22) || Array.TrueForAll(values, v => v == 0))
            throw new ArgumentException("请至少填写一项奖励。");
        // 选择能容纳非零奖励的最低版本，清空零件后仍可给旧客户端签发。
        bool withParts = values.Length == 22 && (values[19] != 0 || values[20] != 0 || values[21] != 0);
        bool withSeals = values.Length >= 19 && (values[17] != 0 || values[18] != 0);
        bool withTokens = values.Length >= 17 && values[16] != 0;
        bool withScales = values.Length >= 16 && values[15] != 0;
        int count = withParts ? 22 : withSeals ? 19 : withTokens ? 17 : withScales ? 16 : 15;
        string prefix = withParts ? "PA5." : withSeals ? "PA4." : withTokens ? "PA3." : withScales ? "PA2." : "PA1.";
        var id = new byte[16];
        using (var random = RandomNumberGenerator.Create()) random.GetBytes(id);
        using (var stream = new MemoryStream())
        using (var writer = new BinaryWriter(stream))
        {
            // 固定编号与经验后，物品数量均为小端双字节。PA5 末尾依次为齿轮组、灵能炉心和合金甲片。
            writer.Write(id);
            writer.Write(values[0]);
            for (int i = 1; i < count; i++)
            {
                if (values[i] > UInt16.MaxValue) throw new ArgumentException("物品数量不能超过 65535。");
                writer.Write((ushort)values[i]);
            }
            var body = prefix + EncodeGift(stream.ToArray());
            var sig = rsa.SignData(Encoding.ASCII.GetBytes(body), HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
            return body + "." + EncodeGift(sig);
        }
    }

    // 使用无填充的 URL 安全编码，跨聊天工具粘贴时不会把加号当空格。
    private static string EncodeGift(byte[] bytes)
    {
        return Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    }

    // 当前档和历史档必须通过同一份已解锁授权读取。
    internal PetSnapshot Parse(byte[] bytes)
    {
        return new PetSnapshot(bytes, rsa);
    }

    // 记录用户眼前的版本，原档损坏时仍允许选择有效备份恢复。
    internal PetSnapshot Read()
    {
        snapshot = null;
        if (!File.Exists(FileName)) return null;
        snapshot = File.ReadAllBytes(FileName);
        return Parse(snapshot);
    }

    // 列出每次操作保存的快照，最近一次排在最前面。
    internal string[] Backups()
    {
        return Directory.Exists(BackupDir)
            ? Directory.GetFiles(BackupDir, "save-*.pa3").OrderByDescending(f => f, StringComparer.Ordinal).ToArray()
            : new string[0];
    }

    // 只修改点击重新读取时看到的那份存档。
    internal void Change(int target)
    {
        if (snapshot == null) throw new IOException("没有读取到存档，请先运行一次游戏并退出。");
        Commit(Parse(snapshot).AtLevel(target));
    }

    // 用户确认的是整份备份，按原始字节恢复，拒绝使用损坏的备份。
    internal void Restore(byte[] backup)
    {
        Parse(backup);
        Commit(backup);
    }

    // 同目录暂存并刷盘，写入前再次比对原档。替换失败时不降级为直接覆盖。
    private void Commit(byte[] next)
    {
        using (acquire())
        {
            if (snapshot != null && snapshot.SequenceEqual(next)) throw new IOException("存档与目标完全相同，无需写入。");
            string id = Guid.NewGuid().ToString("N");
            string pending = FileName + "." + id + ".tmp";
            try
            {
                using (var file = new FileStream(pending, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                {
                    file.Write(next, 0, next.Length);
                    file.Flush(true);
                }
                if (snapshot == null)
                {
                    // 只用于原档缺失时的恢复，若此时游戏已新建存档，Move 会拒绝覆盖。
                    File.Move(pending, FileName);
                }
                else
                {
                    Directory.CreateDirectory(BackupDir);
                    string stamp = DateTime.Now.ToString("yyyyMMdd-HHmmss-fff", CultureInfo.InvariantCulture);
                    string backup = Path.Combine(BackupDir, "save-" + stamp + "-" + id + ".pa3");
                    if (!File.Exists(FileName) || !snapshot.SequenceEqual(File.ReadAllBytes(FileName)))
                        throw new IOException("存档已发生变化，请重新读取并确认后再操作。");
                    File.Replace(pending, FileName, backup);
                }
                snapshot = next;
            }
            finally
            {
                // 只清除本次操作创建的暂存文件，不删除历史备份。
                if (File.Exists(pending)) File.Delete(pending);
            }
        }
    }
}
