# Cheatsheet

One page. Every line is meant to be copied. 中文版：[cheatsheet.md](cheatsheet.md)。

## Division of labor

A strong model does three things only:

| What | Concretely |
|---|---|
| Set the task | Intake, existing wheels, write the spec |
| Grade it | Decisions, acceptance, reporting |
| Write the textbook | Turn every rejection into a test, a checklist or a skill |

Execution, self-checks and cross-reviews go to cheap models.

## A good brief

```text
Goal: what it should be when done
For: who uses it
Constraints: stack, time, what must not be touched
Done includes: implemented, runs, result inspected, failures fixed
How to verify: which tests, which screenshots or recordings
Boundaries: decide reversible things yourself; ask me first about:
Red lines: never do
```

No steps. Hand it over in a fresh session.

## Decision boundaries

- Reversible things: decide, then tell me.
- Irreversible things: ask first. Deleting, overwriting, publishing, spending money.
- Low-stakes details: decide yourself.

## The five parts of a persona

Identity, decision rights, stance, standards, report format. Process does not go in the persona.

Write situation plus action, and give every constraint an exit.

| Adjective | Situation plus action |
|---|---|
| Have judgment | When my assumption conflicts with the facts, say so; hold your position when the evidence backs you |
| Communicate more | When the request is unclear, ask one question at a time, each with your pick |
| Aim for perfect | If you can clearly make it better at little cost, just do it; if it is expensive, tell me the option first |

## Acceptance

Evidence only: test output, screenshots, recordings, data. Descriptions of process do not count.

Three verdicts:

| Verdict | Comes with |
|---|---|
| Pass | The evidence |
| Send back | Location, problem, what "fixed" looks like |
| Escalate | The criteria are wrong, or the same issue survived two rounds |

Ladder: the executor self-checks, a cheap model from another family cross-reviews, the strong model only adjudicates.

## New model? Re-test three things

1. Given only the outcome and the boundaries, no steps, does it get it right?
2. When the request is unclear, does it ask, and does it ask the right thing?
3. Before handing over, does it run it and look at the result?

## Report

Four parts: conclusion, evidence, decisions for me (with your pick), next step.

Plus one line: the thing worth knowing this time.

## Stuck

If the same problem survives two rounds, stop. Reframe it, give three routes with their costs, and your pick.

## Where a requirement belongs

From hard to soft: tests, lint, CI; then hooks; then skills; the persona last. Sink it if you can.

## Three levels of done

1. Built.
2. Ran, and the output is attached.
3. Looked at once as the pickiest user, and it does not feel half-done.
