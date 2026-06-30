import { beforeEach, describe, expect, it, mock, type Mock } from "bun:test";
import { render, act, fireEvent } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

// ---------------------------------------------------------------------------
// Fake Hls instance — shared across tests so we can inspect state after render.
// hls.js is NOT exercised for real by any other test file, so mocking it here
// is safe per the repo's mock-leak rule.
// ---------------------------------------------------------------------------

interface FakeHlsInstance {
  audioTrack: number;
  subtitleTrack: number;
  audioTracks: { lang: string }[];
  subtitleTracks: { lang: string }[];
  loadSource: Mock<(src: string) => void>;
  attachMedia: Mock<(el: HTMLVideoElement) => void>;
  destroy: Mock<() => void>;
  on: (event: string, cb: (...args: unknown[]) => void) => void;
  _fire: (event: string, ...args: unknown[]) => void;
}

let fakeHls: FakeHlsInstance;

function makeFakeHls(): FakeHlsInstance {
  const listeners: Record<string, ((...args: unknown[]) => void)[]> = {};

  const instance: FakeHlsInstance = {
    audioTrack: -1,
    subtitleTrack: -1,
    audioTracks: [],
    subtitleTracks: [],
    loadSource: mock((_src: string) => undefined),
    attachMedia: mock((_el: HTMLVideoElement) => undefined),
    destroy: mock(() => undefined),
    on(event: string, cb: (...args: unknown[]) => void) {
      (listeners[event] ??= []).push(cb);
    },
    _fire(event: string, ...args: unknown[]) {
      for (const cb of listeners[event] ?? []) cb(...args);
    },
  };

  return instance;
}

// Stub Hls module before any import that might pull it in.
// The constructor RETURNS fakeHls directly (returning an object from a
// constructor replaces `this`), so callers and tests share the same reference.
mock.module("hls.js", () => {
  function FakeHlsClass(this: unknown): FakeHlsInstance {
    return fakeHls;
  }

  (FakeHlsClass as unknown as { isSupported: () => boolean }).isSupported = () => true;
  (FakeHlsClass as unknown as { Events: Record<string, string> }).Events = {
    MANIFEST_PARSED: "hlsManifestParsed",
    SUBTITLE_TRACKS_UPDATED: "hlsSubtitleTracksUpdated",
    AUDIO_TRACKS_UPDATED: "hlsAudioTracksUpdated",
    ERROR: "hlsError",
  };

  return { default: FakeHlsClass };
});

// Mock only the narrow seam we need — use-locale-preference is not exercised
// for real by any other test, so mocking it here is safe.
let captionsEnabled = true;
mock.module("@/hooks/use-locale-preference", () => ({
  useLocalePreference: () => ({
    locale: "en",
    captionsEnabled,
    isUpdating: false,
    setLocale: async () => undefined,
    setCaptionsEnabled: async () => undefined,
  }),
}));

// Import component AFTER mocks are registered.
import { TutorialVideo, applyNativeTracks } from "./TutorialVideo";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function renderPlayer(locale: string) {
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={{ tutorials: { playVideo: "Play video" } }}
    >
      <TutorialVideo src="https://example.com/master.m3u8" poster="poster.jpg" />
    </NextIntlClientProvider>,
  );
}

// hls.js init is deferred until the user clicks the overlay play button (a
// sourceless <video> never fires `play`, so the button is the real trigger).
function triggerPlay(container: Element) {
  act(() => {
    const button = container.querySelector("button");
    if (button) fireEvent.click(button);
  });
}

function fireManifestParsed() {
  act(() => {
    fakeHls._fire("hlsManifestParsed");
  });
}

