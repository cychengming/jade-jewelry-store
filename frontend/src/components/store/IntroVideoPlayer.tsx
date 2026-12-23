"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  RotateCcw,
  Radio,
  Sun,
  Captions,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Locale, Product, ProductMedia } from "@/lib/types";
import { useStore } from "@/context/StoreContext";
import { formatUsd } from "@/lib/i18n";

function buildNarrationScript(product: Product, locale: Locale): string {
  const minPrice = Math.min(...product.variants.map((v) => v.priceCentsUsd));
  const certTextEn = product.certificate
    ? ` Accompanied by ${product.certificate.issuerNameEn.split("—")[0].trim()} authenticity certificate number ${product.certificate.certNumber}.`
    : "";
  const certTextZh = product.certificate
    ? ` 附带权威鉴定证书，编号 ${product.certificate.certNumber}。`
    : "";

  if (locale === "zh") {
    return `欢迎品鉴${product.titleZh}。${product.originZh}，${product.gradeZh}，重约 ${product.weightGrams} 克。${product.descriptionZh}${product.isUnique ? "本件为天然孤品，仅此一件。" : ""}${certTextZh}`;
  }

  return `Presenting the ${product.titleEn}. Crafted from ${product.gradeEn} sourced from ${product.originEn}, weighing ${product.weightGrams} grams, priced at ${formatUsd(minPrice)} US dollars. ${product.descriptionEn}${certTextEn}`;
}

