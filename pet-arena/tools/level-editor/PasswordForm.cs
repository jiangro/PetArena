using System;
using System.Drawing;
using System.Security.Cryptography;
using System.Threading.Tasks;
using System.Windows.Forms;

// 首次设置与后续登录共用入口，授权文件决定是否显示确认框。
internal sealed class PasswordForm : Form
{
    private readonly string file;
    private readonly bool setup;
    private readonly TextBox secret, confirmation;
    private readonly Label message;
    private readonly Button submit, cancel;
    private bool busy;

    // 仅在完成验证后移交密钥给主窗口，由主窗口负责释放。
    internal RSA UnlockedKey { get; private set; }

    // 只读取授权格式，登录前不接触存档。
    internal PasswordForm(string keyFile)
    {
        file = keyFile;
        setup = OwnerKey.NeedsSetup(file);
        Text = "桌宠擂台 · 授权等级修改器";
        Font = new Font("Microsoft YaHei UI", 10F);
        BackColor = Color.FromArgb(245, 247, 248);
        ForeColor = Color.FromArgb(42, 48, 56);
        FormBorderStyle = FormBorderStyle.FixedDialog;
        StartPosition = FormStartPosition.CenterScreen;
        MinimizeBox = MaximizeBox = false;
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        AutoScaleDimensions = new SizeF(96, 96);
        AutoScaleMode = AutoScaleMode.Dpi;
        int bottom = setup ? 278 : 206;
        ClientSize = new Size(462, bottom + 64);
        Controls.Add(new Label {
            Text = setup ? "设置专属密码" : "解锁等级修改器", Font = new Font(Font.FontFamily, 16F, FontStyle.Bold),
            Location = new Point(22, 18), Size = new Size(418, 36)
        });
        Controls.Add(new Label {
            Text = setup ? "将加密并替换同目录下的 PetArena-Owner.key。\n请牢记密码，忘记后无法重置。"
                : "输入专属密码以读取存档、调整等级或恢复备份。",
            ForeColor = Color.FromArgb(91, 101, 111), Location = new Point(23, 60), Size = new Size(416, 46)
        });
        secret = AddField(setup ? "新密码" : "专属密码", bottom - (setup ? 168 : 96));
        if (setup) confirmation = AddField("确认密码", bottom - 96);
        message = new Label { ForeColor = Color.Firebrick, Location = new Point(23, bottom - 36), Size = new Size(418, 29) };
        cancel = new Button { Text = "取消", DialogResult = DialogResult.Cancel, Size = new Size(88, 36),
            Location = new Point(205, bottom), FlatStyle = FlatStyle.Flat };
        submit = new Button { Text = setup ? "加密并进入" : "解锁", Size = new Size(132, 36),
            Location = new Point(305, bottom), FlatStyle = FlatStyle.Flat, ForeColor = Color.White,
            BackColor = Color.FromArgb(13, 107, 100) };
        submit.FlatAppearance.BorderSize = 0;
        Controls.AddRange(new Control[] { message, cancel, submit });
        AcceptButton = submit;
        CancelButton = cancel;
        submit.Click += Submit;
        // 文件验证和原子替换期间禁止重复提交或关闭窗口。
        FormClosing += (sender, args) => { if (busy) args.Cancel = true; };
    }

    // 使用系统密码框，界面和错误消息均不回显输入。
    private TextBox AddField(string caption, int y)
    {
        Controls.Add(new Label { Text = caption, Location = new Point(23, y), Size = new Size(415, 23) });
        var field = new TextBox { UseSystemPasswordChar = true, Location = new Point(25, y + 25), Width = 412 };
        Controls.Add(field);
        return field;
    }

    // 后台派生密钥，失败时清空输入并留在当前窗口，避免泄露口令或私钥解析细节。
    private async void Submit(object sender, EventArgs args)
    {
        if (busy) return;
        string password = secret.Text, repeat = setup ? confirmation.Text : null;
        if (String.IsNullOrWhiteSpace(password) || (setup && password != repeat))
        {
            message.Text = String.IsNullOrWhiteSpace(password) ? "请输入密码。" : "两次输入不一致，请重新确认。";
            if (setup) confirmation.Clear();
            return;
        }
        busy = true;
        secret.Clear();
        secret.Enabled = submit.Enabled = cancel.Enabled = false;
        if (setup) { confirmation.Clear(); confirmation.Enabled = false; }
        message.ForeColor = submit.BackColor;
        message.Text = setup ? "正在加密并核验授权文件…" : "正在验证密码…";
        try
        {
            UnlockedKey = await Task.Run(() => OwnerKey.Open(file, password, repeat));
        }
        catch (Exception)
        {
            message.ForeColor = Color.Firebrick;
            message.Text = setup ? "设置失败，请检查授权文件及目录写入权限后重开。"
                : "解锁失败，请检查密码和授权文件。";
        }
        finally
        {
            password = repeat = null;
            busy = false;
            secret.Enabled = submit.Enabled = cancel.Enabled = true;
            if (setup) confirmation.Enabled = true;
        }
        if (UnlockedKey != null) DialogResult = DialogResult.OK;
        else secret.Focus();
    }
}
