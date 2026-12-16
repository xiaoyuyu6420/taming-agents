---
name: intake
description: Intake before a project starts. Ask one question at a time, each with a recommendation, and walk a blind-spot checklist until a vague idea becomes a BRIEF.md (goal, success criteria, non-goals, constraints, taste references, acceptance criteria). Use when the user says "build X" or "let's start" and the request is still unclear.
---

# Intake

Turn one vague sentence into a `BRIEF.md` that both sides agree on, with as few questions as possible.

## When to use

- Use: a new project, a new feature, a request that is one sentence long.
- Skip: simple questions, a throwaway change of a dozen lines.

## How to ask

1. **Look up what can be looked up.** Anything in the codebase, the docs or the previous BRIEF is not a question for the user.
2. **One question at a time.** Each has three parts: a line of context, two or three options, and your pick with one reason. The user can reply "go with your pick" and you continue.
3. **Decide the low-stakes details yourself** and tell the user afterwards what you decided.
4. **Ask until you are confident.** About 95 percent, or until the user says "enough". Usually three to seven questions.

## Blind-spot checklist

Do not ask all of it. Pick the ones this project is most likely to miss:

| Dimension | What to pin down |
|---|---|
| Real goal | Who uses it? What gets better for them? |
| Success criteria | What does 95/100 look like? Which parts are required, which are bonus? |
| Non-goals | What is explicitly out of scope this time? |
| Constraints | Time, budget, stack, platform, compliance |
| Existing wheels | Has anyone built this? Switch to [prior-art](../prior-art/SKILL.md) |
| Risks and unknowns | Where is it most likely to fail? Any irreversible action? |
| Taste references | Like what, not like what? Three references |
| How to verify | What evidence counts: tests, screenshots, recordings, data |

## Output: BRIEF.md

```text
# Project name

## Goal
One or two lines. Who uses it, and what gets better.

## Success criteria
- Required: a checkable condition
- Bonus: a checkable condition

## Non-goals
- What this round does not do

## Constraints
Time, stack, platform, red lines

## Taste references
- Like: something
- Not like: something

## Acceptance criteria
- [ ] Each one decidable by evidence

## Assumptions I made for you
- List them and ask the user to confirm
```

## Wrap-up

- Show the BRIEF to the user and point out the assumptions you made for them.
- Once confirmed, the BRIEF is the only basis for briefs and acceptance. Acceptance uses [accept](../accept/SKILL.md).
