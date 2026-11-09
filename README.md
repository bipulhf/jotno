# Jotno (যত্ন) — build pack for Claude Code

This folder is the complete specification for Jotno plus everything Claude Code needs to build it on its own, phase by phase, with tests.

```
CLAUDE.md               ← rules Claude Code loads automatically
KICKOFF_PROMPT.md       ← what you paste into Claude Code
docs/01-product-spec.md ← every feature and rule
docs/02-ux-design.md    ← design system + every screen (mobile first)
docs/03-architecture.md ← stack, security, PWA, jobs
docs/04-data-model.md   ← database tables
docs/05-ai-pipeline.md  ← OpenAI extraction, search, Claude chat, fake providers
docs/06-testing.md      ← unit / API / e2e / UX screenshot / Lighthouse gates
docs/07-phases.md       ← phases 0–9 with acceptance criteria
docs/08-deployment.md   ← VPS + R2 deployment, step by step
docs/PROGRESS.md        ← Claude Code's progress log (it fills this in)
docs/DECISIONS.md       ← decisions log
docs/assets/            ← logo + PWA icons
docs/seed/              ← EPI schedule, lab test catalog, drug sample, drug classes
```

## How to start the build (one action per step)

### On your computer (or better: a spare VM)

1. Install **Docker** (Docker Desktop on Mac/Windows, Docker Engine on Linux).
2. Start Docker and leave it running.
3. Install **Bun**: `curl -fsSL https://bun.sh/install | bash`
4. Close and reopen your terminal.
5. Check Bun: `bun --version`
6. Install **Node.js 22 LTS** if you don't have it (needed for some tooling): from nodejs.org.
7. Install **Claude Code**: `npm install -g @anthropic-ai/claude-code`
8. Create an empty folder for the project, e.g. `mkdir ~/jotno`
9. Unzip this pack into it so `CLAUDE.md` sits at `~/jotno/CLAUDE.md`.
10. Go into the folder: `cd ~/jotno`
11. Create a git repo: `git init`
12. Start Claude Code: `claude`
13. Log in if asked.
14. Press **Shift+Tab** until the mode indicator shows **auto** mode (it approves safe actions without asking you). See https://code.claude.com/docs/en/permission-modes if your version differs.
15. Open `KICKOFF_PROMPT.md`, copy the **first message**, paste it into Claude Code, press Enter.
16. When Claude Code has started working, paste the **/goal** line from `KICKOFF_PROMPT.md` and press Enter.
17. Leave it running. Type `/goal` (no arguments) any time to see progress, or open `docs/PROGRESS.md`.

### Good to know

- The build is long (many hours of agent work across 10 phases) and uses a lot of your Claude usage. If you hit a usage limit, the goal pauses and resumes when your limit resets, or resume later with the steps in `KICKOFF_PROMPT.md` §3.
- No API keys are needed to build and test: OpenAI/Anthropic are replaced by deterministic fake providers in tests. You only need real keys for production.
- Auto mode is safest when the project runs in its own VM or container, away from your other projects and credentials.
- When the build finishes, follow `docs/08-deployment.md`, and complete the "Before launch" checklist in `docs/PROGRESS.md`.