function fireSubtitleTracksUpdated() {
  act(() => {
    fakeHls._fire("hlsSubtitleTracksUpdated");
  });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

beforeEach(() => {
  captionsEnabled = true;
  fakeHls = makeFakeHls();
});

describe("TutorialVideo — track selection after MANIFEST_PARSED", () => {
  it("selects fr audio and fr subtitle when locale=fr and captionsEnabled=true", () => {
    captionsEnabled = true;
    fakeHls.audioTracks = [{ lang: "en" }, { lang: "fr" }];
    fakeHls.subtitleTracks = [{ lang: "en" }, { lang: "fr" }];

    const { container } = renderPlayer("fr");
    // hls.js init is deferred until play; trigger it before firing hls events.
    triggerPlay(container);
    fireManifestParsed();

    expect(fakeHls.audioTrack).toBe(1);
    expect(fakeHls.subtitleTrack).toBe(1);
  });

  it("disables subtitles (index -1) when captionsEnabled=false", () => {
    captionsEnabled = false;
    fakeHls.audioTracks = [{ lang: "en" }, { lang: "fr" }];
    fakeHls.subtitleTracks = [{ lang: "en" }, { lang: "fr" }];

    const { container } = renderPlayer("fr");
    triggerPlay(container);
    fireManifestParsed();

    expect(fakeHls.audioTrack).toBe(1);
    expect(fakeHls.subtitleTrack).toBe(-1);
  });

  it("falls back to en audio index (0) when locale 'af' is not in audioTracks", () => {
    captionsEnabled = true;
    fakeHls.audioTracks = [{ lang: "en" }, { lang: "fr" }];
    fakeHls.subtitleTracks = [{ lang: "en" }, { lang: "fr" }];

    const { container } = renderPlayer("af");
    triggerPlay(container);
    fireManifestParsed();

    // "af" not in audioTracks → falls back to "en" → index 0
    expect(fakeHls.audioTrack).toBe(0);
    // "af" not in subtitleTracks → subtitle null → -1
    expect(fakeHls.subtitleTrack).toBe(-1);
  });
});

describe("TutorialVideo — production ordering (tracks populate after manifest)", () => {
  it("selects the locale subtitle when tracks arrive only on SUBTITLE_TRACKS_UPDATED", () => {
    captionsEnabled = true;
    // Manifest parsed with EMPTY track lists (real hls.js ordering)...
    fakeHls.audioTracks = [];
    fakeHls.subtitleTracks = [];
    const { container } = renderPlayer("fr");
    triggerPlay(container);
    fireManifestParsed();
    expect(fakeHls.subtitleTrack).toBe(-1); // nothing to select yet

    // ...then hls.js populates the rendition lists and fires the update event.
    fakeHls.audioTracks = [{ lang: "en" }, { lang: "fr" }];
    fakeHls.subtitleTracks = [{ lang: "en" }, { lang: "fr" }];
    fireSubtitleTracksUpdated();
    expect(fakeHls.audioTrack).toBe(1);
    expect(fakeHls.subtitleTrack).toBe(1);
  });
});

describe("applyNativeTracks (Safari/iOS path)", () => {
  function fakeVideo(audio: { language: string; enabled: boolean }[], text: { language: string; mode: string }[]) {
    const audioList = Object.assign([...audio], { length: audio.length });
    return { audioTracks: audioList, textTracks: text } as unknown as HTMLVideoElement;
  }

  it("enables the locale audio + shows the locale caption", () => {
    const audio = [{ language: "en", enabled: true }, { language: "fr", enabled: false }];
    const text = [{ language: "en", mode: "disabled" }, { language: "fr", mode: "disabled" }];
    applyNativeTracks(fakeVideo(audio, text), "fr", true);
    expect(audio.find((a) => a.language === "fr")!.enabled).toBe(true);
    expect(audio.find((a) => a.language === "en")!.enabled).toBe(false);
    expect(text.find((t) => t.language === "fr")!.mode).toBe("showing");
    expect(text.find((t) => t.language === "en")!.mode).toBe("disabled");
  });

  it("disables all captions when captionsEnabled=false", () => {
    const audio = [{ language: "en", enabled: false }, { language: "fr", enabled: true }];
    const text = [{ language: "fr", mode: "showing" }];
    applyNativeTracks(fakeVideo(audio, text), "fr", false);
    expect(text[0].mode).toBe("disabled");
  });

  it("falls back to en audio for a locale without an audio track (af)", () => {
    const audio = [{ language: "en", enabled: false }, { language: "fr", enabled: true }];
    const text = [{ language: "af", mode: "disabled" }];
    applyNativeTracks(fakeVideo(audio, text), "af", true);
    expect(audio.find((a) => a.language === "en")!.enabled).toBe(true);
    expect(text.find((t) => t.language === "af")!.mode).toBe("showing");
  });
});

describe("TutorialVideo — lifecycle", () => {
  it("does NOT call loadSource or attachMedia until play is triggered", () => {
    fakeHls.audioTracks = [];
    fakeHls.subtitleTracks = [];

    renderPlayer("en");

    // hls.js init is deferred; nothing should have been called yet.
    expect(fakeHls.loadSource).not.toHaveBeenCalled();
    expect(fakeHls.attachMedia).not.toHaveBeenCalled();
  });

  it("calls loadSource and attachMedia after play is triggered", () => {
    fakeHls.audioTracks = [];
    fakeHls.subtitleTracks = [];

    const { container } = renderPlayer("en");
    triggerPlay(container);

    expect(fakeHls.loadSource).toHaveBeenCalledWith(
      "https://example.com/master.m3u8",
    );
    expect(fakeHls.attachMedia).toHaveBeenCalled();
  });

  it("renders a video element with the provided poster", () => {
    fakeHls.audioTracks = [];
    fakeHls.subtitleTracks = [];

    const { container } = renderPlayer("en");
    const video = container.querySelector("video") as HTMLVideoElement;

    expect(video).toBeDefined();
    expect(video.getAttribute("poster")).toBe("poster.jpg");
  });

  it("calls destroy on unmount after hls was loaded", () => {
    fakeHls.audioTracks = [];
    fakeHls.subtitleTracks = [];

    const { container, unmount } = renderPlayer("en");
    triggerPlay(container);
    unmount();

    expect(fakeHls.destroy).toHaveBeenCalled();
  });

  it("does NOT call destroy on unmount when play was never triggered", () => {
    fakeHls.audioTracks = [];
    fakeHls.subtitleTracks = [];

    const { unmount } = renderPlayer("en");
    unmount();

    expect(fakeHls.destroy).not.toHaveBeenCalled();
  });
});
