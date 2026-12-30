using System;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Windows.Forms;

// 让所有者在文件属性和窗口标题中识别支持机铠礼包的版本。
[assembly: System.Reflection.AssemblyVersion("2.10.1.0")]
[assembly: System.Reflection.AssemblyFileVersion("2.10.1.0")]

// 独立窗口只操作本机存档，不向游戏注入代码，也不打开局域网连接。
internal sealed class Editor : Form
{
    private static readonly Color Ink = Color.FromArgb(42, 48, 56);
    private static readonly Color Sub = Color.FromArgb(91, 101, 111);
    private static readonly Color Accent = Color.FromArgb(13, 107, 100);
    private readonly SaveStore store;
    private readonly Func<bool> running;
    private readonly Label title, facts, status, feedback;
    private readonly TextBox level;
    private readonly ComboBox history;
    private readonly Button apply, restore;
    private readonly Timer timer = new Timer();
    private PetSnapshot current;
    private bool busy;
    private string[] backups = new string[0];

    // 等级输入和常用进化节点共用同一个文本框，点击节点不会直接改档。
    internal Editor(SaveStore source, Func<bool> isRunning)
    {
        store = source;
        running = isRunning;
        Text = "桌宠擂台 · 授权等级修改器 v2.10.1";
        Font = new Font("Microsoft YaHei UI", 10F);
        BackColor = Color.FromArgb(245, 247, 248);
        ForeColor = Ink;
        FormBorderStyle = FormBorderStyle.FixedSingle;
        StartPosition = FormStartPosition.CenterScreen;
        MaximizeBox = false;
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        AutoScaleDimensions = new SizeF(96, 96);
        AutoScaleMode = AutoScaleMode.Dpi;
        ClientSize = new Size(578, 536);

        Caption(this, "桌宠擂台", 24, 14, 136, 37, 16, true);
        // 礼包签发复用当前已解锁授权，不依赖游戏进程状态，也不会写入本机存档。
        ActionButton(this, "生成兑换码", 171, 15, 145, 36, true, delegate {
            using (var gifts = new GiftForm(store)) gifts.ShowDialog(this);
        });
        status = Caption(this, "", 335, 18, 217, 30, 10, true);
        status.TextAlign = ContentAlignment.MiddleRight;
        var info = Section(66, 91);
        title = Caption(info, "", 16, 8, 365, 35, 13, true);
        facts = Caption(info, "", 16, 45, 496, 32, 10, false);
        ActionButton(info, "重新读取", 404, 10, 110, 34, false, delegate { Reload(); });

        var edit = Section(169, 189);
        Caption(edit, "目标等级", 16, 16, 96, 34, 12, true);
        level = new TextBox { Location = new Point(119, 14), Width = 75, Font = new Font(Font.FontFamily, 14, FontStyle.Bold),
            TextAlign = HorizontalAlignment.Center, ForeColor = Accent, MaxLength = 5, AccessibleName = "目标等级" };
        edit.Controls.Add(level);
        Caption(edit, "1 – 50 级", 207, 15, 105, 32, 10, false);
        apply = ActionButton(edit, "备份并修改", 359, 12, 155, 39, true, Change);
        int x = 16;
        foreach (int node in new[] { 1, 5, 10, 15, 20, 30, 40, 50 })
        {
            int value = node;
            ActionButton(edit, value.ToString(), x, 65, 56, 34, false, delegate { level.Text = value.ToString(); });
            x += 63;
        }
        Caption(edit, "只改等级，保留经验、挂机、分支和机铠进度。", 16, 109, 500, 27, 10, true);
        Caption(edit, "低于 50 级时机铠暂停生效。挂机补算可能立即升级。", 16, 137, 505, 32, 10, false);

        var recovery = Section(370, 99);
        Caption(recovery, "恢复历史存档", 16, 6, 145, 34, 11, true);
        Caption(recovery, "恢复前也会自动备份当前存档", 174, 6, 339, 34, 9, false);
        history = new ComboBox { Left = 16, Top = 49, Width = 360, DropDownStyle = ComboBoxStyle.DropDownList,
            AccessibleName = "历史备份", IntegralHeight = true, MaxDropDownItems = 8 };
        recovery.Controls.Add(history);
        restore = ActionButton(recovery, "恢复备份", 388, 45, 126, 35, false, Restore);
        feedback = Caption(this, "", 24, 475, 530, 54, 10, false);
        level.TextChanged += delegate { UpdateButtons(); };
        history.SelectedIndexChanged += delegate { UpdateButtons(); };
        timer.Interval = 1500;
        timer.Tick += delegate { if (busy != running()) Reload(); };
        FormClosed += delegate { timer.Dispose(); };
        Reload();
        timer.Start();
    }

