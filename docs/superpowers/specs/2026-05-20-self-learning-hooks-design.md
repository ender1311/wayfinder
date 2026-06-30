# Self-Learning Claude Code Hooks

**Date:** 2026-05-20  
**Scope:** Personal machine only (`~/.claude/`) — not checked into the repo  
**Status:** Approved, pending implementation

---

## Goal

Make the Claude Code setup self-improving: after any session that produces meaningful code changes, automatically update the `CLAUDE.md` "Learned Workspace Facts" section with patterns, corrections, and hard-won lessons extracted from that session.

---

## Architecture

Three new files, all personal:

```
~/.claude/
  scripts/
    session-learner.sh      ← Stop hook — auto-updates CLAUDE.md
    context-loader.sh       ← UserPromptSubmit hook — injects subdirectory context
  settings.local.json       ← two new hook registrations (existing hooks preserved)
```

---

## Component 1: Stop Hook (`session-learner.sh`)

Fires when a Claude Code session ends.

### Flow

```
Session ends
  → Parse stdin JSON: extract cwd, transcript_path
  → Gate 1: CLAUDE.md exists at cwd?             (no → exit 0)
  → Gate 2: git diff in src/ is non-empty?        (no → exit 0)
  → Extract current "Learned Workspace Facts" bullets from CLAUDE.md
  → Extract user correction signals from transcript
     (user messages matching: don't/never/always/wrong/actually/stop/instead/remember)
  → Build prompt, call `claude --print` (model: haiku, cheap structured task)
  → Validate output (non-empty, contains bullet lines)
  → Atomically replace section in CLAUDE.md via Python
  → Append audit entry to ~/.claude/learner.log
```

### `claude --print` prompt contract

Input to Haiku:
- Current bullet list from "Learned Workspace Facts"
- Git diff capped at 150 lines (first 150 lines of `git diff HEAD -- src/`)
- User correction signals extracted from the transcript

Output format constraint (strict):
- Raw bullet lines only — lines starting with `- **`
- No headers, no intro text, no explanation
- One fact per bullet, max 2 lines
- Bold the key term at start of each bullet
- If nothing changed, output current bullets unchanged

Facts to add: non-obvious, hard-won, would prevent future bugs.  
Facts to skip: implementation details (belong in git), facts derivable by reading the code.  
Facts to update/remove: anything that conflicts with the diff.

### CLAUDE.md patch mechanism

The "Learned Workspace Facts" section is the last section in `CLAUDE.md` (runs to EOF).

1. Find `## Learned Workspace Facts` header position in the file
2. Keep prefix: everything up to and including the intro sentence
3. Replace everything after the intro with Haiku's bullet output
4. Write to a temp file in the same directory, then `os.replace()` — atomic write, never corrupts mid-write
5. The intro sentence (`Hard-won lessons from real incidents. Read these before starting major work.`) is hardcoded in the patch script — never rewritten by Claude

Rollback: `git checkout CLAUDE.md` (it's tracked).

### Audit log

Each run appends one line to `~/.claude/learner.log`:

```
2026-05-20T14:32:11Z  wayfinder  changed  "Added: Zod schema registration pattern"
2026-05-20T15:01:44Z  wayfinder  no-change
2026-05-20T15:44:02Z  wayfinder  skipped  "no src/ diff"
```

---

## Component 2: UserPromptSubmit Hook (`context-loader.sh`)

Fires when the user submits a prompt.

### Flow

```
Prompt submitted
  → Parse stdin JSON: extract cwd
  → Scan cwd/src/ for subdirectory CLAUDE.md files
     (e.g. src/app/api/CLAUDE.md, src/components/CLAUDE.md)
  → If any exist, inject their content to stdout
     (Claude Code injects hook stdout as additional context)
  → Otherwise exit 0 silently
```

This is forward-looking — no subdirectory CLAUDE.md files exist today, but the hook is wired and ready. As the codebase grows and module-specific conventions accumulate, creating `src/<module>/CLAUDE.md` activates it automatically with no hook changes needed.

---

## Component 3: Settings wiring

Two new entries added to `~/.claude/settings.local.json`, preserving all existing hooks:

```json
"Stop": [
  {
    "matcher": "",
    "hooks": [{ "type": "command", "command": "/Users/danluk/.claude/scripts/session-learner.sh" }]
  }
],
"UserPromptSubmit": [
  {
    "matcher": "",
    "hooks": [{ "type": "command", "command": "/Users/danluk/.claude/scripts/context-loader.sh" }]
  }
]
```

The startup `OK` confirmation comes from a plugin hook, not from `settings.local.json` — this is the first `UserPromptSubmit` entry in your personal settings.

---

## Error handling

| Failure | Behaviour |
|---|---|
| `claude --print` returns empty | Skip CLAUDE.md update, log `failed` to learner.log |
| `claude --print` errors | Same as above |
| Output contains no bullet lines | Skip update |
| Python patch crashes | Exception caught, log to stderr, CLAUDE.md untouched |
| No transcript available | Skip correction extraction, proceed with diff only |

---

## What "done" means

- `session-learner.sh` and `context-loader.sh` exist and are executable
- Both are registered in `~/.claude/settings.local.json`
- Stop hook correctly gates on `src/` diff presence
- CLAUDE.md is patched atomically after a test session with a real diff
- `~/.claude/learner.log` receives entries
- Context loader silently exits when no subdirectory CLAUDE.md files exist
