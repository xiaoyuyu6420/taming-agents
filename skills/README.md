# Skills

按需加载的流程。agent 平时只看到一句描述，触发时才读全文，所以不占常驻上下文。

| skill | 做什么 | 什么时候触发 |
|---|---|---|
| [intake](intake/SKILL.md) | 问诊：一次一问，把模糊想法变成 `BRIEF.md` | 新项目开工，需求还不清 |
| [prior-art](prior-art/SKILL.md) | 找轮子：查现成方案，给“用、改、自研”的判断 | 写新功能、新工具、新项目之前 |
| [accept](accept/SKILL.md) | 验收：只认证据，结论只有三种 | 任何模型或人交付了工作 |

## 安装

把 skill 目录整个复制到你的 agent 读的 skills 目录：

| 工具 | 目录 |
|---|---|
| Codex | `~/.agents/skills/` |
| ZCode | `~/.agents/skills/` 或 `~/.zcode/skills/` |
| Claude Code | `~/.claude/skills/` |

三个 skill 互相独立，可以只装一个。intake 和 accept 最好一起装：前者产出 `BRIEF.md`，后者拿它当验收依据。

## 写新的

一个目录一个 skill，入口是 `SKILL.md`。`description` 一句话写清什么时候触发。正文写“怎么做”，别写成人格。见 [CONTRIBUTING.md](../CONTRIBUTING.md)。
