<p align="center"><img src=".claude-plugin/icon.png" width="128" alt="Taming Agents"></p>

# Taming Agents

[![Check](https://github.com/xiaoyuyu6420/taming-agents/actions/workflows/check.yml/badge.svg)](https://github.com/xiaoyuyu6420/taming-agents/actions/workflows/check.yml)
[中文版](README.md) · [Cheatsheet](cheatsheet.en.md) · [Community](#community) · [Contributing](CONTRIBUTING.md)

> Cheap models get work to 80/100. This handbook is about the other 15 points: how a strong model gets you to 95 while spending as little as possible, and how the human gets better along the way.

**Every technique here comes from a real project and ships with a before/after. Experience without evidence does not get in.**

## How to install

**As a plugin.** One command gets you six skills and a `/butler` command:

| Tool | How |
|---|---|
| Claude Code | `/plugin marketplace add xiaoyuyu6420/taming-agents`, then `/plugin install taming-agents@taming-agents` |
| Codex | `codex plugin marketplace add xiaoyuyu6420/taming-agents`, then install it from the plugins directory |
| ZCode | Plugin Marketplace → Add → `xiaoyuyu6420/taming-agents` → Install |
| Any agent that reads Agent Skills | `npx skills add xiaoyuyu6420/taming-agents` |

Once installed, `/butler` turns the protocol on for the current session. All three paths were checked: ZCode and Codex were installed for real on a test machine, and the package passes Claude Code's official `plugin validate --strict`.

**Always-on persona.** In effect on every message:

```bash
git clone https://github.com/xiaoyuyu6420/taming-agents
cd taming-agents
python -I scripts/install.py install --target codex --lang en   # codex / zcode / claude
```

Python standard library only. Re-running updates in place, a backup is written before every change, and `uninstall` restores the file byte for byte.

**Prefer to paste?** [The Butler Protocol](persona/butler.en.md) is one block for any `AGENTS.md` or system prompt.

```text
you ── what you want ──▶ strong model: set the task, grade it, write the textbook
                           │ brief: goal · constraints · acceptance criteria · red lines
                           ▼
                    cheap models: execute → self-check → cross-review
                           │ conclusion and evidence
                           ▼
              strong model accepts ──▶ report: conclusion · evidence · decisions · next step
```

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

## What is here

| You want | Go to |
|---|---|
| The whole thing on one page | [Cheatsheet](cheatsheet.en.md) |
| A persona to copy | [The Butler Protocol](persona/butler.en.md). Tool-agnostic |
| Skills to install | [skills/](skills/README.md): `intake`, `prior-art`, `spec`, `accept`, `report`, `unstick` |
| The reasoning behind it | [playbook/](playbook/README.md): one claim per article, with evidence and limits |
| Real cases | [cases/](cases/README.md): context, before, what changed, after, lessons |
| How I learn | [journal/](journal/README.md) |

The playbook, cases, journal and skills are written in Chinese for now. Translations are welcome.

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