    // 分组容器将当前存档、调级操作和恢复入口分开，降低误点风险。
    private Panel Section(int top, int height)
    {
        var panel = new Panel { Left = 24, Top = top, Width = 530, Height = height, BackColor = Color.White };
        Controls.Add(panel);
        return panel;
    }

    // 宠物名按原文显示，不把 & 当作快捷键前缀。
    private Label Caption(Control parent, string text, int x, int y, int width, int height, float size, bool bold)
    {
        var label = new Label { Text = text, Bounds = new Rectangle(x, y, width, height), UseMnemonic = false,
            Font = new Font(Font.FontFamily, size, bold ? FontStyle.Bold : FontStyle.Regular),
            ForeColor = bold ? Ink : Sub, TextAlign = ContentAlignment.MiddleLeft, AutoEllipsis = true };
        parent.Controls.Add(label);
        return label;
    }

    // 主操作使用深色按钮，恢复与快速选择保持次要样式。
    private Button ActionButton(Control parent, string text, int x, int y, int width, int height, bool primary, Action action)
    {
        var button = new Button { Text = text, Bounds = new Rectangle(x, y, width, height), FlatStyle = FlatStyle.Flat,
            BackColor = primary ? Accent : Color.FromArgb(237, 244, 243), ForeColor = primary ? Color.White : Accent,
            Cursor = Cursors.Hand };
        button.FlatAppearance.BorderSize = 0;
        button.Click += delegate { action(); };
        parent.Controls.Add(button);
        return button;
    }

    // 游戏开着时仅展示存档摘要，关闭游戏后自动刷新，避免继续使用先前快照。
    private void Reload()
    {
        busy = running();
        status.Text = busy ? "游戏运行中 · 只读" : "游戏已退出";
        status.ForeColor = busy ? Color.FromArgb(173, 86, 25) : Accent;
        current = null;
        string error = null;
        try { current = store.Read(); }
        catch (Exception ex) { error = ex.Message; }
        title.Text = current == null ? "未读取到有效存档" : current.Name + "    Lv." + current.Level;
        facts.Text = current == null ? store.FileName :
            "本级经验  " + current.Experience + "       挂机  " + current.Idle + "       进化  " + current.Branch;
        level.Text = current == null ? "" : current.Level.ToString();
        history.Items.Clear();
        backups = new string[0];
        try
        {
            backups = store.Backups();
            foreach (string file in backups)
            {
                string name = Path.GetFileNameWithoutExtension(file);
                DateTime time;
                string stamp = name.Length > 24 && DateTime.TryParseExact(name.Substring(5, 19), "yyyyMMdd-HHmmss-fff",
                    CultureInfo.InvariantCulture, DateTimeStyles.None, out time) ? time.ToString("yyyy-MM-dd  HH:mm:ss.fff") : name;
                try
                {
                    var saved = store.Parse(File.ReadAllBytes(file));
                    history.Items.Add(stamp + "   " + saved.Name + "   Lv." + saved.Level);
                }
                catch (Exception) { history.Items.Add(stamp + "   无法读取"); }
            }
        }
        catch (Exception ex) { error = ex.Message; }
        if (history.Items.Count == 0) history.Items.Add("暂无备份");
        history.SelectedIndex = 0;
        history.Enabled = backups.Length > 0;
        UpdateButtons();
        if (error != null) feedback.Text = "读取失败。" + error;
    }

