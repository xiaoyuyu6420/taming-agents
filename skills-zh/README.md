# Skills（中文版）

按需加载的流程。agent 平时只看到一句描述，触发时才读全文，所以不占常驻上下文。英文版在 [skills/](../skills/README.md)，两边一一对应。

| skill | 做什么 | 什么时候触发 |
|---|---|---|
| [intake](intake/SKILL.md) | 问诊：一次一问，把模糊想法变成 `BRIEF.md` | 新项目开工，需求还不清 |
| [prior-art](prior-art/SKILL.md) | 找轮子：查现成方案，给“用、改、自研”的判断 | 写新功能、新工具、新项目之前 |
| [spec](spec/SKILL.md) | 任务书：只写目标、约束、完成标准、红线，不写步骤 | 要把一件事派给别人或别的模型之前 |
| [accept](accept/SKILL.md) | 验收：只认证据，结论只有三种 | 任何模型或人交付了工作 |
| [report](report/SKILL.md) | 汇报：四段，外加一条“这次值得知道的事” | 做完一项工作要汇报 |
| [unstick](unstick/SKILL.md) | 换思路：两轮不过就停，重新定义问题 | 反复修同一个问题没有进展 |

六个 skill 互相独立，可以只装一个。接起来是一条线：intake 产出 `BRIEF.md`，prior-art 决定用什么轮子，spec 写任务书，accept 验收，report 汇报，卡住了用 unstick。

## 安装

在仓库根目录：

    python -I scripts/install.py skills --target codex    # codex / zcode / claude，默认装中文版

或者手动把 skill 目录复制到你的 agent 读的 skills 目录：

| 工具 | 目录 |
|---|---|
| Codex | `~/.agents/skills/` |
| ZCode | `~/.agents/skills/` 或 `~/.zcode/skills/` |
| Claude Code | `~/.claude/skills/` |
| Antigravity | `~/.gemini/config/skills/` |

安装脚本不会碰同名的别的 skill，卸载时也只卸自己装的那些。

## 写新的

英文放 `skills/<name>/SKILL.md`，中文放 `skills-zh/<name>/SKILL.md`，目录名相同。`description` 一句话写清什么时候触发。正文写“怎么做”，别写成人格。见 [CONTRIBUTING.md](../CONTRIBUTING.md)。
