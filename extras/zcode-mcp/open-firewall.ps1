# 开放防火墙：只允许指定的另一台机器访问本机的 ZCode MCP 网关端口。
# 需要管理员权限，只需运行一次；不是管理员时会自动弹 UAC 提权。
# 用法:  powershell -ExecutionPolicy Bypass -File open-firewall.ps1 -RemoteAddress 192.0.2.23
param(
  [Parameter(Mandatory = $true)][string]$RemoteAddress,   # 另一台机器的 IP
  [int]$Port = 8000,
  [string]$ResultFile = ''   # 内部用：提权后的窗口一闪就关，结果写进这个文件带回来显示
)

# 只接受 IP 的写法：这个值会被拼进提权后的命令行，不能让它带进别的东西
if ($RemoteAddress -notmatch '^[0-9a-fA-F:.]+$') {
  throw 'RemoteAddress 只能是 IP 地址，例如 192.0.2.23'
}
$exe = Join-Path $PSScriptRoot 'supergateway\supergateway.exe'
if (-not (Test-Path $exe)) { throw "找不到 $exe" }
$ruleName = "ZCode MCP (LAN) $Port"
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $isAdmin) {
  # 把参数原样带给提权后的自己，等它跑完再把结果读回来显示
  $ResultFile = [IO.Path]::GetTempFileName()
  try {
    Start-Process powershell -Verb RunAs -Wait -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -RemoteAddress $RemoteAddress -Port $Port -ResultFile `"$ResultFile`""
  } catch {
    Write-Host '提权被取消，防火墙没有改动。'
    exit 1
  }
  Get-Content $ResultFile -ErrorAction SilentlyContinue | ForEach-Object { Write-Host $_ }
  Remove-Item $ResultFile -ErrorAction SilentlyContinue
  exit
}

function Say($line) {
  if ($ResultFile) { Add-Content -Path $ResultFile -Value $line -Encoding UTF8 }
  Write-Host $line
}

# 同名规则先删再加：换 IP 时直接重跑这条命令即可
Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue | Remove-NetFirewallRule
New-NetFirewallRule -DisplayName $ruleName -Direction Inbound -Action Allow -Program $exe `
  -Protocol TCP -LocalPort $Port -Profile Private -RemoteAddress $RemoteAddress | Out-Null
Say "已开放端口 $Port，只允许 $RemoteAddress 访问。"

# 如果系统里还有别的规则对这个程序放行（比如首次启动时在 Windows 弹窗里点了"允许访问"），
# 上面这条"只放行指定 IP"就被架空了，这里查一遍并提醒
$others = Get-NetFirewallApplicationFilter -Program $exe -ErrorAction SilentlyContinue | Get-NetFirewallRule |
  Where-Object { $_.Direction -eq 'Inbound' -and $_.Action -eq 'Allow' -and $_.Enabled -eq 'True' -and $_.DisplayName -ne $ruleName }
if ($others) {
  Say ''
  Say '注意：还有别的规则对这个程序放行，会绕过上面的 IP 限制。建议到"高级安全 Windows Defender 防火墙 → 入站规则"里删掉：'
  $others | ForEach-Object { Say ("  - {0}（来源：{1}）" -f $_.DisplayName, (($_ | Get-NetFirewallAddressFilter).RemoteAddress -join ',')) }
}
