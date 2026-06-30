# Video Localization Pilot — Design Spec

**Date:** 2026-06-26
**Status:** Approved (design) — ready for implementation planning
**Sub-project:** Pilot for #3 (tutorial HLS player) + #4 (content pipeline), scoped to ONE tutorial end-to-end.

---

## Program context

Sub-projects #1 (i18n foundation) and #2 Wave 1 (app-shell strings) are merged. The global **locale** already drives the UI and is persisted per account in `user_preferences (locale, captions_enabled)`; `captions_enabled` exists but is unused so far.

This pilot proves the full video-localization chain on the **Deep Link Builder** tutorial before scaling to all six:
- **#4 (content):** real-app screen recording → per-language VoxCPM2 voiceover → 7-language captions → HLS packaging.
- **#3 (player):** an HLS player that switches audio + caption tracks by the global locale, with a persisted subtitle on/off toggle.

De-risking spikes already passed: `hls.js` switches audio+caption tracks live incl. Arabic RTL; VoxCPM2 VO quality approved (weights cached in `~/.cache/huggingface`).

## Goal

Switching the app locale plays the Deep Link Builder tutorial in that language's **voiceover + captions**; a **captions on/off** control (persisted per account, default on) shows/hides subtitles. Proven on one tutorial, with a regenerable pipeline and a reusable player.

## Supported tracks (verbatim)

- **Audio renditions:** `en, es, fr, pt-BR, de, ar` (VoxCPM2). Default audio = `en`. **Afrikaans (`af`) has no audio** → falls back to `en` audio.
- **Subtitle renditions:** all 7 — `en, es, fr, pt-BR, de, af, ar` (`ar` RTL).

## Non-goals (pilot)

