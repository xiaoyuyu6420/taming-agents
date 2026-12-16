# Taming Agents

> Cheap models get work to 80/100. This handbook is about the other 15 points: how a strong model gets you to 95 while spending as little as possible, and how the human gets better along the way.

**Every technique here comes from a real project and ships with a before/after. Experience without evidence does not get in.**

[中文版](README.md)

## Why this exists

Once AI does the work fast and well, a new question shows up: where does a person get their sense of accomplishment?

My answer is **learning by doing**. Every time I tune an agent, I keep one reusable lesson. The pile grows, the next project uses it, and progress is something I can see without waiting for the market, or for anyone else, to hand out a score.

This handbook is that pile. It is public because I am probably not the only one with the question.

## Three claims

1. **A strong model should only do three things: set the task, grade it, and write the textbook.** Execution goes to cheap models. ([Playbook 01](playbook/01-brain-and-hands.md), Chinese)
2. **The spec is the lever.** The most valuable tokens a strong model spends are on writing the spec. ([Playbook 02](playbook/02-spec-is-leverage.md), Chinese)
3. **Define what done looks like, not how to get there.** The stronger the model, the more room you leave. ([Playbook 03](playbook/03-outcome-over-steps.md), Chinese)

## Built for the strong models of the future

This handbook talks about **strong models** and **cheap models**, not about products. Today's strong models are GPT-6.3 Astra, Claude and Gemini. Next year they will be different, and today's strong model becomes tomorrow's cheap one.

So the playbook is written around roles, not model names. Products appear only as evidence, with a date. When a new model shows up, [Playbook 00](playbook/00-roles-not-models.md) lists three things to re-test. If it passes, keep using the same playbook.

## What is here

| You want | Go to |
|---|---|
| A persona to copy | [The Butler Protocol](persona/butler.md). Tool-agnostic: works with Codex, Claude Code, ZCode or any agent that reads a system prompt |
| Skills to install | [skills/](skills/README.md): `intake`, `prior-art`, `accept` |
| The reasoning behind it | [playbook/](playbook/README.md): one claim per article, with evidence and limits |
| Real cases | [cases/](cases/README.md): context, before, what changed, after, lessons |
| How I learn | [journal/](journal/README.md) |

The playbook, cases and journal are written in Chinese for now. Translations are welcome.

## Evidence rules

- A case must come from a real project. If something was not measured, it says "not measured". No invented numbers.
- External facts carry a source link. Secondhand accounts are marked as such.
- No secrets, private repository names or personal data.

## Community

We talk about tuning agents, review each other's cases, and share new entries there first. To join, [open an issue](https://github.com/xiaoyuyu6420/taming-agents/issues/new?template=join.yml) with one line about the agent you are tuning.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Stuck with an agent that will not behave? [Open a help request](https://github.com/xiaoyuyu6420/taming-agents/issues/new?template=help.yml).

## License

Text is [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Code and skills are [MIT](LICENSE).
