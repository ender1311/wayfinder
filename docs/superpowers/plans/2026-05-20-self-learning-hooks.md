# Self-Learning Claude Code Hooks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire two Claude Code hooks that make the setup self-improving — a Stop hook that auto-updates `CLAUDE.md` after sessions with meaningful code changes, and a UserPromptSubmit hook that injects subdirectory context on demand.

**Architecture:** The Stop hook fires when Claude Code ends a session, gates on a non-empty `src/` git diff, calls `claude --print` with Haiku to generate updated bullet points, and atomically patches the "Learned Workspace Facts" section via an embedded Python script. The UserPromptSubmit hook silently scans for subdirectory `CLAUDE.md` files and injects their content as additional context. Both hooks are registered in `~/.claude/settings.local.json` (personal, not the repo).

**Tech Stack:** bash, Python 3 (stdlib only), jq, Claude Code CLI (`claude --print`), git

---

## Task 1: Stop hook — `session-learner.sh`

**Files:**
- Create: `~/.claude/scripts/session-learner.sh`

- [ ] **Step 1: Create the script**

```bash
cat > ~/.claude/scripts/session-learner.sh << 'SCRIPT'
#!/bin/bash
# Stop hook: after any session with a meaningful src/ diff, asks Haiku to
# update the "Learned Workspace Facts" section of CLAUDE.md.
set -euo pipefail

LOG="$HOME/.claude/learner.log"
INPUT=$(cat)

# Phase 1: Parse stdin
CWD=$(echo "$INPUT" | jq -r '.cwd // ""' 2>/dev/null || echo "")
TRANSCRIPT=$(echo "$INPUT" | jq -r '.transcript_path // ""' 2>/dev/null || echo "")

# Phase 2: Gate checks
CLAUDE_MD="$CWD/CLAUDE.md"
if [ -z "$CWD" ] || [ ! -f "$CLAUDE_MD" ]; then
  exit 0
fi

cd "$CWD"

# Check uncommitted src/ changes first, then fall back to last commit
DIFF=$(git diff HEAD -- src/ 2>/dev/null | head -n 150)
if [ -z "$DIFF" ]; then
  DIFF=$(git diff HEAD^ HEAD -- src/ 2>/dev/null | head -n 150)
fi
if [ -z "$DIFF" ]; then
  echo "$(date -u +%Y-%m-%dT%H:%M:%SZ)  $(basename "$CWD")  skipped  \"no src/ diff\"" >> "$LOG"
  exit 0
fi

# Phase 3: Extract current bullets and user correction signals
CURRENT_FACTS=$(python3 - "$CLAUDE_MD" <<'PYEOF'
import sys
with open(sys.argv[1], 'r') as f:
    content = f.read()
idx = content.find('## Learned Workspace Facts')
if idx == -1:
    print('')
    sys.exit(0)
bullets = [l for l in content[idx:].split('\n') if l.startswith('- ')]
print('\n'.join(bullets))
PYEOF
)

USER_CORRECTIONS=""
if [ -f "$TRANSCRIPT" ]; then
  USER_CORRECTIONS=$(jq -rs '
    [.[] | select(.type == "user") | .message.content |
     if type == "string" then .
     else [.[] | select(.type == "text") | .text] | join(" ")
     end] |
    map(select(test("don.t|never|always|wrong|actually|no,|stop|instead|remember"; "i"))) |
    join("\n")
  ' < "$TRANSCRIPT" 2>/dev/null || echo "")
fi

# Phase 4: Call claude --print (Haiku — cheap structured task)
PROMPT="Update the Learned Workspace Facts bullet list for this codebase.

CURRENT BULLETS:
${CURRENT_FACTS:-none}

GIT DIFF (up to 150 lines):
$DIFF

USER CORRECTIONS FROM SESSION:
${USER_CORRECTIONS:-none}

OUTPUT RULES — follow exactly:
- Output ONLY raw bullet lines, each starting with '- **'
- One fact per bullet, max 2 lines, bold the key term at the start
- ADD facts that are non-obvious and would prevent future bugs
- UPDATE or REMOVE bullets that conflict with the diff
- NEVER add implementation details (those belong in git)
- NEVER add facts derivable just by reading the code
- If nothing needs to change, output the current bullets unchanged
- No headers, no explanation, no markdown fences — bullets only"

UPDATED=$(echo "$PROMPT" | claude --print --model claude-haiku-4-5-20251001 2>/dev/null || echo "")

# Phase 5: Validate output
if [ -z "$UPDATED" ] || ! echo "$UPDATED" | grep -q "^- "; then
  echo "$(date -u +%Y-%m-%dT%H:%M:%SZ)  $(basename "$CWD")  failed  \"no bullets returned\"" >> "$LOG"
  exit 0
fi

# Phase 6: Atomic patch via Python
RESULT=$(UPDATED="$UPDATED" python3 - "$CLAUDE_MD" <<'PYEOF'
import sys, os, tempfile

claude_md = sys.argv[1]
updated_bullets = os.environ['UPDATED']

with open(claude_md, 'r') as f:
    content = f.read()

header = '## Learned Workspace Facts'
idx = content.find(header)
if idx == -1:
    print('ERROR: section not found')
    sys.exit(1)

intro = 'Hard-won lessons from real incidents. Read these before starting major work.'
intro_idx = content.find(intro, idx)
if intro_idx == -1:
    print('ERROR: intro sentence not found')
    sys.exit(1)

# Keep prefix through the intro sentence + trailing newlines
cutoff = intro_idx + len(intro)
# Skip any existing blank lines after intro before bullets
rest = content[cutoff:]
rest_stripped = rest.lstrip('\n')
prefix = content[:cutoff] + '\n\n'
new_content = prefix + updated_bullets.strip() + '\n'

dir_path = os.path.dirname(os.path.abspath(claude_md))
with tempfile.NamedTemporaryFile(mode='w', dir=dir_path, delete=False, suffix='.tmp') as tmp:
    tmp.write(new_content)
    tmp_path = tmp.name

os.replace(tmp_path, claude_md)
print('changed')
PYEOF
)

echo "$(date -u +%Y-%m-%dT%H:%M:%SZ)  $(basename "$CWD")  $RESULT" >> "$LOG"
exit 0
SCRIPT
chmod +x ~/.claude/scripts/session-learner.sh
```

