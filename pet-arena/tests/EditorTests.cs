using System;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Text;
using System.Windows.Forms;

// 文件写入只发生在测试程序旁边的新目录，完全不加载真实游戏存档。
internal static class EditorTests
{
    // 失败时返回清晰位置，避免静默跳过关键断言。
    private static void Check(bool passed, string message)
    {
        if (!passed) throw new Exception(message);
    }

    // 拒绝越界、损坏和并发写入时，原文件必须保持不变。
    private static void Reject(Action action, string message)
    {
        try { action(); }
        catch (Exception) { return; }
        throw new Exception(message);
    }

    // 创建离屏窗口与子控件的句柄，确保未显示的面板也能完整绘制。
    private static void PrepareControls(Control control)
    {
        var handle = control.Handle;
        foreach (Control child in control.Controls) PrepareControls(child);
    }

    // 无需打开可见窗口，在内存中绘制并核对控件状态。
    [STAThread]
    private static int Main()
    {
        try
        {
            string root = AppDomain.CurrentDomain.BaseDirectory;
            string temp = Directory.CreateDirectory(Path.Combine(root, Guid.NewGuid().ToString("N"))).FullName;
            Application.EnableVisualStyles();
            Control.CheckForIllegalCrossThreadCalls = true;
            using (var owner = TestPassword(root, temp))
                TestStore(root, temp, owner);
            return 0;
        }
        catch (Exception e) { Console.Error.WriteLine(e); return 1; }
    }

    // 不显示窗口，检查两种模式的输入框及默认授权状态。
    private static void CheckDialog(string key, int count, string imageFile)
    {
        using (var form = new PasswordForm(key))
        {
            var fields = form.Controls.OfType<TextBox>().ToArray();
            Check(fields.Length == count && fields.All(field => field.UseSystemPasswordChar), "密码框显示异常");
            Check(form.UnlockedKey == null, "未验证就获得授权");
            PrepareControls(form);
            using (var image = new Bitmap(form.Width, form.Height))
            {
                form.DrawToBitmap(image, new Rectangle(Point.Empty, form.Size));
                image.Save(imageFile, System.Drawing.Imaging.ImageFormat.Png);
            }
        }
    }

    // 在隐藏控件上触发真实提交事件，验证后台解锁结束后才允许进入主窗口。
    private static void SubmitPassword(PasswordForm form, string password, bool expected)
    {
        foreach (var field in form.Controls.OfType<TextBox>()) field.Text = password;
        var button = (Button)form.AcceptButton;
        // 无 ShowDialog 主循环，DoEvents 在队列清空后会卸载上下文，每次事件前恢复。
        System.Threading.SynchronizationContext.SetSynchronizationContext(new WindowsFormsSynchronizationContext());
        // 离屏窗体的 PerformClick 会跳过不可见按钮，故通过控件事件触发表单逻辑。
        typeof(Button).GetMethod("OnClick", System.Reflection.BindingFlags.Instance |
            System.Reflection.BindingFlags.NonPublic).Invoke(button, new object[] { EventArgs.Empty });
        var timer = System.Diagnostics.Stopwatch.StartNew();
        while (!button.Enabled && timer.ElapsedMilliseconds < 15000)
        {
            Application.DoEvents();
            System.Threading.Thread.Sleep(10);
        }
        Application.DoEvents();
        Check(button.Enabled && (form.UnlockedKey != null) == expected &&
            (form.DialogResult == DialogResult.OK) == expected, "密码提交后窗口结果错误 " + button.Text +
            " 预期授权=" + expected + " 实际授权=" + (form.UnlockedKey != null) + " 窗口结果=" + form.DialogResult +
            " 等待毫秒=" + timer.ElapsedMilliseconds);
        Check(form.Controls.OfType<TextBox>().All(t => t.TextLength == 0), "提交后仍保留输入");
    }