- The other 5 tutorials (they keep their current MP4 `<video>` until the pilot is validated and #4 scales).
- Perfect lip-sync/dubbing precision across languages (screen tutorials need rough action-alignment, not lip-sync — see Sync below).
- Music/sound design.

---

## Part A — Content pipeline (hands-on; run by the operator, iterated for quality)

These steps are executed directly (like the spikes), not via test-first tasks. Scripts that automate them live in a non-shipped `scripts/video/` working area; only the produced **HLS assets** are committed to `public/`.

1. **Script.** Author `scripts/video/deeplink-builder.script.json`: an ordered list of segments, each `{ id, en, startMs, durMs, action }` where `en` is the narration/caption line and `action` is the Playwright step it accompanies. The EN VO timing is the master timeline.

2. **Record (Playwright, real interactions).** A node script drives the **real running app** at `/` through a genuine flow — typing a real campaign name, opening and selecting from the template + version dropdowns, building a real passage, adding UTM values, and clicking **Create Branch Link** (real Branch.io call; disposable demo campaign). Records silently at **landscape 1920×1080** and **portrait 1080×1920** → `webm` → `mp4`.
   - **Auth:** reuse a `storageState.json` captured from a one-time interactive Google SSO login (operator logs in once in a headed browser; state saved, git-ignored). Headless recording reuses it.
   - **PII:** a capture-only flag hides the nav user chip (name/email) during recording — add a `data-recording` body attribute that CSS hides the chip on, set by the record script. No real user identity is filmed.
   - **Demo values:** operator-chosen sensible real content (e.g. a real passage in NIV, a real plan, campaign `wayfinder-tutorial-demo`).
   - **Pacing:** step waits are derived from the EN VO segment `durMs` so on-screen actions align to EN narration.

3. **Voiceover (VoxCPM2, offline).** Re-create the env (`uv venv` + `pip install voxcpm soundfile`; weights cached). For each of `en, es, fr, pt-BR, de, ar`: translate the script lines, synthesize per-segment WAVs, concatenate with silence padding to the segment timeline → one `vo_<lang>.wav` per language aligned to the master timeline. A **pinned reference voice** (one reference sample reused across all clips/languages) keeps the voice consistent. Afrikaans: skipped (caption-only).

4. **Captions (WebVTT).** From the script segments' `startMs`/`durMs`, emit `captions_<lang>.vtt` for all 7 languages (translate EN cues). Arabic cues are plain RTL text (the player/`dir` handles direction).

5. **Package (ffmpeg → HLS).** For each orientation, mux the silent video + 6 audio renditions + 7 subtitle tracks into an HLS master:
   - Output committed to `public/tutorials/hls/deeplink-builder/<orientation>/` with `master.m3u8`, video media playlist + segments, one audio media playlist per language (`a_<lang>/`), and one subtitle playlist per language (`s_<lang>/`).
   - `master.m3u8` declares `EXT-X-MEDIA TYPE=AUDIO GROUP-ID="aud"` (en DEFAULT) for the 6 audio langs and `TYPE=SUBTITLES GROUP-ID="sub"` for the 7 subtitle langs, with `LANGUAGE=` set to each code, and one `EXT-X-STREAM-INF` referencing both groups. (This is exactly the structure validated in the spike.)
   - Non-EN audio shorter than the video is padded with silence to the video length.

**Asset contract (what Part B consumes):** `/tutorials/hls/deeplink-builder/<orientation>/master.m3u8`, audio renditions keyed by the 6 codes (default `en`), subtitle renditions keyed by all 7 codes.

---

## Part B — Player (#3, test-first; reusable for all tutorials)

### Components & files

| File | Purpose |
|---|---|
| `src/lib/video/select-tracks.ts` | Pure function `selectTracks({ locale, audioLangs, subtitleLangs, captionsEnabled })` → `{ audioLang, subtitleLang \| null }`. Audio = `locale` if in `audioLangs` else `en`. Subtitle = `locale` if `captionsEnabled` and in `subtitleLangs`, else `null`. The unit-testable brain of the player. |
| `src/components/TutorialVideo.tsx` | Client component. Uses `hls.js` when `Hls.isSupported()`, else native HLS via `<video src>` (Safari/iOS). Loads the tutorial's `master.m3u8`, then applies `selectTracks(...)` to set `hls.audioTrack` / `hls.subtitleTrack` (or the native `audioTracks`/`textTracks`). Re-applies when locale or `captionsEnabled` changes. |
| `src/hooks/use-locale-preference.ts` | Extend: expose `captionsEnabled` and `setCaptionsEnabled(bool)` alongside `locale`/`setLocale`. `setCaptionsEnabled` PUTs to `/api/user/preferences` and updates the query cache (no cookie/refresh needed — captions are client-applied). |
| `src/lib/server/user-preferences.ts` | Add `setUserCaptionsEnabled(uid, enabled)` (upsert, mirrors `setUserLocale`). |
| `src/app/api/user/preferences/route.ts` | `PUT` accepts a partial body `{ locale? , captionsEnabled? }`; persists whichever fields are present; returns the full prefs. |
| `src/lib/validation/schemas.ts` | Replace single-field schema with `updatePreferencesSchema` = `{ locale?: supported, captionsEnabled?: boolean }`, `.refine` that at least one field is present. |
| `src/components/pages/TutorialsPageClient.tsx` | For the **pilot tutorial only** (`deeplink-builder`), render `<TutorialVideo>` instead of `<video>`; add a **captions on/off toggle** bound to `captionsEnabled`. Other 5 tutorials keep the existing `<video>`. |

### Behavior

- Audio + subtitle language follow the **global locale** (the existing `LanguageSwitcher` already sets it). No separate per-video language control.
- Captions on/off: a toggle (default on) persisted via `captionsEnabled`; applies to the pilot video now and all tutorial videos once they're HLS.
- `vo` audio for `af` locale → `en` audio + `af` captions (via `selectTracks` fallback).

### Error handling

- HLS manifest load failure → inline error in the player slot; the rest of the page renders (per CLAUDE.md external-failure rules); fall back to the still poster.
- A requested track missing from the manifest → `selectTracks` already degrades (audio→`en`, subtitle→`null`); never throw.
- `hls.js` unsupported AND not native-HLS → show a message + poster; don't crash.
- Autoplay constraints: video is user-initiated (controls), muted not required.

### Testing (test-first scope)

happy-dom + Testing Library, native `bun:test`; no next-intl mocking (real provider where needed).
- `select-tracks.test.ts`: locale in audio set → that audio; locale not in audio (e.g. `af`) → `en` audio; `captionsEnabled=false` → `subtitleLang=null`; locale subtitle present/absent; `en` default.
- `use-locale-preference` test extension: `setCaptionsEnabled(false)` PUTs and updates cache; sentinel-style assertion proves wiring.
- Route test: `PUT { captionsEnabled: false }` persists and returns prefs; `PUT {}` (no fields) → 400.
- Schema test: `updatePreferencesSchema` accepts locale-only, captions-only, both; rejects empty and bad locale.
- `TutorialVideo` cannot exercise real MSE in happy-dom — test only its non-playback logic (track-selection wiring via `selectTracks`, error/fallback branch rendering). Real playback (track switching, RTL captions) is verified manually + with a Playwright check against the committed pilot asset.

### Verification

- Gates green: typecheck/lint/test/build.
- Manual (the payoff): on `/tutorials`, switch locale → the Deep Link Builder video plays that language's VO + shows that language's captions; toggle subtitles off → captions disappear and the choice persists across reload/devices; Arabic captions render RTL.

---

## Risks / honest caveats

- **VO↔video sync** is paced to EN; non-EN narration of different length rides the same visuals (rough action-alignment, acceptable for screen tutorials). If a language drifts badly, its script lines get tightened in a re-gen.
- **Recording fragility:** real-app flows can break if the UI changes; the record script is kept in `scripts/video/` to re-run. PII hidden via the capture-only flag — must be verified in the output before committing.
- **Asset size:** one tutorial × 2 orientations × (1 video + 6 audio + 7 vtt) is a few MB; fine for `public/`. Scaling to 6 tutorials later (~tens of MB) may warrant a CDN — revisit in the scale-up sub-project, not the pilot.
