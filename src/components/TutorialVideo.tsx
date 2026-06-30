"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import { useLocale, useTranslations } from "next-intl";
import { selectTracks } from "@/lib/video/select-tracks";
import { useLocalePreference } from "@/hooks/use-locale-preference";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface HlsInstance {
  audioTrack: number;
  subtitleTrack: number;
  audioTracks: { lang: string }[];
  subtitleTracks: { lang: string }[];
  loadSource(src: string): void;
  attachMedia(el: HTMLVideoElement): void;
  destroy(): void;
  on(event: string, cb: (...args: unknown[]) => void): void;
}

// ---------------------------------------------------------------------------
// Track-application helper — extracted so it can be unit-tested independently.
// ---------------------------------------------------------------------------

export function applyTracks(
  hls: HlsInstance,
  locale: string,
  captionsEnabled: boolean,
): void {
  const { audioLang, subtitleLang } = selectTracks({
    locale,
    audioLangs: hls.audioTracks.map((t) => t.lang),
    subtitleLangs: hls.subtitleTracks.map((t) => t.lang),
    captionsEnabled,
  });

  const audioIdx = hls.audioTracks.findIndex((t) => t.lang === audioLang);
  hls.audioTrack = audioIdx >= 0 ? audioIdx : 0;

  hls.subtitleTrack =
    subtitleLang !== null
      ? hls.subtitleTracks.findIndex((t) => t.lang === subtitleLang)
      : -1;
}

// Native HLS (Safari/iOS) track selection — hls.js isn't used there, so we drive
// the browser's own AudioTrackList / TextTrackList by language. Extracted for tests.
interface NativeAudioTrack {
  language: string;
  enabled: boolean;
}
interface NativeAudioTrackList {
  length: number;
  [index: number]: NativeAudioTrack;
}