    // 只使用本轮生成的测试密钥，确认旧授权迁移、错误口令和损坏文件均按预期处理。
    private static System.Security.Cryptography.RSA TestPassword(string root, string temp)
    {
        string key = Path.Combine(root, "disposable.key");
        string password = "测试 " + Guid.NewGuid().ToString("N");
        byte[] original = File.ReadAllBytes(key);
        Check(OwnerKey.NeedsSetup(key), "未识别旧授权");
        CheckDialog(key, 2, Path.Combine(root, "setup.png"));
        Reject(() => OwnerKey.Open(key, " ", " "), "允许空白口令");
        Reject(() => OwnerKey.Open(key, password, "不同"), "接受不一致的口令");
        Reject(() => OwnerKey.Open(key, password, null), "单次输入即可设置口令");
        // 禁止删除共享，模拟授权文件被占用时替换失败，必须保留可重试的原件。
        using (var locked = File.Open(key, FileMode.Open, FileAccess.Read, FileShare.Read))
            Reject(() => OwnerKey.Open(key, password, password), "覆盖了被占用的授权文件");
        Check(File.ReadAllBytes(key).SequenceEqual(original), "设置失败后原授权被更改");
        using (var setup = new PasswordForm(key))
        {
            PrepareControls(setup);
            SubmitPassword(setup, password, true);
            using (var initial = setup.UnlockedKey)
                Check(initial.KeySize == 3072, "未导入原始密钥");
        }
        var encrypted = File.ReadAllBytes(key);
        Check(!OwnerKey.NeedsSetup(key) && !Encoding.ASCII.GetString(encrypted).Contains("RSAKeyValue"), "未加密授权");
        Check(!Directory.GetFiles(root, "disposable.key.*.tmp").Any(), "遗留临时文件");
        CheckDialog(key, 1, Path.Combine(root, "unlock.png"));
        Reject(() => OwnerKey.Open(key, "新", "新"), "允许重复设置");
        Check(File.ReadAllBytes(key).SequenceEqual(encrypted), "解锁失败后改变了授权文件");
        string copy = Path.Combine(temp, "copy.key");
        Reject(() => OwnerKey.NeedsSetup(copy), "缺失文件允许设置");
        var damaged = (byte[])encrypted.Clone();
        damaged[50] ^= 1;
        File.WriteAllBytes(copy, damaged);
        Reject(() => OwnerKey.Open(copy, password, null), "接受损坏密文");
        File.WriteAllBytes(copy, encrypted);
        using (var login = new PasswordForm(copy))
        {
            PrepareControls(login);
            SubmitPassword(login, password + "x", false);
            SubmitPassword(login, password, true);
            Check(File.ReadAllBytes(copy).SequenceEqual(encrypted), "解锁时改动了授权文件");
            Console.WriteLine("PASS password setup, masked fields, failed replacement, rejection, tamper detection and portable unlock");
            return login.UnlockedKey;
        }
    }