- [ ] **Step 2: Smoke-test the gate checks (no diff case)**

```bash
# Simulate a Stop hook call from a directory without a src/ diff.
# Create a temp directory without CLAUDE.md to test gate 1.
echo '{"cwd": "/tmp", "transcript_path": ""}' \
  | bash ~/.claude/scripts/session-learner.sh
echo "Exit: $? (should be 0, silently)"

# Now test gate 2: real repo but no src/ diff (stash any current changes first)
echo '{"cwd": "/Users/danluk/repos/wayfinder", "transcript_path": ""}' \
  | bash ~/.claude/scripts/session-learner.sh
echo "Exit: $? (should be 0)"
cat ~/.claude/learner.log | tail -1
# Expected last line: ...skipped  "no src/ diff"
```

- [ ] **Step 3: Smoke-test the Python patcher in isolation**

```bash
# Create a throwaway copy of CLAUDE.md and run only the Python patch logic
cp /Users/danluk/repos/wayfinder/CLAUDE.md /tmp/test-claude.md

UPDATED="- **Test fact** — added by smoke test to verify patcher works correctly." \
python3 - /tmp/test-claude.md <<'PYEOF'
import sys, os, tempfile

claude_md = sys.argv[1]
updated_bullets = os.environ['UPDATED']

with open(claude_md, 'r') as f:
    content = f.read()

header = '## Learned Workspace Facts'
idx = content.find(header)
if idx == -1:
    print('ERROR: section not found'); sys.exit(1)

intro = 'Hard-won lessons from real incidents. Read these before starting major work.'
intro_idx = content.find(intro, idx)
if intro_idx == -1:
    print('ERROR: intro sentence not found'); sys.exit(1)

cutoff = intro_idx + len(intro)
prefix = content[:cutoff] + '\n\n'
new_content = prefix + updated_bullets.strip() + '\n'

dir_path = os.path.dirname(os.path.abspath(claude_md))
with tempfile.NamedTemporaryFile(mode='w', dir=dir_path, delete=False, suffix='.tmp') as tmp:
    tmp.write(new_content)
    tmp_path = tmp.name

os.replace(tmp_path, claude_md)
print('changed')
PYEOF

# Verify the section was rewritten
grep -A 5 "## Learned Workspace Facts" /tmp/test-claude.md
# Expected: intro sentence followed by the test bullet
```

