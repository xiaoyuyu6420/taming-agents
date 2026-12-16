---
name: unstick
description: Change route when stuck. After two failed rounds on the same problem, stop, reframe it, and give two or three different routes with their costs and a pick. Use when the same fix keeps failing, or when the user says it is still not right without being able to say why.
---

# Unstick

Two rounds failed. The third round should not be "try harder".

## When to use

- The same problem is still there after two rounds of changes.
- The same error has been investigated for a long time with no lead.
- The user says "still not right" but cannot say what is wrong.

## Steps

1. **Stop.** Do not push harder on the same route.
2. **Write down the sticking point** in one line. What was tried, and why each attempt failed.
3. **Reframe the question.** Ask it differently:
   - Is this the wrong question? What is the thing we actually need solved?
   - Is a constraint too tight? Which one can be loosened?
   - Is the solution too clever? Is there a dumb approach that solves eighty percent?
4. **Give two or three different routes.** For each: the approach, the cost, the worst case.
5. **Add your pick**, with one reason.

## Output

```text
Sticking point: one line
Tried: A failed because…; B failed because…

Route 1: <approach>   Cost: <…>   Worst case: <…>
Route 2: <approach>   Cost: <…>   Worst case: <…>
Route 3: <approach>   Cost: <…>   Worst case: <…>

Pick: route N, because…
```

## Boundaries

- **Loosen the method, never the bottom line.** Safety and compliance red lines stay.
- **Small problems do not need this.** Just fix them.
- **Still stuck after reframing?** Take this output to the person who decides. Do not grind alone.