export function IntroVideoPlayer({
  media,
  product,
}: {
  media: ProductMedia;
  product: Product;
}) {
  const { locale } = useStore();
  const duration = media.durationSeconds ?? 22;
  const isRealStream = /\.(m3u8|mp4|webm)(\?|$)/i.test(media.playbackUrl);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Adaptive HLS playback setup for real Cloudflare Stream / MP4 URLs
  useEffect(() => {
    if (!isRealStream || media.status !== "READY") return;
    const video = videoRef.current;
    if (!video) return;

    let hlsInstance: import("hls.js").default | null = null;
    let cancelled = false;

    if (/\.m3u8(\?|$)/i.test(media.playbackUrl)) {
      if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = media.playbackUrl;
      } else {
        void import("hls.js")
          .then(({ default: Hls }) => {
            if (cancelled || !videoRef.current) return;
            if (Hls.isSupported()) {
              hlsInstance = new Hls();
              hlsInstance.loadSource(media.playbackUrl);
              hlsInstance.attachMedia(videoRef.current);
            } else {
              videoRef.current.src = media.playbackUrl;
            }
          })
          .catch(() => undefined);
      }
    } else {
      video.src = media.playbackUrl;
    }

    return () => {
      cancelled = true;
      hlsInstance?.destroy();
    };
  }, [isRealStream, media.playbackUrl, media.status]);

  // Seeded showcase fallback state (Ken Burns + Web Speech API narration)
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const chimeTimerRef = useRef<number | null>(null);
  const voiceSupportedRef = useRef<boolean>(true);

  const script = useMemo(
    () => buildNarrationScript(product, locale),
    [product, locale]
  );

  const captionChunks = useMemo(() => {
    const splitter = locale === "zh" ? /(?<=[。！？])/ : /(?<=[.!?])\s+/;
    return script
      .split(splitter)
      .map((s) => s.trim())
      .filter(Boolean);
  }, [script, locale]);

  const activeCaption = useMemo(() => {
    if (captionChunks.length === 0) return "";
    const ratio = Math.min(0.999, elapsed / duration);
    const idx = Math.floor(ratio * captionChunks.length);
    return captionChunks[idx] || captionChunks[0];
  }, [captionChunks, elapsed, duration]);

  const stopAmbientAudio = useCallback(() => {
    if (chimeTimerRef.current !== null) {
      window.clearInterval(chimeTimerRef.current);
      chimeTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
  }, []);

  const startAmbientAudio = useCallback(() => {
    stopAmbientAudio();
    if (typeof window === "undefined") return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33];
      let step = 0;

      const playPluck = () => {
        if (!audioCtxRef.current || audioCtxRef.current.state === "closed") return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(notes[step % notes.length], now);
        step += 1;

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.022, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 2.2);
      };

      playPluck();
      chimeTimerRef.current = window.setInterval(playPluck, 2400);
    } catch {
      // Ignore if AudioContext cannot start
    }
  }, [stopAmbientAudio]);

  const stopSpeech = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const startSpeech = useCallback(
    (textToSpeak: string, targetLocale: Locale) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        voiceSupportedRef.current = false;
        return;
      }

      const synth = window.speechSynthesis;
      synth.cancel();

      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      const targetLang = targetLocale === "zh" ? "zh-CN" : "en-US";
      utterance.lang = targetLang;
      utterance.rate = targetLocale === "zh" ? 0.98 : 0.95;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;

      const voices = synth.getVoices();
      if (voices.length > 0) {
        const preferred =
          voices.find(
            (v) =>
              v.lang.toLowerCase().startsWith(targetLocale === "zh" ? "zh" : "en") &&
              /natural|neural|xiaoxiao|aria|jenny|google/i.test(v.name)
          ) ||
          voices.find((v) =>
            v.lang.toLowerCase().startsWith(targetLocale === "zh" ? "zh" : "en")
          );
        if (preferred) utterance.voice = preferred;
      }

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      synth.speak(utterance);
      setIsSpeaking(true);
    },
    []
  );

  useEffect(() => {
    return () => {
      stopSpeech();
      stopAmbientAudio();
    };
  }, [stopSpeech, stopAmbientAudio, media.id]);

  useEffect(() => {
    if (!isRealStream && playing && !muted) {
      startSpeech(script, locale);
    }
  }, [isRealStream, locale, script, playing, muted, startSpeech]);

  useEffect(() => {
    if (isRealStream || !playing) return;
    const timer = window.setInterval(() => {
      setElapsed((prev) => {
        if (prev + 0.25 >= duration) {
          return 0;
        }
        return prev + 0.25;
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [isRealStream, playing, duration]);

  // Branch A: Real Cloudflare Stream Adaptive HLS / Direct Video
  if (isRealStream) {
    if (media.status === "UPLOADING") {
      return (
        <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-stone-warm bg-jade-950 shadow-sm">
          <img
            src={media.thumbnailUrl}
            alt={media.captionEn || "Video transcoding"}
            className="absolute inset-0 h-full w-full object-cover opacity-50"
          />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/45 p-6 text-center text-white">
            <Loader2 className="h-9 w-9 animate-spin text-gold-200" />
            <div className="text-sm font-semibold">
              {locale === "en"
                ? "Transcoding 1080p HLS on Cloudflare Stream..."
                : "Cloudflare Stream 正在转码高清品鉴视频..."}
            </div>
            <p className="max-w-xs text-xs text-white/75">
              {locale === "en"
                ? "Adaptive streaming will appear automatically once transcoding finishes."
                : "转码完成后将自动切换为流畅自适应高清播放。"}
            </p>
          </div>
        </div>
      );
    }

    if (media.status === "FAILED") {
      return (
        <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-rose-200 bg-jade-950 shadow-sm">
          <img
            src={media.thumbnailUrl}
            alt={media.captionEn || "Video unavailable"}
            className="absolute inset-0 h-full w-full object-cover opacity-40"
          />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/55 p-6 text-center text-white">
            <AlertCircle className="h-8 w-8 text-rose-400" />
            <div className="text-sm font-semibold">
              {locale === "en"
                ? "Video processing failed"
                : "视频转码失败，请重新上传"}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-stone-warm bg-black shadow-sm">
        <video
          ref={videoRef}
          controls
          playsInline
          preload="metadata"
          poster={media.thumbnailUrl}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="pointer-events-none absolute left-3.5 top-3.5 flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-black/65 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
            <Radio className="h-3 w-3 text-emerald-400" />
            <span>Cloudflare Stream · Adaptive HLS</span>
          </span>
        </div>
      </div>
    );
  }

  // Branch B: Curated Seeded Showcase (Ken Burns + Bilingual Voice Narration)
  const handleTogglePlay = () => {
    if (playing) {
      setPlaying(false);
      stopSpeech();
      stopAmbientAudio();
    } else {
      setPlaying(true);
      if (!muted) {
        startAmbientAudio();
        startSpeech(script, locale);
      }
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (nextMuted) {
      stopSpeech();
      stopAmbientAudio();
    } else if (playing) {
      startAmbientAudio();
      startSpeech(script, locale);
    }
  };

  const handleReplay = () => {
    setElapsed(0);
    setPlaying(true);
    if (!muted) {
      startAmbientAudio();
      startSpeech(script, locale);
    }
  };

  const progressPct = Math.min(100, (elapsed / duration) * 100);
  const formatSec = (s: number) => {
    const whole = Math.floor(s);
    return `0:${whole < 10 ? "0" : ""}${whole}`;
  };

  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-stone-warm bg-jade-950 shadow-sm select-none">
      {/* Animated high-res showcase simulating smooth 360° daylight video playback */}
      <img
        src={media.playbackUrl}
        alt={media.captionEn || "Product intro video"}
        className={`absolute inset-0 h-full w-full object-cover object-center ${
          playing ? "animate-kenburns" : "animate-kenburns-paused"
        }`}
      />

      {/* Luminous specular daylight sheen sweeping across jade while playing */}
      {playing && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="animate-jade-sheen absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/18 to-transparent" />
        </div>
      )}

      {/* Subtle vignette for controls */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/35" />

      {/* Top stream HUD */}
      <div className="absolute left-3.5 right-3.5 top-3.5 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
          <Radio className="h-3 w-3 text-emerald-400" />
          <span>Cloudflare Stream · 1080p HLS</span>
        </span>
        <div className="flex items-center gap-1.5">
          {playing && !muted && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-jade-900/90 border border-emerald-400/35 px-2.5 py-1 text-[11px] font-medium text-emerald-200 backdrop-blur-xs">
              <span className="flex items-end gap-0.5 h-3">
                <span className="w-0.5 bg-emerald-300 rounded-full animate-pulse h-2" />
                <span className="w-0.5 bg-emerald-300 rounded-full animate-pulse h-3" />
                <span className="w-0.5 bg-emerald-300 rounded-full animate-pulse h-1.5" />
              </span>
              <span>
                {isSpeaking
                  ? locale === "en"
                    ? "Curator Voice On"
                    : "鉴赏语音讲解中"
                  : locale === "en"
                    ? "Audio On"
                    : "音频已开启"}
              </span>
            </span>
          )}
          <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[11px] text-gold-200 backdrop-blur-xs">
            <Sun className="h-3 w-3" />
            <span>{locale === "en" ? "Daylight" : "自然光"}</span>
          </span>
        </div>
      </div>

      {/* Center Play overlay button when paused */}
      {!playing && (
        <button
          type="button"
          onClick={handleTogglePlay}
          className="group absolute inset-0 flex flex-col items-center justify-center gap-3 cursor-pointer"
          aria-label="Play intro video with voice narration"
        >
          <span className="flex h-18 w-18 items-center justify-center rounded-full bg-white/95 text-jade-950 shadow-2xl ring-4 ring-white/25 transition-transform group-hover:scale-105">
            <Play className="h-8 w-8 fill-current ml-1" />
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-black/70 px-4 py-1.5 text-xs font-medium text-white backdrop-blur-xs">
            <Volume2 className="h-3.5 w-3.5 text-gold-200" />
            <span>
              {locale === "en"
                ? `Play Intro Video with Voice (${formatSec(duration)})`
                : `点击播放含语音品鉴视频 (${formatSec(duration)})`}
            </span>
          </span>
        </button>
      )}

      {/* Live Voice Narration Subtitle Pill while playing */}
      {playing && showCaptions && activeCaption && (
        <div className="pointer-events-none absolute bottom-24 left-4 right-4 flex justify-center">
          <div className="max-w-lg rounded-xl bg-black/72 px-3.5 py-2 text-center text-xs leading-relaxed text-white/95 backdrop-blur-xs shadow-lg">
            {activeCaption}
          </div>
        </div>
      )}

      {/* Bottom Controls */}
      <div className="absolute bottom-0 left-0 right-0 p-4 text-white">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="truncate font-medium text-white/95">
            {locale === "en"
              ? media.captionEn || "Studio 360° Intro Video"
              : media.captionZh || "自然光 360° 品鉴视频"}
          </span>
          <span className="ml-2 shrink-0 font-mono text-[11px] text-white/75">
            {formatSec(elapsed)} / {formatSec(duration)}
          </span>
        </div>

        {/* Interactive Scrub Bar */}
        <div
          className="group/bar relative h-2 w-full cursor-pointer rounded-full bg-white/25"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(
              0,
              Math.min(1, (e.clientX - rect.left) / rect.width)
            );
            setElapsed(ratio * duration);
          }}
        >
          <div
            className="h-full rounded-full bg-gold-500 transition-all duration-150"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="mt-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/18 hover:bg-white/28 transition-colors cursor-pointer"
              aria-label={playing ? "Pause" : "Play"}
            >
              {playing ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4 fill-current ml-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={handleReplay}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition-colors cursor-pointer"
              aria-label="Replay"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleToggleMute}
              className={`flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
                muted
                  ? "bg-white/15 text-white/75 hover:bg-white/25"
                  : "bg-jade-700/85 text-white hover:bg-jade-700"
              }`}
              aria-label={muted ? "Unmute voice" : "Mute voice"}
            >
              {muted ? (
                <>
                  <VolumeX className="h-3.5 w-3.5" />
                  <span>{locale === "en" ? "Muted" : "已静音"}</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>{locale === "en" ? "Voice" : "语音"}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowCaptions((c) => !c)}
              className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
                showCaptions
                  ? "bg-white/25 text-gold-200"
                  : "bg-white/10 text-white/60 hover:bg-white/20"
              }`}
              title={locale === "en" ? "Toggle subtitles" : "切换字幕"}
              aria-label="Toggle subtitles"
            >
              <Captions className="h-4 w-4" />
            </button>
          </div>

          <span className="font-mono text-[10px] text-white/60">
            UID: {media.providerId}
          </span>
        </div>
      </div>
    </div>
  );
}
