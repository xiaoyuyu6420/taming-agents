// 无窗口启动器。由 WMI 创建（它是图形界面类型的程序，本身没有控制台窗口），
// 再用"不创建窗口"的方式启动真正要跑的命令，等命令结束后用它的退出码退出。
//
// 为什么需要它：执行器必须由 WMI 创建才能躲开网关的进程树清理（见 server.mjs），
// 而 WMI 创建普通控制台程序会带一个可见的黑色窗口，且本机不接受 WMI 的"隐藏窗口"参数。
//
// 用法:   launcher.exe <程序> [参数...]
// 重新编译: powershell -ExecutionPolicy Bypass -File build-launcher.ps1
using System;
using System.Diagnostics;
using System.Text;

static class Launcher
{
    static int Main(string[] args)
    {
        if (args.Length == 0) return 2;
        var rest = new StringBuilder();
        for (int i = 1; i < args.Length; i++)
        {
            if (i > 1) rest.Append(' ');
            rest.Append(Quote(args[i]));
        }
        var psi = new ProcessStartInfo(args[0], rest.ToString());
        psi.UseShellExecute = false;
        psi.CreateNoWindow = true;
        try
        {
            using (var p = Process.Start(psi))
            {
                p.WaitForExit();
                return p.ExitCode;
            }
        }
        catch { return 127; }
    }

    // 按 Windows 命令行的解析规则给参数加引号（反斜杠只在引号前才需要翻倍）
    static string Quote(string a)
    {
        var sb = new StringBuilder();
        sb.Append('"');
        int bs = 0;
        foreach (char c in a)
        {
            if (c == '\\') { bs++; continue; }
            if (c == '"') { sb.Append('\\', bs * 2 + 1); sb.Append('"'); bs = 0; continue; }
            sb.Append('\\', bs); bs = 0; sb.Append(c);
        }
        sb.Append('\\', bs * 2);
        sb.Append('"');
        return sb.ToString();
    }
}