- [ ] **Step 4: Commit**

```bash
# The script lives in ~/.claude which is not a git repo — nothing to commit here.
# Verify it exists and is executable:
ls -la ~/.claude/scripts/session-learner.sh
# Expected: -rwxr-xr-x ... session-learner.sh
```

---

## Task 2: Context loader — `context-loader.sh`

**Files:**
- Create: `~/.claude/scripts/context-loader.sh`

- [ ] **Step 1: Create the script**

```bash
cat > ~/.claude/scripts/context-loader.sh << 'SCRIPT'
#!/bin/bash
# UserPromptSubmit hook: injects subdirectory CLAUDE.md files as context.
# Stdout is injected into the Claude Code system prompt.
# Silent exit when nothing found — zero noise on every prompt.
set -euo pipefail

INPUT=$(cat)
CWD=$(echo "$INPUT" | jq -r '.cwd // ""' 2>/dev/null || echo "")

if [ -z "$CWD" ] || [ ! -d "$CWD/src" ]; then
  exit 0
fi

OUTPUT=""
while IFS= read -r -d '' file; do
  rel=$(dirname "${file#"$CWD"/}")
  if [ -n "$OUTPUT" ]; then
    OUTPUT="$OUTPUT

---
"
  fi
  OUTPUT="${OUTPUT}### Context from \`${rel}/CLAUDE.md\`

$(cat "$file")"
done < <(find "$CWD/src" -name "CLAUDE.md" -print0 2>/dev/null | sort -z)

if [ -n "$OUTPUT" ]; then
  printf '## Module-Specific Context\n\n%s\n' "$OUTPUT"
fi

exit 0
SCRIPT
chmod +x ~/.claude/scripts/context-loader.sh
```

- [ ] **Step 2: Smoke-test with no subdirectory CLAUDE.md files (current state)**

```bash
echo '{"cwd": "/Users/danluk/repos/wayfinder"}' \
  | bash ~/.claude/scripts/context-loader.sh
echo "Exit: $? (should be 0, no output)"
# Expected: empty output, exit 0
```

- [ ] **Step 3: Smoke-test with a subdirectory CLAUDE.md file**

```bash
# Create a temporary subdirectory CLAUDE.md
mkdir -p /Users/danluk/repos/wayfinder/src/components
echo "# Component conventions
- Use named exports only, never default exports." \
  > /Users/danluk/repos/wayfinder/src/components/CLAUDE.md

echo '{"cwd": "/Users/danluk/repos/wayfinder"}' \
  | bash ~/.claude/scripts/context-loader.sh

# Expected output:
# ## Module-Specific Context
#
# ### Context from `src/components/CLAUDE.md`
#
# # Component conventions
# - Use named exports only, never default exports.

# Clean up — we don't actually want this file committed
rm /Users/danluk/repos/wayfinder/src/components/CLAUDE.md
```

- [ ] **Step 4: Verify executable**

```bash
ls -la ~/.claude/scripts/context-loader.sh
# Expected: -rwxr-xr-x ... context-loader.sh
```

---

## Task 3: Wire both hooks into `settings.local.json`