    // 严格拒绝小数和越界输入，不静默截断或替换用户输入。
    private bool GetTarget(out int value)
    {
        return int.TryParse(level.Text.Trim(), NumberStyles.None, CultureInfo.InvariantCulture, out value)
            && value >= PetSnapshot.Min && value <= PetSnapshot.Max;
    }

    // 按钮状态只是操作提示，最终写入前 SaveStore 会重新检查存档和游戏锁。
    private void UpdateButtons()
    {
        int target;
        bool valid = GetTarget(out target);
        apply.Enabled = !busy && current != null && valid && target != current.Level;
        restore.Enabled = !busy && history.SelectedIndex >= 0 && history.SelectedIndex < backups.Length;
        feedback.ForeColor = Sub;
        feedback.Text = busy ? "请从桌宠的右键菜单退出游戏。退出后会自动重新读取存档。" :
            current == null ? "请先运行一次游戏并退出，或选择有效的历史备份恢复。" :
            !valid ? "请输入 1 到 50 之间的整数。" :
            target == current.Level ? "输入新等级或点击快捷等级。修改后重新打开游戏即可测试。" :
            "准备将 " + current.Name + " 从 Lv." + current.Level + " 调整至 Lv." + target + "。";
    }

    // 写入完成后立即加载实际结果。发生冲突时不自动重试，等待用户重新确认。
    private void Change()
    {
        int target;
        if (!apply.Enabled || !GetTarget(out target)) return;
        try
        {
            store.Change(target);
            Reload();
            feedback.ForeColor = Accent;
            feedback.Text = "已备份并签发调级授权 Lv." + target + "。重新启动游戏即可测试。";
        }
        catch (Exception ex) { ShowFailure(ex); }
    }

    // 明确提示恢复会回退所有进度，用确认时已验证的备份字节执行恢复。
    private void Restore()
    {
        if (!restore.Enabled) return;
        try
        {
            byte[] backup = File.ReadAllBytes(backups[history.SelectedIndex]);
            var save = store.Parse(backup);
            string confirm = "恢复 " + save.Name + " 的 Lv." + save.Level +
                " 整份备份？\n经验、库存、设置等都会回到备份时的状态。如有当前存档，将先自动备份。";
            if (MessageBox.Show(this, confirm, "确认恢复存档", MessageBoxButtons.YesNo,
                MessageBoxIcon.Question, MessageBoxDefaultButton.Button2) != DialogResult.Yes) return;
            store.Restore(backup);
            Reload();
            feedback.ForeColor = Accent;
            feedback.Text = "已恢复整份历史存档。请重新启动游戏。";
        }
        catch (Exception ex) { ShowFailure(ex); }
    }

    // 显示具体错误，允许用户主动重新读取后继续。
    private void ShowFailure(Exception ex)
    {
        feedback.ForeColor = Color.Firebrick;
        feedback.Text = "操作失败。" + ex.Message;
        MessageBox.Show(this, feedback.Text, Text, MessageBoxButtons.OK, MessageBoxIcon.Warning);
    }

    // 仅使用游戏自身约定的用户数据目录，不需要管理员权限。
    [STAThread]
    private static void Main()
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        // 先验证授权，取消或验证失败均不得读取玩家档案及备份。
        System.Security.Cryptography.RSA owner;
        try
        {
            string keyFile = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "PetArena-Owner.key");
            using (var gate = new PasswordForm(keyFile))
            {
                if (gate.ShowDialog() != DialogResult.OK) return;
                owner = gate.UnlockedKey;
            }
        }
        catch (Exception)
        {
            MessageBox.Show("无法读取授权。请检查同目录的 PetArena-Owner.key 是否存在且完整。", "等级修改器");
            return;
        }
        // 退出后释放签名句柄。下次启动仍须重新输入密码。
        using (owner)
        {
            string folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "pet-arena");
            Application.Run(new Editor(new SaveStore(folder, GameGuard.Acquire, owner), GameGuard.Running));
        }
    }
}
