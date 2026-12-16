---
name: accept
description: Grade delivered work against its acceptance criteria. Evidence only (test results, screenshots, recordings, data), never descriptions of process. The verdict is one of pass, send back, or escalate. Use when any model or person delivers work and someone has to sign off.
---

# Acceptance (accept)

Take the acceptance criteria in the BRIEF and decide whether a piece of work can ship.

## The ladder

Cheapest first. Stop at the first rung that works:

1. **Self-check**: the executor runs tests, lint and build, and pastes the output.
2. **Cross-review**: a second model, preferably not from the same family, looks for problems. It does not fix.
3. **Acceptance**: look only at the evidence pack and the disagreements from cross-review. Not at raw logs.

## How to grade

1. **Walk the acceptance criteria one by one.** Mark each: met, not met, cannot verify.
2. **Then go through it once as the pickiest user**: where does it feel half-done, where does it look bad, where would the user wince.
3. **For UI, games and video, ask for screenshots or recordings** and look at them yourself.

## Three verdicts, nothing else

- **Pass**: list the evidence behind it.
- **Send back**: a fix list. Each item names the location, the problem, and what fixed looks like.
- **Escalate**: the criteria themselves are wrong, or the same issue survived two rounds. Stop, and bring a new plan to the person who decides.

## Red lines

- Do not fix it for the executor, unless the user asks.
- Do not lower the bar because it is "almost done".
- If it cannot be verified, say so. Do not guess.

The reasoning is in the acceptance ladder (Chinese): [验收阶梯](../../playbook/05-acceptance-ladder.md).
