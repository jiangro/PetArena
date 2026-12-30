using System;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;

// 授权文件独立于存档。口令只用于解锁原来的签名密钥，不依赖某一台电脑。
internal static class OwnerKey
{
    // 版本 1 固定布局为标识、16 字节盐、16 字节 IV、AES 密文、32 字节认证标签。
    private static readonly byte[] Magic = Encoding.ASCII.GetBytes("PAKEY001");
    private const int HeaderSize = 40, TagSize = 32;
    private static readonly UTF8Encoding Utf8 = new UTF8Encoding(false, true);

    // 使用 Windows 自带的 PBKDF2 实现，避免额外依赖和长时间阻塞界面。
    [DllImport("bcrypt.dll", CharSet = CharSet.Unicode, ExactSpelling = true)]
    private static extern int BCryptOpenAlgorithmProvider(out IntPtr provider, string name, string implementation, uint flags);
    [DllImport("bcrypt.dll")]
    private static extern int BCryptDeriveKeyPBKDF2(IntPtr provider, byte[] password, int length,
        byte[] salt, int saltSize, ulong iterations, [Out] byte[] key, int size, int flags);
    [DllImport("bcrypt.dll")]
    private static extern int BCryptCloseAlgorithmProvider(IntPtr provider, uint flags);

    // 派生独立的加密、认证密钥。盐和迭代数由格式版本约定，不使用用户可控的迭代数。
    private static void Derive(byte[] password, byte[] salt, byte[] keys)
    {
        IntPtr provider;
        if (BCryptOpenAlgorithmProvider(out provider, "SHA256", null, 8) != 0)
            throw new CryptographicException();
        try
        {
            if (BCryptDeriveKeyPBKDF2(provider, password, password.Length, salt, salt.Length,
                600000, keys, keys.Length, 0) != 0) throw new CryptographicException();
        }
        finally { BCryptCloseAlgorithmProvider(provider, 0); }
    }

    // 只有完整的旧版 XML 才允许首次设置。加密文件损坏时绝不退回创建密码流程。
    private static bool Legacy(byte[] data)
    {
        if (data.Take(Magic.Length).SequenceEqual(Magic)) return false;
        string xml = Utf8.GetString(data).TrimStart('\uFEFF').Trim();
        if (xml.StartsWith("<RSAKeyValue>", StringComparison.Ordinal) &&
            xml.EndsWith("</RSAKeyValue>", StringComparison.Ordinal)) return true;
        throw new InvalidDataException("授权文件格式错误，请检查原文件。");
    }

    // 限制文件读取范围，缺少授权文件时不能创建替代身份。
    private static byte[] Read(string file)
    {
        var info = new FileInfo(file);
        if (!info.Exists) throw new IOException("请将 PetArena-Owner.key 放在修改器旁。");
        if (info.Length < 1 || info.Length > 65536) throw new InvalidDataException("授权文件大小异常。");
        return File.ReadAllBytes(file);
    }

    // 只判断当前界面应当显示首次设置还是解锁。
    internal static bool NeedsSetup(string file)
    {
        byte[] data = Read(file);
        try { return Legacy(data); }
        finally { Array.Clear(data, 0, data.Length); }
    }

    // 绑定编译时嵌入的游戏公钥，避免错误私钥被加密后误认为可以签发等级。
    private static RSA Import(byte[] data)
    {
        var rsa = new RSACng();
        try
        {
            rsa.FromXmlString(Utf8.GetString(data).TrimStart('\uFEFF'));
            using (var reader = new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream("owner.json")))
            {
                var expected = new JavaScriptSerializer().Deserialize<System.Collections.Generic.Dictionary<string,string>>(reader.ReadToEnd());
                var actual = rsa.ExportParameters(false);
                if (Base64Url(actual.Modulus) != expected["n"] || Base64Url(actual.Exponent) != expected["e"])
                    throw new InvalidDataException("授权与游戏不匹配。");
            }
            // 仅有公钥的文件无法通过签名自检。
            var signature = rsa.SignData(Magic, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
            if (!rsa.VerifyData(Magic, signature, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1))
                throw new CryptographicException();
            return rsa;
        }
        catch { rsa.Dispose(); throw; }
    }

    // JWK 的整数编码采用无填充的 Base64URL。
    private static string Base64Url(byte[] bytes)
    {
        return Convert.ToBase64String(bytes).TrimEnd('=').Replace('+','-').Replace('/','_');
    }

