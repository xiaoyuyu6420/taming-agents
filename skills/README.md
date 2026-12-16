# Skills

On-demand procedures. The agent only sees a one-line description until a skill triggers, so they cost nothing in the always-on context.

| Skill | What it does | Triggers when |
|---|---|---|
| [intake](intake/SKILL.md) | Intake: one question at a time, turning a vague idea into a `BRIEF.md` | A new project starts and the request is unclear |
| [prior-art](prior-art/SKILL.md) | Existing wheels: search what already exists, then advise use, adapt or build | Before writing a new feature, tool or project |
| [spec](spec/SKILL.md) | Brief: goal, constraints, done, verification, red lines. No steps | Before handing work to another model, session or person |
| [accept](accept/SKILL.md) | Acceptance: evidence only, three verdicts | Any model or person delivers work |
| [report](report/SKILL.md) | Report: four parts plus one thing worth knowing | When it is time to report |
| [unstick](unstick/SKILL.md) | Unstick: after two failed rounds, stop and reframe | The same problem keeps surviving fixes |

The six skills are independent, so install one or all of them. Together they form a line: intake produces a `BRIEF.md`, prior-art decides which wheels to use, spec writes the brief, accept grades the result, report tells the decision maker, and unstick is for when it jams.

## Install

Any agent that reads Agent Skills:

```bash
npx skills add xiaoyuyu6420/taming-agents
```

From a clone of this repository:

```bash
python -I scripts/install.py skills --target codex --lang en   # codex / zcode / claude
```

Or copy the skill folders by hand:

| Tool | Directory |
|---|---|
| Codex | `~/.agents/skills/` |
| ZCode | `~/.agents/skills/` or `~/.zcode/skills/` |
| Claude Code | `~/.claude/skills/` |
| Antigravity | `~/.gemini/config/skills/` |

The Chinese versions live in [skills-zh](../skills-zh/README.md). The installer never touches a same-named skill it did not install, and uninstall only removes its own.

## Write a new one

One directory per skill, with `SKILL.md` as the entry file. The `description` says in one sentence when it triggers. The body is "how", not a persona. See [CONTRIBUTING.md](../CONTRIBUTING.md).
