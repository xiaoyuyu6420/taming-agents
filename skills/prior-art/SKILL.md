---
name: prior-art
description: Look for existing wheels before building one. Before starting a project or choosing a stack, search existing solutions, libraries and prior experience, then advise use, adapt or build, with reasons. Use before writing a new feature, tool or project.
---

# Existing wheels (prior-art)

Before building, answer one question: has anyone done this already? Should we use it, adapt it, or build our own?

## When to use

- Use: starting a project, adding a feature, about to write something that "should already exist".
- Skip: a throwaway script of a dozen lines.

## Steps

1. **Split into keywords.** Three to five searchable groups, in the user's language and in English. Include the feature name, a guess at library names, competitor names and the academic term.
2. **Find products first, experience second.** Products: code hosting, package registries such as npm or PyPI, awesome lists. Experience: forums, blogs, papers.
3. **For each candidate, check five things**: last commit or release, license, fit with the current stack, maintainer and community size, known pitfalls.
4. **Compare at most five candidates.** One line each: which requirements it meets, what is missing, cost to adopt.
5. **Advise**: use, adapt, or build. One reason, and the worst case.

## Output

```text
Verdict: use X, or adapt X, or build. Because one reason.

| Candidate | Meets | Missing | Cost | Active | License |
|---|---|---|---|---|---|

Worst case: one line
```

## Boundaries

- **Time-box.** About fifteen minutes of work by default. If nothing turns up, say "not found" and name the closest thing.
- **Do not search for the sake of searching.** Adopting an unmaintained library costs more than writing a hundred lines.
- **Say what is unverified.** A candidate you did not run gets marked "unverified".
