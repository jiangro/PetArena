using System;
using System.Drawing;
using System.Globalization;
using System.Windows.Forms;

// 授权窗口的子页面。只使用内存中的解锁会话，生成后由所有者主动复制分享。
internal sealed class GiftForm : Form
{
    // 固定保留旧版十九个槽位，三件机铠材料按机关城关卡顺序追加。
    private static readonly string[] Names = {
        "经验", "山海灵宝箱", "灵晶", "苹果", "肉干", "牛奶", "铁核桃", "辣条",
        "星光糖", "海苔饭团", "炭烤灵鱼", "瑶池仙桃", "山珍花菇", "鲜肉蒸包", "百花灵蜜", "烛龙逆鳞", "山海召唤令", "神兽召唤符", "至尊神兽召唤符",
        "齿轮组", "灵能炉心", "合金甲片"
    };
    private static readonly Color Pine = Color.FromArgb(13, 107, 100);
    private readonly TextBox[] fields = new TextBox[Names.Length];
    private readonly TextBox output;
    private readonly Label status;
    private readonly Button copy;
    private readonly SaveStore store;

    // 通过显式生成按钮防止按回车意外签发第二个可领取的礼包。
    internal GiftForm(SaveStore source)
    {
        store = source;
        Text = "桌宠擂台 · 生成兑换码 v2.10.1";
        Font = new Font("Microsoft YaHei UI", 10F);
        BackColor = Color.FromArgb(245, 247, 248);
        ForeColor = Color.FromArgb(42, 48, 56);
        FormBorderStyle = FormBorderStyle.FixedDialog;
        StartPosition = FormStartPosition.CenterParent;
        MaximizeBox = MinimizeBox = false;
        AutoScaleDimensions = new SizeF(96, 96);
        AutoScaleMode = AutoScaleMode.Dpi;
        ClientSize = new Size(664, 590);
        var title = Caption("山海赠礼", 22, 12, 155, 40);
        title.Font = new Font(Font.FontFamily, 16, FontStyle.Bold);
        title.ForeColor = Pine;
        Caption("通用礼包    /    每份存档限领一次    /    永久有效", 224, 16, 426, 32);
        Caption("可同时填写多项，留空或填 0 表示不发。满级跳过经验，物品照常发放。", 23, 58, 621, 27);
        for (int i = 0; i < Names.Length; i++)
        {
            // 至尊符占一行并留出版本提示。三项机铠零件在最后一行并排显示。
            int pos = i >= 19 ? i + 2 : i;
            int x = 24 + (pos % 3) * 211, y = 92 + (pos / 3) * 37;
            int labelWidth = i == 18 ? 123 : 88;
            var label = Caption(Names[i], x, y, labelWidth, 29);
            if (i < 3 || i >= 15) label.ForeColor = Pine;
            var field = new TextBox { Bounds = new Rectangle(x + labelWidth + 3, y, 103, 28),
                TextAlign = HorizontalAlignment.Right, AccessibleName = Names[i], TabIndex = i };
            fields[i] = field;
            Controls.Add(field);
            field.TextChanged += delegate { InvalidateCode(); };
        }
        Caption("零件需 v2.10.1，满级后每种各 1 件装配一只。", 260, 314, 392, 29);
        ActionButton("生成兑换码", 24, 390, 153, true, Generate);
        copy = ActionButton("复制兑换码", 186, 390, 148, false, CopyCode);
        copy.Enabled = false;
        ActionButton("全部清空", 516, 390, 122, false, delegate {
            foreach (var f in fields) f.Clear();
            fields[0].Focus();
        });
        output = new TextBox { ReadOnly = true, Multiline = true, ScrollBars = ScrollBars.Vertical,
            Font = new Font("Consolas", 9F), BackColor = Color.White, AccessibleName = "完整兑换码",
            Bounds = new Rectangle(24, 442, 615, 92) };
        Controls.Add(output);
        status = Caption("玩家在游戏「背包 → 兑换码」中粘贴并领取。", 22, 542, 626, 32);
    }

    // 统一字段说明的尺寸，避免界面缩放后文字遮住数量输入框。
    private Label Caption(string text, int x, int y, int w, int h)
    {
        var label = new Label { Text = text, Bounds = new Rectangle(x, y, w, h),
            TextAlign = ContentAlignment.MiddleLeft, AutoEllipsis = true };
        Controls.Add(label);
        return label;
    }

    // 主次操作沿用调级页的按钮样式。
    private Button ActionButton(string text, int x, int y, int width, bool primary, Action action)
    {
        var b = new Button { Text = text, FlatStyle = FlatStyle.Flat, Cursor = Cursors.Hand,
            BackColor = primary ? Pine : Color.FromArgb(225, 238, 234), ForeColor = primary ? Color.White : Pine,
            Bounds = new Rectangle(x, y, width, 38) };
        b.FlatAppearance.BorderSize = 0;
        b.Click += delegate { action(); };
        Controls.Add(b);
        return b;
    }

    // 修改配置后移除上一次签发的文本，避免把两份奖励搞混。
    private void InvalidateCode()
    {
        output.Clear();
        copy.Enabled = false;
        status.Text = "配置已更改，请生成新码。";
        status.ForeColor = Pine;
    }

    // 严格识别整数，不对负数、溢出或小数做静默截断。
    private void Generate()
    {
        InvalidateCode();
        var values = new uint[Names.Length];
        int count = 0;
        for (int i = 0; i < fields.Length; i++)
        {
            string raw = fields[i].Text.Trim();
            if (raw == "") continue;
            if (!UInt32.TryParse(raw, NumberStyles.None, CultureInfo.InvariantCulture, out values[i]) ||
                (i > 0 && values[i] > UInt16.MaxValue))
            {
                status.Text = Names[i] + "请输入 0 到 " + (i == 0 ? "4294967295" : "65535") + " 的整数。";
                status.ForeColor = Color.Firebrick;
                fields[i].Focus();
                return;
            }
            if (values[i] > 0) count++;
        }
        try
        {
            output.Text = store.IssueGift(values);
            copy.Enabled = true;
            // 用实际签发的前缀提示最低客户端版本，防止将混合包误标为旧版可领。
            status.Text = "已生成 " + count + " 项奖励。" + (output.Text.StartsWith("PA5.", StringComparison.Ordinal) ?
                "含机铠零件，需游戏 v2.10.1 或更高版本。" : values[17] > 0 || values[18] > 0 ?
                "含神兽召唤符，需游戏 v2.9.1 或更高版本。" : values[16] > 0 ?
                "含召唤令 ×" + values[16] + "，需游戏 v2.9.0 或更高版本。" : values[15] > 0 ?
                "含烛龙逆鳞 ×" + values[15] + "，需游戏 v2.8.11 或更高版本。" : "普通礼包可供旧版领取。");
        }
        catch (ArgumentException error) { status.ForeColor = Color.Firebrick; status.Text = error.Message; }
        catch (System.Security.Cryptography.CryptographicException)
        {
            status.ForeColor = Color.Firebrick;
            status.Text = "签发失败，请重新解锁修改器。";
        }
    }

    // 只复制签名成品，绝不把授权材料写到剪贴板。
    private void CopyCode()
    {
        try
        {
            Clipboard.SetText(output.Text);
            status.ForeColor = Pine;
            status.Text = "兑换码已复制。可直接发送给玩家，请勿发送授权文件。";
        }
        catch (System.Runtime.InteropServices.ExternalException)
        {
            output.SelectAll();
            output.Focus();
            status.Text = "剪贴板正忙，请按 Ctrl+C 手动复制。";
        }
    }
}
