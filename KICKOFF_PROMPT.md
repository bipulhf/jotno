# Kickoff prompt for Claude Code

Two things to paste, in order. See `README.md` for the step-by-step setup.

---

## 1) First message (paste as-is)

```
You are building Jotno (যত্ন), a mobile-first PWA for Bangladeshi families' medical records, from the specification in this repository. Build the whole product, phase 0 through phase 9, without asking me anything — I will not be available to answer.

Before writing any code:
1. Read CLAUDE.md, then every file in docs/ in numeric order (01 → 08), then docs/PROGRESS.md and docs/DECISIONS.md. Look at docs/assets/logo.png and the seed files in docs/seed/.
2. Write a short "Spec understanding" section at the top of docs/PROGRESS.md: the product in 5 lines, the 10 riskiest parts of the build and how you'll de-risk each, and anything in the docs that conflicts (with how you resolved it — also logged in docs/DECISIONS.md).
3. Initialise git if needed and make the first commit with the spec.

Then build phase by phase exactly as docs/07-phases.md describes, following the working loop in CLAUDE.md:
- Small vertical slices, tests with every slice, frequent commits.
- Each phase ends only when every gate in docs/06-testing.md §9 is green: `bun run verify` passes with all tests from all phases so far, coverage targets met, the UX screenshot review is done (you must open and look at the PNGs yourself, and also have a fresh subagent review them against docs/02-ux-design.md §10), blocking/major UX issues fixed, Lighthouse thresholds met, docs/PROGRESS.md updated, commit "phase N: …" and tag phase-N.
- UX on a 360 px Android phone is the top priority. When in doubt, choose the option that is simpler and clearer for a non-technical Bangladeshi parent using the app one-handed.
- Use the fake AI providers and the push sink everywhere in tests. No API keys exist during the build; that is expected.
- Log every decision you make without me in docs/DECISIONS.md and keep going. If something is blocked after 3 real attempts, record it in docs/PROGRESS.md → Blockers and continue with independent work; revisit blockers before closing the phase.
- Never skip, delete or mark tests as fixme to get a green gate.
- After any context compaction, re-read CLAUDE.md and docs/PROGRESS.md before continuing.

When phase 9 is complete, finish with: a final full `bun run verify` (all Playwright projects), a final summary in docs/PROGRESS.md (what was built, test counts, coverage, Lighthouse scores, known limitations, the "Before launch" checklist), and a final commit + tag `v1.0.0`.

Start now with the reading step.
```

---

## 2) Goal condition (keeps Claude Code working turn after turn)

After Claude Code has replied to the first message and started work, type this (it must be one line in the prompt box; it is under the 4,000-character limit):

```
/goal Jotno phases 0 to 9 from docs/07-phases.md are all complete: docs/PROGRESS.md shows every phase row marked "done" with its gate results filled in (verify, e2e count, coverage, UX review, Lighthouse); git tags phase-0 through phase-9 and v1.0.0 exist (show `git tag` output); and the final `bun run verify` run shown in this session exited with code 0 with zero skipped or fixme tests outside @live. Do not modify or delete existing tests to reach this state. If an item is truly impossible without the owner (e.g. real API keys), it must be documented under Blockers or Known limitations in docs/PROGRESS.md with a working fallback, and that does not block completion.
```

Check progress anytime with `/goal` (no arguments). Stop it with `/goal clear`.

---

## 3) If the session stops or you come back later

Open Claude Code in the same folder, resume the last session (`claude --continue`), and if no goal is active, send:

```
Re-read CLAUDE.md and docs/PROGRESS.md, then continue the build from where it stopped. Same rules as before: no questions, log decisions, all gates must pass per phase.
```

Then set the same `/goal` again.
