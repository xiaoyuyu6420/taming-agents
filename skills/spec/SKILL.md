---
name: spec
description: Write the brief for an executor. Only the goal, constraints, definition of done, verification, decision boundaries and red lines. No steps. Hand it over in a fresh session. Use before delegating work to another model, another session, or a person.
---

# Brief (spec)

Before handing work off, write one page so the executor never has to come back and ask.

## When to use

- Use: when work goes to another model, another session or another person.
- Skip: a small thing you finish yourself.

## What to write

| Section | What goes in it |
|---|---|
| Goal | What it should be when done, one or two lines |
| For | Who uses it |
| Context | What the executor cannot look up: why this, what was tried |
| Constraints | Stack, time, what must not be touched |
| Done includes | Implemented, runs, result inspected, failures fixed |
| Verify | Which tests to run, which screenshots or recordings to attach |
| Boundaries | What to decide alone, what to ask about first |
| Red lines | What must never happen |

## What not to write

- Steps. Leave them to the executor.
- Your discussion with other people or models.
- Anything the executor can look up.

## Template

```text
Goal:
For:
Context:
Constraints:
Done includes: implemented, runs, result inspected, failures fixed
Verify:
Boundaries: decide reversible things yourself; ask me first about:
Red lines:
```

## How to hand it over

- **Fresh session, brief only.** The executor should not see your discussion with a strong model.
- **Match the leash to the executor.** More room for a strong model, a more detailed spec for a weak one.

## Where it comes from

Intake produces a `BRIEF.md`. See [intake](../intake/SKILL.md). Briefs are split out of it; one BRIEF can become several briefs.