export function applyNativeTracks(
  video: HTMLVideoElement,
  locale: string,
  captionsEnabled: boolean,
): void {
  const audioList = (video as unknown as { audioTracks?: NativeAudioTrackList })
    .audioTracks;
  const audioArr: NativeAudioTrack[] = audioList
    ? Array.from({ length: audioList.length }, (_, i) => audioList[i])
    : [];
  const textArr = Array.from(video.textTracks);

  const { audioLang, subtitleLang } = selectTracks({
    locale,
    audioLangs: audioArr.map((t) => t.language),
    subtitleLangs: textArr.map((t) => t.language),
    captionsEnabled,
  });

  for (const track of audioArr) {
    track.enabled = track.language === audioLang;
  }
  for (const track of textArr) {
    track.mode =
      subtitleLang !== null && track.language === subtitleLang
        ? "showing"
        : "disabled";
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export interface TutorialVideoProps {
  src: string;
  poster?: string;
  className?: string;
}

export function TutorialVideo({ src, poster, className }: TutorialVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<HlsInstance | null>(null);
  const [fatalError, setFatalError] = useState(false);
  // hlsLoaded tracks whether hls.js has been initialised for this src.
  // It starts false so we skip the 6-way eager fetch on mount; it flips to
  // true the first time the user clicks play.
  const [hlsLoaded, setHlsLoaded] = useState(false);

  const locale = useLocale();
  const t = useTranslations("tutorials");
  // useLocalePreference requires an initialLocale argument.
  const { captionsEnabled } = useLocalePreference(locale);

  // Browser-capability detection must happen AFTER mount: hls.js's
  // isSupported() and document.createElement touch globals that don't exist
  // during SSR. This is a 'use client' component but is still server-rendered
  // for first paint, so doing this work at render time crashes the server
  // (ReferenceError: document is not defined → 500 on /tutorials).
  const [mounted, setMounted] = useState(false);
  const [hlsSupported, setHlsSupported] = useState(false);
  const [supportsNative, setSupportsNative] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (Hls.isSupported()) {
      setHlsSupported(true);
      return;
    }
    const probe = document.createElement("video");
    setSupportsNative(probe.canPlayType("application/vnd.apple.mpegurl") !== "");
  }, []);

  // On first play click: flip hlsLoaded so the effect below initialises hls.js.
  // The effect honours the gesture by calling video.play() on MANIFEST_PARSED.
  const handlePlay = useCallback(() => {
    setHlsLoaded(true);
  }, []);

  // Deferred hls.js init — only runs after the user clicks play (hlsLoaded=true).
  useEffect(() => {
    if (!hlsLoaded) return;

    const video = videoRef.current;
    if (!video) return;

    if (!Hls.isSupported()) {
      // Handled by supportsNative flag / unsupported render path below.
      return;
    }

    // Destroy any previous instance before creating a new one.
    hlsRef.current?.destroy();

    const hls = new Hls() as unknown as HlsInstance;
    hlsRef.current = hls;

    // Apply on MANIFEST_PARSED and again when the audio/subtitle rendition
    // lists are populated — hls.js fills those AFTER MANIFEST_PARSED, so a
    // single MANIFEST_PARSED apply sees empty lists and selects nothing.
    const apply = () => applyTracks(hls, locale, captionsEnabled);
    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      apply();
      // The <video> has no src of its own — the user's first click only loads
      // hls.js. Honour that gesture by starting playback once the manifest is
      // ready, otherwise the video would need a second click to start.
      video.play().catch(() => {});
    });
    hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, apply);
    hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, apply);

    hls.on(Hls.Events.ERROR, (_event: unknown, data: unknown) => {
      const d = data as { fatal?: boolean };
      if (d?.fatal) {
        setFatalError(true);
      }
    });

    hls.loadSource(src);
    hls.attachMedia(video);

    return () => {
      hls.destroy();
      hlsRef.current = null;
    };
    // Re-run when src changes (orientation toggle) or when hlsLoaded flips to
    // true. locale/captionsEnabled are applied by the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hlsLoaded, src]);

  // Reset hlsLoaded when src changes so a new orientation/src triggers a fresh
  // init on next play rather than re-using a stale stream.
  useEffect(() => {
    setHlsLoaded(false);
  }, [src]);

  // Apply tracks whenever locale or captionsEnabled changes while hls is live.
  useEffect(() => {
    if (hlsRef.current) {
      applyTracks(hlsRef.current, locale, captionsEnabled);
    }
  }, [locale, captionsEnabled]);

  // Native HLS path (Safari/iOS): select audio + caption track via the browser's
  // own track lists, on metadata load and whenever locale/captionsEnabled change.
  useEffect(() => {
    if (!supportsNative) return;
    const video = videoRef.current;
    if (!video) return;
    const apply = () => applyNativeTracks(video, locale, captionsEnabled);
    const audioList = (
      video as unknown as { audioTracks?: { addEventListener?: (e: string, cb: () => void) => void; removeEventListener?: (e: string, cb: () => void) => void } }
    ).audioTracks;
    video.addEventListener("loadedmetadata", apply);
    video.textTracks.addEventListener?.("addtrack", apply);
    audioList?.addEventListener?.("addtrack", apply);
    apply();
    return () => {
      video.removeEventListener("loadedmetadata", apply);
      video.textTracks.removeEventListener?.("addtrack", apply);
      audioList?.removeEventListener?.("addtrack", apply);
    };
  }, [supportsNative, locale, captionsEnabled, src]);

  // --- Render paths ---

  // Before mount (including SSR) capabilities are unknown and browser globals
  // are off-limits, so we render the default hls.js player markup below. Only
  // after mount, once detection has run, do we branch to the native or
  // unsupported paths — this keeps the SSR and first-client paint identical.

  // Neither hls.js nor native HLS is available.
  if (mounted && !hlsSupported && !supportsNative) {
    return (
      <p className={className}>
        Video playback isn&apos;t supported in this browser.
      </p>
    );
  }

  // Fatal hls.js error: show an inline error over the poster image.
  if (fatalError) {
    return (
      <div className={className} style={poster ? { backgroundImage: `url(${poster})`, backgroundSize: "cover" } : undefined}>
        <p role="alert" className="p-4 text-white bg-black/60 rounded">
          Video failed to load. Please try again later.
        </p>
      </div>
    );
  }

  // Native HLS path (Safari / iOS): set src directly, no hls.js.
  if (mounted && supportsNative) {
    return (
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        className={className}
        controls
        playsInline
      />
    );
  }

  // Normal hls.js path. The video has no src until the user opts in, so the
  // native play button can't start it (a sourceless <video> never fires
  // `play`). Show an explicit overlay button that loads hls.js on click; the
  // deferred-init effect then plays on MANIFEST_PARSED. Once loaded we expose
  // the native controls for pause/seek.
  return (
    <div className={`relative ${className}`}>
      <video
        ref={videoRef}
        poster={poster}
        className="h-full w-full"
        controls={hlsLoaded}
        playsInline
        preload="none"
      />
      {!hlsLoaded && (
        <button
          type="button"
          onClick={handlePlay}
          aria-label={t("playVideo")}
          className="absolute inset-0 flex items-center justify-center bg-black/20 transition hover:bg-black/30"
        >
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/90 shadow-lg">
            <svg
              className="h-7 w-7 translate-x-0.5 text-charcoal"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </button>
      )}
    </div>
  );
}