**Files:**
- Modify: `~/.claude/settings.local.json`

The current file has `permissions`, `PreToolUse`, and `PostToolUse`. We add `Stop` and `UserPromptSubmit`.

- [ ] **Step 1: Add the two new hook sections**

Open `~/.claude/settings.local.json` and add inside the `"hooks"` object:

```json
{
  "permissions": {
    "allow": [
      "Bash(brew upgrade:*)",
      "WebSearch",
      "WebFetch(domain:github.com)",
      "WebFetch(domain:discussions.apple.com)",
      "WebFetch(domain:www.bigzlabs.com)",
      "WebFetch(domain:fespinoza.github.io)",
      "WebFetch(domain:medium.com)",
      "WebFetch(domain:eclecticlight.co)",
      "Bash(./ralph.sh:*)"
    ]
  },
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "/Users/danluk/.claude/scripts/pre-push-check.sh"
          }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "/Users/danluk/.claude/scripts/db-migrate-reminder.sh"
          }
        ]
      },
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "/Users/danluk/.claude/scripts/gitlab-pipeline-reminder.sh"
          }
        ]
      }
    ],
    "Stop": [
      {
        "matcher": "",
        "hooks": [
          {
            "type": "command",
            "command": "/Users/danluk/.claude/scripts/session-learner.sh"
          }
        ]
      }
    ],
    "UserPromptSubmit": [
      {
        "matcher": "",
        "hooks": [
          {
            "type": "command",
            "command": "/Users/danluk/.claude/scripts/context-loader.sh"
          }
        ]
      }
    ]
  }
}
```

- [ ] **Step 2: Validate the JSON is well-formed**

```bash
python3 -m json.tool ~/.claude/settings.local.json > /dev/null && echo "valid JSON"
# Expected: valid JSON
```

- [ ] **Step 3: Verify both scripts are referenced correctly**

```bash
grep -c "session-learner\|context-loader" ~/.claude/settings.local.json
# Expected: 2
```

---

## Task 4: End-to-end smoke test

- [ ] **Step 1: Make a small throwaway src/ change to create a diff**

```bash
cd /Users/danluk/repos/wayfinder
echo "// smoke-test" >> src/lib/utils/qr.ts
git diff HEAD -- src/ | head -5
# Expected: diff showing the added comment line
```

- [ ] **Step 2: Manually invoke the stop hook with real session data**

```bash
# The Stop hook receives transcript_path from Claude Code automatically.
# For a manual test, pass an empty transcript_path — the hook handles this
# gracefully (skips correction extraction, proceeds with diff only).
echo "{\"cwd\": \"$(pwd)\", \"transcript_path\": \"\"}" \
  | bash ~/.claude/scripts/session-learner.sh

echo "Exit: $?"
```

- [ ] **Step 3: Verify the log and CLAUDE.md**

```bash
tail -1 ~/.claude/learner.log
# Expected: ...wayfinder  changed  OR  ...wayfinder  no-change
# (changed if Haiku added/updated bullets; no-change if bullets were already current)

grep -A 5 "## Learned Workspace Facts" /Users/danluk/repos/wayfinder/CLAUDE.md
# Verify intro sentence is preserved and bullets follow immediately after
```

- [ ] **Step 4: Revert the throwaway change**

```bash
cd /Users/danluk/repos/wayfinder
git checkout src/lib/utils/qr.ts
```

- [ ] **Step 5: If CLAUDE.md was modified, review and commit**

```bash
git diff CLAUDE.md
# Review the changes — if they look reasonable, commit
git add CLAUDE.md
git commit -m "chore: initial self-learning hook run — update Learned Workspace Facts"
```

- [ ] **Step 6: Verify context loader is silent in current state**

```bash
echo '{"cwd": "/Users/danluk/repos/wayfinder"}' \
  | bash ~/.claude/scripts/context-loader.sh
# Expected: no output (no subdirectory CLAUDE.md files exist yet)
echo "Exit: $? (should be 0)"
```
