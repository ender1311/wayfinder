# Live Passage Preview Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Remove the extra "Add Passage" step so the Bible Reading primary link updates immediately from the current passage inputs.

**Architecture:** Keep the existing template and placeholder flow intact in `src/app/(authenticated)/page.tsx`. Derive the current passage string from the existing local passage-builder fields and feed that value into the existing `values.usfm` path so the primary link updates live without a second confirmation UI.

**Tech Stack:** Next.js App Router, React 19, TypeScript.

---

### Task 1: Update the passage input flow

**Files:**
- Modify: `/Users/asvirts/dev/wayfinder/src/app/(authenticated)/page.tsx`

**Step 1: Confirm the current passage-builder state flow**

Current code keeps `selBook`, `selChapter`, `selFrom`, and `selTo` in local state and only writes `values.usfm` when the user clicks `Add Passage`.

**Step 2: Implement live passage derivation**

Compute the passage string directly from the current local inputs and ensure the primary link reflects partial values while the user is typing.

**Step 3: Remove commit-style UI**

Remove the `Add Passage` button and the separate "Selected" display because the user only ever selects one passage at a time.

### Task 2: Keep reset and clear behavior intuitive

**Files:**
- Modify: `/Users/asvirts/dev/wayfinder/src/app/(authenticated)/page.tsx`

**Step 1: Keep the existing `Reset` action**

Reset should still clear the passage input controls.

**Step 2: Keep a simple clear path**

If a dedicated clear affordance remains useful, make sure it clears the active passage inputs rather than clearing a second, duplicated state display.

### Task 3: Verify the UI change

**Files:**
- Verify: `/Users/asvirts/dev/wayfinder/src/app/(authenticated)/page.tsx`

**Step 1: Run lint**

Run: `npm run lint -- "src/app/(authenticated)/page.tsx"`

**Step 2: Run typecheck**

Run: `npm run typecheck`

**Step 3: Manual browser check**

Confirm that:
- the primary link updates as Book / Chapter / Verse fields change
- the "Add Passage" button is gone
- the "Selected" section is gone
- `Reset` clears the passage inputs
