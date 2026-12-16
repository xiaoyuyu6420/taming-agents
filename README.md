# Taming Agents · 调教 agent 的实战手册

[![Check](https://github.com/xiaoyuyu6420/taming-agents/actions/workflows/check.yml/badge.svg)](https://github.com/xiaoyuyu6420/taming-agents/actions/workflows/check.yml)
[English](README.en.md) · [速查表](cheatsheet.md) · [交流群](#交流群) · [参与贡献](CONTRIBUTING.md)

> 便宜模型能把活干到 80 分。这本手册研究剩下那 15 分：怎么让强模型只花小钱把结果推到 95，以及人怎么在这个过程中一起变强。

**每个手法都来自真实项目，带前后对比。没有证据的经验不收。**

## 30 秒装上

```bash
git clone https://github.com/xiaoyuyu6420/taming-agents
cd taming-agents
python -I scripts/install.py install --target codex    # codex / zcode / claude
python -I scripts/install.py skills --target codex
```

第一行装人格，第二行装六个 skill。只依赖 Python 标准库。重复执行会原地更新，改之前自动备份，`uninstall` 能逐字节还原。

不想装？[管家协议](persona/butler.md) 整段复制进你的 `AGENTS.md` 也行。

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

## 怎么用

| 你想要 | 去哪 |
|---|---|
| 一页看完全部要点 | [速查表](cheatsheet.md) |
| 直接抄一份人格 | [管家协议](persona/butler.md)，工具无关，任何读 `AGENTS.md` 或系统提示词的 agent 都能用。英文版：[The Butler Protocol](persona/butler.en.md) |
| 装上就能用的技能 | [skills/](skills/README.md)：问诊、找轮子、任务书、验收、汇报、换思路 |
| 弄懂背后的打法 | [playbook/](playbook/README.md)：每篇一个主张，带证据和边界 |
| 看真实案例 | [cases/](cases/README.md)：背景、调教前、调教动作、调教后、学到什么 |
| 看我怎么学 | [journal/](journal/README.md)：成长记录 |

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
