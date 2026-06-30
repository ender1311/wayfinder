# Live Passage Preview Design

**Date:** 2026-03-08

**Goal:** Remove the extra commit step from the Bible Reading passage builder so the primary link updates immediately as the user changes the passage inputs.

## Current Behavior

The Bible Reading UI keeps the passage-builder fields in local component state and only writes the final `usfm` value into `values.usfm` when the user clicks `Add Passage`. A separate "Selected" card echoes the committed value.

## Approved Behavior

- Remove the `Add Passage` action.
- Remove the separate "Selected" display.
- Keep a single-passage workflow.
- Update the generated passage string continuously from the current Book, Chapter, Verse start, and Verse end fields.
- Let the primary link reflect partial input while the user is still typing.

## Recommended Approach

Derive the current `usfm` value from the existing local passage-builder inputs and feed that value into the existing template substitution path. This preserves the current deeplink generation architecture while removing the extra confirmation step.

## Scope

- Modify the Bible Reading passage-builder UI in `src/app/(authenticated)/page.tsx`.
- Keep the existing `version_id` selection flow intact.
- Keep the general placeholder/template system intact.

## Verification

- Run lint on the touched file.
- Run `npm run typecheck`.
- Manually verify in the browser that the primary link updates immediately and that the "Selected" section is gone.
