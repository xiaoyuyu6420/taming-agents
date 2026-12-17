<p align="center"><img src=".claude-plugin/icon.png" width="128" alt="Taming Agents"></p>

# Taming Agents · 调教 agent 的实战手册

[![Check](https://github.com/xiaoyuyu6420/taming-agents/actions/workflows/check.yml/badge.svg)](https://github.com/xiaoyuyu6420/taming-agents/actions/workflows/check.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow.svg)](LICENSE)
![skills](https://img.shields.io/badge/skills-6-2dd4bf)
![plugins](https://img.shields.io/badge/plugins-Claude%20Code%20%7C%20Codex%20%7C%20ZCode-f5a524)
![lang](https://img.shields.io/badge/lang-%E4%B8%AD%20%2F%20EN-8b5cf6)

> 便宜模型能把活干到 80 分。这本手册研究剩下那 15 分：怎么让强模型只花小钱把结果推到 95，以及人怎么在这个过程中一起变强。

**不是又一份提示词合集。** 每个手法来自真实项目、带前后对比；每个主张标明出处和它的局限；每条安装路径都实际验过；每次提交都有机器把关。

[English](README.en.md) · [速查表](cheatsheet.md) · [交流群](#交流群) · [参与贡献](CONTRIBUTING.md)

## 你会拿到什么

| 你会拿到 | 它是什么 |
|---|---|
| [管家协议](persona/butler.md) | 一份三十来行、工具无关的人格，任何读 `AGENTS.md` 或系统提示词的 agent 都能用 |
| [六个 skill](skills-zh/README.md) | 问诊、找轮子、任务书、验收、汇报、换思路，中英各一份 |
| [七篇打法](playbook/README.md) | 每篇一个主张，带证据和边界。从“强弱是角色，不是型号”到“平台比提示词可靠” |
| [案例](cases/README.md) 与 [日志](journal/README.md) | 真实项目里的前后对比，和我的学习记录 |

## 为什么可以信

- **三条装法都验过。** ZCode 和 Codex 在本机实际装上了；Claude Code 通过了官方的 `plugin validate --strict`；`npx skills add` 认出了全部六个 skill。
- **主张都有出处。** 一手来源有 [OpenAI 的 GPT-6 指南](https://openai.com/index/practical-guide-building-gpt-6)、[GPT-6.3 Astra 发布说明](https://openai.com/index/introducing-gpt-6-3-astra)、[Codex 子代理文档](https://developers.openai.com/codex/subagents)。研究数字来自 [InfoQ 的报道](https://www.infoq.com/articles/when-spec-driven-development-pays-off)，连同它自己承认的局限（小样本）一起引用。
- **机器把关。** 每次提交，CI 跑 [check.py](scripts/check.py) 和 [selftest_install.py](scripts/selftest_install.py)：front-matter 能被标准 YAML 读、内部链接都能打开、`/butler` 命令和人格一字不差、五份插件清单版本一致、密钥扫描、卸载能逐字节还原。
- **不信就自己验。** 克隆下来三条命令，三十秒：

```bash
python -I scripts/check.py
python -I scripts/selftest_install.py
npx skills add xiaoyuyu6420/taming-agents --list
```

## 怎么装

**当插件装**，一条命令，六个 skill 加一个 `/butler-zh` 命令：

| 工具 | 怎么装 |
|---|---|
| Claude Code | `/plugin marketplace add xiaoyuyu6420/taming-agents`，然后 `/plugin install taming-agents@taming-agents` |
| Codex | `codex plugin marketplace add xiaoyuyu6420/taming-agents`，然后在插件目录里安装 |
| ZCode | 插件市场 → 添加 → 填 `xiaoyuyu6420/taming-agents` → 安装 |
| 任何支持 Agent Skills 的 agent | `npx skills add xiaoyuyu6420/taming-agents` |

装好后输入 `/butler-zh`，当前会话就按管家协议做事。

**让人格常驻**，每句话都生效：

```bash
git clone https://github.com/xiaoyuyu6420/taming-agents
cd taming-agents
python -I scripts/install.py install --target codex    # codex / zcode / claude
```

只依赖 Python 标准库。重复执行会原地更新，改之前自动备份，`uninstall` 能逐字节还原。

**只想抄一份**：[管家协议](persona/butler.md) 整段复制进你的 `AGENTS.md`。

```text
你 ──想要什么──▶ 强模型：出题、判卷、写教材
                  │ 任务书：目标 · 约束 · 验收标准 · 红线
                  ▼
            便宜模型：执行 → 自检 → 互审
                  │ 结论和证据
                  ▼
         强模型验收 ──▶ 汇报：结论 · 证据 · 要拍板的事 · 下一步
```

## 可选扩展

默认安装不装它们，按需自己装。

| 扩展 | 是什么 | 平台 |
|---|---|---|
| [zcode-mcp](extras/zcode-mcp/README.md) | 把本机 ZCode 变成局域网 MCP 服务：另一台机器（或本机 Codex）能派任务给它的 ZCode 去做 | Windows |

## 为什么做这个

AI 把活干得又快又好之后，冒出一个新问题：人从哪里获得成就感？

我的答案是**干中学**。每调教一次 agent，就留下一条能复用的经验。经验越攒越厚，下次项目直接用上。进步是看得见的，不用等市场或别人的认可来给分。

这本手册就是那摞经验。它公开，是因为这个问题应该不止我一个人有。

## 面向未来的强模型

这里说的是**强模型**和**便宜模型**，不是哪个具体产品。今天的强模型是 GPT-6.3 Astra、Claude、Gemini，明年会换人；今天的强模型会变成明天的便宜模型。

所以打法只围绕角色写，不围绕型号写。具体产品只出现在证据里，并且标了日期。出了新模型，按 [打法 00](playbook/00-roles-not-models.md) 的三件事重测一遍，能过就接着用。

## 三个主张

1. **强模型只做三件事：出题、判卷、写教材。** 执行交给便宜模型。→ [打法 01](playbook/01-brain-and-hands.md)
2. **规格是杠杆。** 强模型最值的 token 花在写规格上，规格写得好，便宜模型自己就能多拿一截分数。→ [打法 02](playbook/02-spec-is-leverage.md)
3. **只规定什么算成，不规定怎么做。** 模型越强，越要留白。你守住结果和红线就够了。→ [打法 03](playbook/03-outcome-over-steps.md)

## 案例长什么样

五段固定结构，不凑字数：

| 段落 | 写什么 |
|---|---|
| 背景 | 项目类型、用的模型、当时的目标 |
| 调教前 | 问题是什么，尽量有数字 |
| 调教动作 | 改了人格、提示词、skill、工具还是流程 |
| 调教后 | 变成了什么，和“调教前”用同一把尺子 |
| 学到什么 | 哪些能复用，哪些是这次的特殊情况 |

没有计量的地方就写“未计量”，不补数字。

## 更新节奏

每周至少一条：案例、打法或日志。

## 交流群

聊 agent 调教，互相看案例，新内容先发。

进群方式：[开一个 Issue](https://github.com/xiaoyuyu6420/taming-agents/issues/new?template=join.yml)，写一句你在调什么 agent。我看到后拉你进来。

## 参与贡献

- 投案例、修错字、补翻译：见 [CONTRIBUTING.md](CONTRIBUTING.md)
- 有调不明白的 agent：开一个 [调教门诊](https://github.com/xiaoyuyu6420/taming-agents/issues/new?template=help.yml) Issue，把现象写清楚

## 许可证

文字内容采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.zh-hans)，代码和 skills 采用 [MIT](LICENSE)。随便用，注明出处就行。
