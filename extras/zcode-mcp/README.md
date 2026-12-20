# ZCode 远程派活服务

把这台电脑上的 ZCode 变成一个局域网内可调用的 MCP 服务。另一台机器把任务
（写代码、改文件、跑命令、分析问题）派给这台电脑的 ZCode 执行，用的是这台电脑
的模型套餐。

**启用前请先读[安全边界](#安全边界请如实看待)。** 它本质上是一个带密钥的远程代码执行入口。

> 这是 [taming-agents](../../README.md) 的**可选扩展**，按需安装：默认安装不包含它。

## 从一份新的克隆开始

仓库里故意不放三类东西：接入密钥、运行时数据、第三方程序和编译产物。新机器上克隆后
按下面四步补齐：

```powershell
# 1) 下载网关：官方 release，先核对 SHA256 再解压到 supergateway\ 目录
gh release download v4.4.0 -R supercorp-ai/supergateway -p supergateway-win-x64.zip
(Get-FileHash supergateway-win-x64.zip -Algorithm SHA256).Hash
#   上一行应输出 06C68CD4519C55081A73D39B75994A3D4343984998D1BC598B4175AB278E978D，不符就不要用
Expand-Archive supergateway-win-x64.zip -DestinationPath supergateway
Remove-Item supergateway-win-x64.zip

# 2) 编译无窗口启动器
powershell -ExecutionPolicy Bypass -File build-launcher.ps1

# 3) 生成自己的接入密钥（文件不存在时会新建）
node server.mjs --new-key

# 4) 自检，确认各项都是 OK
node server.mjs --doctor
```

`start.cmd` 里列出的 IP 只是例子，换成你自己这台电脑的。
如果 ZCode 没装在 `C:\Program Files\ZCode`（比如装到了用户目录 `%LOCALAPPDATA%\Programs\ZCode`），
在 `start.cmd` 里设 `ZCODE_REMOTE_ZCODE_CLI` 指向你的 `zcode.cjs` 完整路径。

## 一次性准备

```powershell
# 开放防火墙：只允许另一台机器的 IP 访问（把 IP 换成对方实际的）。会自动弹 UAC 提权。
# 填 Tailscale 的地址（100.x.x.x）也可以，而且流量是加密的。
powershell -ExecutionPolicy Bypass -File open-firewall.ps1 -RemoteAddress 192.0.2.23
```

首次运行 `start.cmd` 时，Windows 会弹"是否允许 supergateway.exe 访问网络"。
**点"取消"。** 点"允许"会变成对所有设备放行，上面这条"只放行那一台"就白做了。
换 IP 时重跑同一条命令即可。

## 日常使用

1. 双击 `start.cmd` 启动服务，关掉窗口就是停止。窗口里会列出本机 IP，
   选和另一台机器同一网段的那个（`start.cmd` 的窗口里会列出来，一般是以太网那块）。
2. 另一台机器按下面的方式接入。

## 另一台机器怎么接

接入密钥在这台电脑的 `api-key.txt` 里，一行一把（32 位随机串）。建议一台设备
发一把，要撤销时只删那一行再重启服务；新增一把用 `node server.mjs --new-key`。

在对方的 MCP 客户端里加一个 HTTP 类型的 MCP 服务器：

- 地址：`http://<这台电脑的IP>:8000/mcp`
- 认证头：`Authorization: Bearer <密钥>`

以 ZCode 为例，在对方的 `~/.zcode/cli/config.json` 里加（这段是按本机的配置格式
推的，还没在另一台机器上实测）：

```json
{
  "mcp": {
    "servers": {
      "zcode-remote": {
        "type": "http",
        "url": "http://192.0.2.152:8000/mcp",
        "headers": { "Authorization": "Bearer 把密钥粘到这里" },
        "timeoutMs": 120000
      }
    }
  }
}
```

Claude Code、Cursor 等其他客户端同理（HTTP 远程 MCP 加 Bearer 认证头）。

接好之后对方会多出 3 个工具：

| 工具 | 用途 |
|---|---|
| `zcode_run` | 派任务。长任务别干等：`waitSeconds` 设 0 立刻拿任务 ID，再调 `zcode_wait` |
| `zcode_wait` | 续等或查进度，每次最多等 55 秒，没跑完就再调一次 |
| `zcode_cancel` | 取消还在跑的任务 |

### zcode_run 的其它参数

| 参数 | 作用 |
|---|---|
| `goal` | `true` = 按 ZCode 的 Goal 模式跑（等价 `zcode --target`）：`prompt` 当成"可校验的目标"，每轮自动验证，没达成会自己继续，直到达成。不能和 `plan` 同用 |
| `workflow` | 让 ZCode 用动态 workflow 编排子代理（等价 `--workflow-mode alwaysOn`）。**只有授权了完全访问才可用**（`mode` 必须同时是 `yolo`）：实测 workflow 起的子代理不继承自主模式的工具限制，所以自主模式和计划模式下传了会被拒绝。不传就是不开 |
| `model` | 这次任务用哪个模型，写成"供应商/模型"，供应商可以写名称也可以写 id（如 `octopus/deepseek-v4.1-flash`）。只能用这台电脑上**自己配置的个人供应商**里启用着的模型；填错直接报错，不会悄悄换模型。不填用服务端默认（见下面[默认模型](#默认模型)），再没有就用 ZCode 自己的默认 |

### 常用打法（MCP 的 instructions 里也写了，调用方模型能直接看到）

1. **强模型定计划，ZCode 实现**：把计划原文放进 `prompt`，`mode` 用 `guarded`。
2. **先调研/出方案**：`mode: "plan"`，尽量只读。
3. **多轮迭代才能做完的活**：`goal: true`，`prompt` 写成可校验的目标（"修好所有 TS 编译错误并让测试全过"）。
4. **让它动态编排子代理**：`workflow: "alwaysOn"`，仅在服务端授权了完全访问时可用（`mode` 同时用 `yolo`）。
5. **指定模型**：`model: "供应商/模型"`。

### 默认模型

不指定 `model` 时用哪个模型，由 `ZCODE_REMOTE_MODEL` 决定；仓库里的默认值是空（= ZCode 自己的默认）。
这台电脑自己的设置写在 `local.cmd` 里（`start.cmd` 会自动读，不进仓库），例如：

```bat
set ZCODE_REMOTE_MODEL=octopus/deepseek-v4.1-flash
```

`node server.mjs --doctor` 会列出这台电脑上能填的"供应商/模型"，并检查默认模型是否可用。

想限制对方能用哪些模型（比如只许用便宜的）：在 `local.cmd` 里设一份白名单，多个用 `;` 分隔。
不在名单里的模型会被直接拒绝；不设就是不限制。

```bat
set ZCODE_REMOTE_MODEL_ALLOW=octopus/deepseek-v4.1-flash
```

要点：

- **路径都是这台电脑的路径。** 不传 `cwd` 就在 `workspace\` 目录里干活；要让它从
  别的项目目录开始，在 `start.cmd` 里把路径加进 `ALLOW_ROOTS`（分号分隔）后重启。
  注意这只约束起点，不限制 ZCode 能访问的范围。
- **默认是自主模式。** `mode` 由对方调用时传，不传用 `start.cmd` 里的 `DEFAULT_MODE`（默认
  自主模式）。三种模式，叫法和桌面 App 一致：
  - `guarded` 自主模式：自动干活；ZCode 觉得有风险的操作会要求授权，没人值守时会被拒绝。
    不带会话管理工具和 Node REPL，碰不到这台电脑上的其他会话。
  - `plan` 计划模式：尽量只读分析，但不是强制。
  - `yolo` 完全访问：什么都不再询问。**必须由你授权**：`start.cmd` 里 `FULL_ACCESS=on`
    才可用。默认 `off`，对方传 `yolo` 会被拒绝。
- **续聊**：结果里的会话 ID 传给下次 `zcode_run` 的 `resume`，ZCode 记得之前聊过什么。
- **把要求写清楚**：没人在场回答它的反问。

## 运维

```powershell
node server.mjs --doctor    # 自检：配置、启动器、密钥、完全访问是否已授权、服务是否在跑、防火墙规则
node server.mjs --smoke     # 自检 + 真跑一个最小任务（消耗一点套餐额度）。ZCode 升级后跑一次
node server.mjs --new-key   # 追加一把接入密钥
```

- 派任务报"没有可用的模型配置"：在这台电脑打开 ZCode 桌面 App，确认已登录并选好模型。
- 报限流提示：套餐请求太频繁，等一会儿再派。
- `launcher.exe` 被安全软件误删时，运行 `build-launcher.ps1` 重新生成。
- 任务记录在 `jobs\` 下，每个任务一个目录，含完整输出，保留 3 天后自动清理。
- 默认模型填错：`--doctor` 的"默认模型"一栏会写明原因；派任务也会直接报错，不会退回别的模型。
- 任务结果里"模型"一行是 ZCode **实际使用**的模型（从它的调用日志里读的）；指定的没生效会标 ⚠。

## 安全边界（请如实看待）

- **默认自主模式，完全访问要你授权。** 调用方默认只能用自主模式或计划模式。`yolo` 完全
  访问只有在 `start.cmd` 里 `FULL_ACCESS=on` 时才可用：那是你给调用方的授权，授权后对方
  可以按任务自己选用。
- **自主模式不带会话管理工具、Node REPL 和 workflow 工具。** 已实测：派来的会话里这些工具不存在，
  也调不到；它起的普通子代理同样没有，所以它没法通过这些工具去看或操作你的其他会话。
  workflow 要单独说：它起的子代理**不继承**这份限制（实测能拿到 Node REPL），所以自主模式和计划模式下
  workflow 整个不可用，只有授权完全访问后才能用。
- **模型只能在你配好的个人供应商里选。** 对方可以用 `model` 让这台电脑用你配置的任何一个个人模型，
  包括贵的；想限制开销，就在 ZCode 里只启用一个便宜的供应商，或者用 `ZCODE_REMOTE_MODEL_ALLOW`
  设一份白名单。套餐自带的账号模型指定不了。
  给任务指定模型时，会在该任务的 `jobs\<任务ID>\` 下临时放一份 `~/.zcode/v2/provider_config.json`
  的副本（里面有你的 API key），任务结束即删。
- **但这不是沙箱。自主模式下它仍然：**
  - 能读这台电脑上你这个账户能读的任何文件，包括各种登录凭证；
  - 能执行命令。"有风险的操作会要求授权"靠的是 ZCode 自己的判断，它没判断为风险的命令
    会直接执行；理论上也能用命令直接读磁盘上的会话数据库。
- **计划模式不是强制只读**，只是让 ZCode 尽量不改文件。
- **明文传输。** 局域网内密钥和任务内容不加密，跨不可信网络请走 Tailscale 地址。
- 所以：只开放给完全信任的机器；一台设备一把密钥；`FULL_ACCESS` 保持 `off`，确有需要再开；
  不用时关掉 `start.cmd` 窗口；怀疑泄露就删掉对应那一行密钥并重启。

## 已知局限

- 取消和超时是按"进程树"杀进程，任务自己分离出去的子进程（比如它启动的开发服务器）
  可能杀不干净。
- 被取消或超时终止的任务不能续聊，因为没拿到会话 ID。
- 任务描述含糊时 ZCode 可能"反问"，但没人在场，会卡多久没有验证。
- 依赖 ZCode 未公开的内部细节（模型配置路径、`--json` 输出格式、模式语义），升级后
  可能悄悄失效，所以升级后跑一次 `--smoke`。
- 派来的会话没有内置的联网搜索工具，要联网查资料得让它用 tavily。
- 指定模型用的不是 ZCode 的正式接口，而是它无头模式"按顺序取第一个可用模型"的行为：
  没有选模型的参数，写进个人模型配置的 `defaultModelSelection` 也被忽略（0.18.4 实测）。
  所以这里的做法是给任务单独备一份配置副本，把目标供应商和模型排到最前。ZCode 升级后可能失效，
  结果里的 ⚠ 就是在提示这种情况。也指定不了推理强度（用该模型自己的默认档）。
- workflow 的工具要模型先加载 dynamic-workflows 技能才会出现，服务会在开了 workflow 的任务说明里补一句提醒；
  `onDemand` 档需要有人在键盘前确认，无人值守时用不了，所以不接受。

## 文件说明

标 ⛔ 的不在仓库里，克隆后按上面"从一份新的克隆开始"补齐。

| 文件 | 作用 |
|---|---|
| `server.mjs` | 服务本体：3 个工具、任务落盘、经 WMI 和启动器拉起后台执行器 |
| `launcher.exe` ⛔ / `launcher.cs` | 无窗口启动器及其源码。WMI 直接创建控制台程序会弹黑窗，所以由它转手 |
| `build-launcher.ps1` | 重新编译启动器（用 Windows 自带的 .NET 编译器，不用另装东西） |
| `start.cmd` | 一键启动网关和服务，窗口关闭即停止 |
| `open-firewall.ps1` | 防火墙只放行指定 IP，需运行一次，自动提权 |
| `api-key.txt` ⛔ | 接入密钥，一行一把 |
| `supergateway\` ⛔ | 网关（stdio MCP 转 HTTP），v4.4.0 |
| `workspace\` ⛔ | 默认工作区，服务自动建 |
| `jobs\` ⛔ | 任务记录，服务自动建，3 天后自动清理 |
| `sessions.json` ⛔ | 本服务创建过的会话索引，续聊用，保留 60 天 |
| `local.cmd` ⛔ | 这台电脑自己的设置（如默认模型），由 `start.cmd` 自动读取 |
| `*.bak-*` ⛔ | 本地修改前的旧版本备份（不在仓库里），确认没问题后可以删 |

## 许可

同 taming-agents：代码 MIT，文字 CC BY 4.0。
