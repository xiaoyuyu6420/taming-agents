# 编译 launcher.exe（无窗口启动器）。只需要在 launcher.cs 有改动时重新运行。
# 用的是 Windows 自带的 .NET Framework 编译器，不需要另装任何东西。
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { throw "找不到 C# 编译器：$csc" }

$out = Join-Path $PSScriptRoot 'launcher.exe'
& $csc /nologo /target:winexe /optimize /codepage:65001 "/out:$out" (Join-Path $PSScriptRoot 'launcher.cs')
if ($LASTEXITCODE -ne 0) { throw '编译失败，看上面的报错。' }

"已生成 $out（$((Get-Item $out).Length) 字节）"