    // 用已解锁的测试授权检查调级、恢复和游戏占用保护。
    private static void TestStore(string root, string temp, System.Security.Cryptography.RSA owner)
    {
        var store = new SaveStore(temp, () => new MemoryStream(), owner);
        // 即使没有档案，也可以使用授权签发多项奖励。离屏操作不会触碰系统剪贴板。
        Reject(() => store.IssueGift(new uint[15]), "允许空礼包");
        Reject(() => store.IssueGift(new uint[14]), "允许缺失槽位");
        var amounts = new uint[15];
        amounts[3] = 65536;
        Reject(() => store.IssueGift(amounts), "允许物品溢出");
        using (var gifts = new GiftForm(store))
        {
            PrepareControls(gifts);
            var fields = gifts.Controls.OfType<TextBox>().Where(f => !f.ReadOnly).OrderBy(f => f.TabIndex).ToArray();
            Check(fields.Length == 22 && fields[18].AccessibleName == "至尊神兽召唤符" && fields[17].AccessibleName == "神兽召唤符" && fields[16].AccessibleName == "山海召唤令" && fields[15].AccessibleName == "烛龙逆鳞", "旧奖励槽位出现偏移");
            Check(fields[19].AccessibleName == "齿轮组" && fields[20].AccessibleName == "灵能炉心" &&
                fields[21].AccessibleName == "合金甲片", "机铠零件顺序错误");
            var output = gifts.Controls.OfType<TextBox>().Single(f => f.ReadOnly);
            var issue = gifts.Controls.OfType<Button>().Single(b => b.Text == "生成兑换码");
            var copy = gifts.Controls.OfType<Button>().Single(b => b.Text == "复制兑换码");
            Action generate = () => typeof(Button).GetMethod("OnClick", System.Reflection.BindingFlags.Instance |
                System.Reflection.BindingFlags.NonPublic).Invoke(issue, new object[] { EventArgs.Empty });
            fields[0].Text = "-2";
            generate();
            Check(!copy.Enabled && output.Text == "", "允许负数奖励");
            for (int i = 0; i < amounts.Length; i++)
            {
                amounts[i] = i == 0 ? 500u : (uint)i;
                fields[i].Text = amounts[i].ToString();
            }
            generate();
            Check(copy.Enabled && output.Text.StartsWith("PA1."), "签发礼包失败");
            Check(output.Text != store.IssueGift(amounts), "不同礼包重复编号");
            File.WriteAllText(Path.Combine(root, "gift-test.txt"), output.Text);
            // 对照旧码验证扩展槽，避免界面看似有输入但签名遗漏材料。
            fields[15].Text = "65536";
            generate();
            Check(!copy.Enabled && output.Text == "", "允许逆鳞溢出");
            fields[15].Text = "6";
            generate();
            Check(copy.Enabled && output.Text.StartsWith("PA2."), "签发含逆鳞的多奖励礼包失败");
            File.WriteAllText(Path.Combine(root, "gift-scales.txt"), output.Text);
            // 含令牌时扩展为十七槽，删除数量时恢复旧版签发能力。
            fields[16].Text = "12";
            generate();
            Check(copy.Enabled && output.Text.StartsWith("PA3."), "无法签发召唤令");
            File.WriteAllText(Path.Combine(root, "gift-pact.txt"), output.Text);
            // 普通符和至尊符独立编号，混合签发不能挤掉旧槽位。
            fields[17].Text = "2";
            fields[18].Text = "3";
            generate();
            Check(copy.Enabled && output.Text.StartsWith("PA4."), "无法生成含符礼包");
            File.WriteAllText(Path.Combine(root, "gift-seals.txt"), output.Text);
            // 依次核对物品上限、全量混发和清空后回退旧版。测试仅使用一次性授权。
            fields[19].Text = "65536";
            generate();
            Check(!copy.Enabled && output.Text == "", "允许零件数量溢出");
            fields[19].Text = "1";
            fields[20].Text = "2";
            fields[21].Text = "3";
            generate();
            Check(copy.Enabled && output.Text.StartsWith("PA5.") && output.Text.Length == 600, "无法混发机铠零件");
            File.WriteAllText(Path.Combine(root, "gift-parts.txt"), output.Text);
            for (int i = 19; i < 22; i++) fields[i].Clear();
            generate();
            Check(output.Text.StartsWith("PA4."), "清空零件后仍发新版码");
            fields[17].Clear();
            fields[18].Clear();
            fields[16].Text = "";
            generate();
            fields[3].Text = "9";
            Check(!copy.Enabled && output.Text == "", "更改数量后旧码仍可复制");
            using (var image = new Bitmap(gifts.Width, gifts.Height))
            {
                gifts.DrawToBitmap(image, new Rectangle(Point.Empty, gifts.Size));
                image.Save(Path.Combine(root, "gift.png"), System.Drawing.Imaging.ImageFormat.Png);
            }
            // 单独发放材料，无须添加任何经验、食物或宝箱。
            foreach (var field in fields) field.Clear();
            fields[15].Text = "1";
            generate();
            Check(copy.Enabled && output.Text.StartsWith("PA2."), "无法单发逆鳞");
            File.WriteAllText(Path.Combine(root, "gift-only-scale.txt"), output.Text);
            // 单发至尊符不应要求同时填写普通符或逆鳞。
            fields[15].Clear();
            fields[18].Text = "1";
            generate();
            Check(copy.Enabled && output.Text.StartsWith("PA4."), "无法单发至尊符");
            File.WriteAllText(Path.Combine(root, "gift-only-royal.txt"), output.Text);
            // 每个零件都能单独签发，其他槽位不需要手动填 0。
            fields[18].Clear();
            for (int i = 19; i < 22; i++)
            {
                fields[i].Text = "65535";
                generate();
                Check(copy.Enabled && output.Text.StartsWith("PA5."), "单发机铠材料失败");
                File.WriteAllText(Path.Combine(root, "gift-only-part" + i + ".txt"), output.Text);
                fields[i].Clear();
            }
        }
        Check(store.Read() == null, "无存档时不应创建新档");
        Reject(() => store.Change(2), "无存档也执行了写入");
        var original = File.ReadAllBytes(Path.Combine(root, "sample.pa3"));
        var snapshot = store.Parse(original);
        // 调级只附加签名，所有密文字节保持不变。
        for (int lv = 1; lv <= 50; lv++)
        {
            var edited = snapshot.AtLevel(lv);
            Check(edited.Take(original.Length).SequenceEqual(original), "原密文发生变化");
            Check(store.Parse(edited).Level == lv, "目标等级错误");
        }
        File.WriteAllBytes(Path.Combine(root, "signed.pa3"), snapshot.AtLevel(50));
        Reject(() => snapshot.AtLevel(0), "允许等级 0");
        Reject(() => snapshot.AtLevel(51), "允许等级 51");
        Reject(() => store.Parse(Encoding.UTF8.GetBytes("{}")), "接受了明文");
        File.WriteAllBytes(store.FileName, original);
        Check(store.Read().Level == 30, "读取失败");
        var locked = new SaveStore(temp, () => { throw new IOException("模拟游戏占用"); }, owner);
        locked.Read();
        Reject(() => locked.Change(4), "未拦截游戏占用");
        Check(store.Backups().Length == 0, "拒绝修改时创建了备份");
        store.Change(1);
        var first = store.Backups().Single();
        Check(File.ReadAllBytes(first).SequenceEqual(original), "首次备份不完整");
        Check(store.Read().Level == 1, "降级失败");
        store.Change(50);
        Check(store.Read().Level == 50 && store.Backups().Length == 2, "升至满级失败");
        store.Restore(File.ReadAllBytes(first));
        Check(store.Backups().Length == 3 && File.ReadAllBytes(store.FileName).SequenceEqual(original), "恢复备份失败");
        Check(store.Backups().Any(f => File.ReadAllBytes(f).SequenceEqual(snapshot.AtLevel(50))), "恢复前未保留满级档");
        File.WriteAllBytes(store.FileName, snapshot.AtLevel(12));
        Reject(() => store.Change(15), "覆盖了外部变更");
        Check(store.Read().Level == 12, "外部变更丢失");
        Reject(() => store.Restore(new byte[] { 0 }), "接受了损坏的备份");
        Check(store.Read().Level == 12, "损坏的备份污染了存档");
        var missing = new SaveStore(Directory.CreateDirectory(Path.Combine(temp, "missing")).FullName, () => new MemoryStream(), owner);
        missing.Read();
        missing.Restore(original);
        Check(missing.Read().Level == 30, "文件缺失时恢复失败");
        using (var form = new Editor(store, () => false))
        {
            var controls = form.Controls.OfType<Panel>().SelectMany(p => p.Controls.Cast<Control>()).ToArray();
            var input = controls.OfType<TextBox>().Single();
            var apply = controls.OfType<Button>().Single(b => b.Text == "备份并修改");
            var history = controls.OfType<ComboBox>().Single();
            Check(history.Items.Count == 3 && history.SelectedIndex == 0 &&
                history.Items.Cast<string>().All(item => item.Contains("Lv.") && !item.Contains("save-")),
                "历史备份没有正确显示时间和等级");
            foreach (var s in new[] { "", "12", "0", "51", "-5", "3.5", "1e1", "50级" })
            {
                input.Text = s;
                Check(!apply.Enabled, "输入校验失败 " + s);
            }
            input.Text = "10";
            Check(apply.Enabled, "目标等级有效时按钮不可用");
            PrepareControls(form);
            using (var image = new Bitmap(form.Width, form.Height))
            {
                form.DrawToBitmap(image, new Rectangle(Point.Empty, form.Size));
                image.Save(Path.Combine(root, "preview.png"), System.Drawing.Imaging.ImageFormat.Png);
            }
        }
        using (var blocked = new Editor(store, () => true))
        {
            var controls = blocked.Controls.OfType<Panel>().SelectMany(p => p.Controls.Cast<Control>()).ToArray();
            controls.OfType<TextBox>().Single().Text = "50";
            Check(!controls.OfType<Button>().Any(b => (b.Text == "备份并修改" || b.Text == "恢复备份") && b.Enabled), "游戏运行时仍可写入");
        }
        // 只检查当前主机是否运行游戏，不对真实存档做任何读写。
        Console.WriteLine("Game running: " + GameGuard.Running());
        Console.WriteLine("PASS 1-50, byte preservation, backup, restore, conflicts, invalid saves and UI");
    }
}
