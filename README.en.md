<p align="center"><img src=".claude-plugin/icon.png" width="128" alt="Taming Agents"></p>

# Taming Agents

[![Check](https://github.com/xiaoyuyu6420/taming-agents/actions/workflows/check.yml/badge.svg)](https://github.com/xiaoyuyu6420/taming-agents/actions/workflows/check.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow.svg)](LICENSE)
![skills](https://img.shields.io/badge/skills-6-2dd4bf)
![plugins](https://img.shields.io/badge/plugins-Claude%20Code%20%7C%20Codex%20%7C%20ZCode-f5a524)
![lang](https://img.shields.io/badge/lang-EN%20%2F%20%E4%B8%AD-8b5cf6)

> Cheap models get work to 80/100. This handbook is about the other 15 points: how a strong model gets you to 95 while spending as little as possible, and how the human gets better along the way.

**Not another prompt dump.** Every technique comes from a real project with a before/after. Every claim names its source and its limits. Every install path was actually run. Every commit is checked by a machine.

[中文版](README.md) · [Cheatsheet](cheatsheet.en.md) · [Community](#community) · [Contributing](CONTRIBUTING.md)

## What you get

| What you get | What it is |
|---|---|
| [The Butler Protocol](persona/butler.en.md) | A thirty-line, tool-agnostic persona for any agent that reads an `AGENTS.md` or a system prompt |
| [Six skills](skills/README.md) | Intake, prior-art, spec, accept, report, unstick. English and Chinese |
| [Seven playbook articles](playbook/README.md) | One claim each, with evidence and limits. From "roles, not model names" to "the platform beats the prompt" (Chinese) |
| [Cases](cases/README.md) and a [journal](journal/README.md) | Before/after from real projects, and my learning log (Chinese) |

## Why you can trust it

- **All three install paths were run.** ZCode and Codex installed for real on a test machine; Claude Code's official `plugin validate --strict` passes; `npx skills add` finds all six skills.
- **Every claim has a source.** Primary sources include [OpenAI's GPT-6 guide](https://openai.com/index/practical-guide-building-gpt-6), the [GPT-6.3 Astra launch post](https://openai.com/index/introducing-gpt-6-3-astra) and the [Codex subagents docs](https://developers.openai.com/codex/subagents). Research numbers come from [this InfoQ report](https://www.infoq.com/articles/when-spec-driven-development-pays-off), quoted together with the small-sample limits the author states.
- **A machine checks every commit.** CI runs [check.py](scripts/check.py) and [selftest_install.py](scripts/selftest_install.py): front-matter parses as standard YAML, internal links resolve, the `/butler` command matches the persona byte for byte, five plugin manifests share one version, no leaked keys, and uninstall restores the file byte for byte.
- **Do not take our word for it.** Clone it and run three commands in thirty seconds:

```bash
python -I scripts/check.py
python -I scripts/selftest_install.py
npx skills add xiaoyuyu6420/taming-agents --list
```

## How to install

**As a plugin.** One command gets you six skills and a `/butler` command:

| Tool | How |
|---|---|
| Claude Code | `/plugin marketplace add xiaoyuyu6420/taming-agents`, then `/plugin install taming-agents@taming-agents` |
| Codex | `codex plugin marketplace add xiaoyuyu6420/taming-agents`, then install it from the plugins directory |
| ZCode | Plugin Marketplace → Add → `xiaoyuyu6420/taming-agents` → Install |
| Any agent that reads Agent Skills | `npx skills add xiaoyuyu6420/taming-agents` |

Once installed, `/butler` turns the protocol on for the current session.

**Always-on persona.** In effect on every message:

```bash
git clone https://github.com/xiaoyuyu6420/taming-agents
cd taming-agents
python -I scripts/install.py install --target codex --lang en   # codex / zcode / claude
```

Python standard library only. Re-running updates in place, a backup is written before every change, and `uninstall` restores the file byte for byte.

**Prefer to paste?** [The Butler Protocol](persona/butler.en.md) is one block.

```text
you ── what you want ──▶ strong model: set the task, grade it, write the textbook
                           │ brief: goal · constraints · acceptance criteria · red lines
                           ▼
                    cheap models: execute → self-check → cross-review
                           │ conclusion and evidence
                           ▼
              strong model accepts ──▶ report: conclusion · evidence · decisions · next step
```

## Optional extras

Not installed by default. Take what you need.

| Extra | What it is | Platform |
|---|---|---|
| [zcode-mcp](extras/zcode-mcp/README.md) | Expose your local ZCode as a LAN MCP service so another machine (or Codex on the same machine) can dispatch tasks to it. | Windows |

## Why this exists

Once AI does the work fast and well, a new question shows up: where does a person get their sense of accomplishment?

My answer is **learning by doing**. Every time I tune an agent, I keep one reusable lesson. The pile grows, the next project uses it, and progress is something I can see without waiting for the market, or for anyone else, to hand out a score.

This handbook is that pile. It is public because I am probably not the only one with the question.

## Built for the strong models of the future

This handbook talks about **strong models** and **cheap models**, not about products. Today's strong models are GPT-6.3 Astra, Claude and Gemini. Next year they will be different, and today's strong model becomes tomorrow's cheap one.

So the playbook is written around roles, not model names. Products appear only as evidence, with a date. When a new model shows up, [Playbook 00](playbook/00-roles-not-models.md) lists three things to re-test. If it passes, keep using the same playbook.

## Three claims

1. **A strong model should only do three things: set the task, grade it, and write the textbook.** Execution goes to cheap models. ([Playbook 01](playbook/01-brain-and-hands.md))
2. **The spec is the lever.** The most valuable tokens a strong model spends are on writing the spec. ([Playbook 02](playbook/02-spec-is-leverage.md))
3. **Define what done looks like, not how to get there.** The stronger the model, the more room you leave. ([Playbook 03](playbook/03-outcome-over-steps.md))

## Evidence rules

- A case must come from a real project. If something was not measured, it says "not measured". No invented numbers.
- External facts carry a source link. Secondhand accounts are marked as such.
- No secrets, private repository names or personal data. CI checks for all three.

## Community

We talk about tuning agents, review each other's cases, and share new entries there first. To join, [open an issue](https://github.com/xiaoyuyu6420/taming-agents/issues/new?template=join.yml) with one line about the agent you are tuning.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Stuck with an agent that will not behave? [Open a help request](https://github.com/xiaoyuyu6420/taming-agents/issues/new?template=help.yml).

## License

Text is [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Code and skills are [MIT](LICENSE).