    // 先加密后认证。解锁时先校验整个头和密文，认证失败时不执行 CBC 解密。
    private static byte[] Transform(byte[] data, byte[] password, bool encrypt)
    {
        var keys = new byte[64];
        var enc = new byte[32];
        var mac = new byte[32];
        try
        {
            byte[] header = new byte[HeaderSize];
            if (encrypt)
            {
                using (var rng = RandomNumberGenerator.Create()) rng.GetBytes(header);
                Magic.CopyTo(header, 0);
            }
            else
            {
                if (data.Length < HeaderSize + 16 + TagSize || (data.Length-HeaderSize-TagSize)%16 != 0 ||
                    !data.Take(Magic.Length).SequenceEqual(Magic)) throw new CryptographicException();
                Array.Copy(data, header, HeaderSize);
            }
            Derive(password, header.Skip(8).Take(16).ToArray(), keys);
            Array.Copy(keys, enc, 32);
            Array.Copy(keys, 32, mac, 0, 32);
            using (var aes = Aes.Create())
            using (var hmac = new HMACSHA256(mac))
            {
                aes.Key = enc;
                aes.IV = header.Skip(24).ToArray();
                aes.Mode = CipherMode.CBC;
                aes.Padding = PaddingMode.PKCS7;
                if (encrypt)
                {
                    using (var writer = aes.CreateEncryptor())
                    {
                        byte[] body = header.Concat(writer.TransformFinalBlock(data, 0, data.Length)).ToArray();
                        return body.Concat(hmac.ComputeHash(body)).ToArray();
                    }
                }
                int length = data.Length - TagSize;
                byte[] tag = hmac.ComputeHash(data, 0, length);
                int mismatch = 0;
                // 固定长度完整比较，避免依据首个错误位置提前返回。
                for (int i = 0; i < TagSize; i++) mismatch |= tag[i] ^ data[length+i];
                if (mismatch != 0) throw new CryptographicException();
                using (var reader = aes.CreateDecryptor())
                    return reader.TransformFinalBlock(data, HeaderSize, length-HeaderSize);
            }
        }
        finally
        {
            Array.Clear(keys, 0, keys.Length);
            Array.Clear(enc, 0, enc.Length);
            Array.Clear(mac, 0, mac.Length);
        }
    }

    // 解密结果仅在内存中导入，退出修改器时由调用方释放 RSA 句柄。
    private static RSA Unlock(byte[] data, byte[] password)
    {
        byte[] plain = Transform(data, password, false);
        try { return Import(plain); }
        finally { Array.Clear(plain, 0, plain.Length); }
    }

    // 首次设置只写加密临时文件。落盘后重新读取、解锁并核验，再在同目录原子替换。
    private static RSA Protect(string file, byte[] original, byte[] password)
    {
        string pending = file + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            byte[] encoded = Transform(original, password, true);
            using (var stream = new FileStream(pending, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                stream.Write(encoded, 0, encoded.Length);
                stream.Flush(true);
            }
            RSA owner = Unlock(Read(pending), password);
            try
            {
                byte[] current = Read(file);
                try
                {
                    if (!current.SequenceEqual(original)) throw new IOException("授权文件已变化，请重开修改器。");
                }
                finally { Array.Clear(current, 0, current.Length); }
                File.Replace(pending, file, null);
                return owner;
            }
            catch { owner.Dispose(); throw; }
        }
        finally { if (File.Exists(pending)) File.Delete(pending); }
    }

    // 不同窗口使用同一把互斥锁。旧的设置窗口不能覆盖已设置密码的授权文件。
    internal static RSA Open(string file, string password, string confirmation)
    {
        if (String.IsNullOrWhiteSpace(password)) throw new ArgumentException("请输入密码。");
        if (confirmation != null && password != confirmation) throw new ArgumentException("两次密码不一致。");
        using (var gate = new Mutex(false, @"Local\PetArena.OwnerKey.Setup"))
        {
            try { if (!gate.WaitOne(0)) throw new IOException("另一窗口正在验证授权，请稍后重试。"); }
            catch (AbandonedMutexException) { /* 上次异常退出后重新读取当前文件。 */ }
            try
            {
                byte[] data = Read(file);
                byte[] secret = Utf8.GetBytes(password);
                try
                {
                    bool setup = Legacy(data);
                    if (setup != (confirmation != null)) throw new IOException("授权状态已变化，请重开修改器。");
                    return setup ? Protect(file, data, secret) : Unlock(data, secret);
                }
                finally
                {
                    Array.Clear(data, 0, data.Length);
                    Array.Clear(secret, 0, secret.Length);
                }
            }
            finally { gate.ReleaseMutex(); }
        }
    }
}
