"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import type { ShortVideo as Video } from "@/data/portfolio";
import styles from "./short-video.module.css";

let speaking: HTMLVideoElement | null = null;

function speak(element: HTMLVideoElement) {
  if (speaking && speaking !== element) speaking.muted = true;
  speaking = element;
}

function seekTo(element: HTMLVideoElement | null, seconds: number) {
  if (!element || !Number.isFinite(element.duration)) return;
  element.currentTime = Math.min(Math.max(seconds, 0), element.duration);
}

function clock(seconds: number) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/** Plays muted while on screen unless motion is reduced; pressing it opens a large player with sound. */
export function ShortVideo({ video }: { readonly video: Video }) {
  const ref = useRef<HTMLVideoElement>(null);
  const largeRef = useRef<HTMLVideoElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const held = useRef(false);
  const visible = useRef(false);
  const expanded = useRef(false);
  const pressedBackdrop = useRef(false);
  const src = `/shorts/${video.id}.mp4`;
  const poster = `/shorts/${video.id}.jpg`;

  const resume = useCallback(() => {
    const element = ref.current;
    if (!element || held.current || expanded.current || !visible.current)
      return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    void element.play().catch(() => {});
  }, []);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible.current = entry.intersectionRatio >= 0.5;
        if (visible.current) return resume();
        element.pause();
        element.muted = true;
      },
      { threshold: 0.5 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [resume]);

  const togglePlay = () => {
    const element = ref.current;
    if (!element) return;
    held.current = !element.paused;
    if (held.current) return element.pause();
    void element.play().catch(() => {});
  };
  const toggleSound = (element: HTMLVideoElement | null) => {
    if (!element) return;
    element.muted = !element.muted;
    if (element.muted) return;
    speak(element);
    if (element === ref.current) held.current = false;
    void element.play().catch(() => {});
  };
  const expand = () => {
    const small = ref.current;
    const large = largeRef.current;
    const dialog = dialogRef.current;
    if (!small || !large || !dialog) return;
    expanded.current = true;
    small.pause();
    large.currentTime = small.currentTime;
    large.muted = false;
    speak(large);
    dialog.showModal();
    void large.play().catch(() => {});
  };
  const collapse = () => {
    const small = ref.current;
    const large = largeRef.current;
    expanded.current = false;
    if (!small || !large) return;
    large.pause();
    large.muted = true;
    small.muted = true;
    small.currentTime = large.currentTime;
    held.current = false;
    resume();
  };
  const toggleLarge = () => {
    const large = largeRef.current;
    if (!large) return;
    if (large.paused) void large.play().catch(() => {});
    else large.pause();
  };

  return (
    <>
      <figure className={styles.short}>
        <div className={`${styles.frame} graphic-shadow`}>
          <video
            ref={ref}
            className={styles.video}
            src={src}
            poster={poster}
            preload="none"
            muted
            loop
            playsInline
            aria-label={video.title}
            onClick={expand}
          />
          <Controls
            media={ref}
            title={video.title}
            onTogglePlay={togglePlay}
            onToggleSound={() => toggleSound(ref.current)}
            onSeek={(seconds) => seekTo(ref.current, seconds)}
            onExpand={expand}
          />
        </div>
        <figcaption>
          <h4>{video.title}</h4>
          <p>{video.description}</p>
        </figcaption>
      </figure>
      <dialog
        ref={dialogRef}
        className={styles.lightbox}
        aria-label={video.title}
        onClose={collapse}
        onPointerDown={(event) => {
          pressedBackdrop.current = event.target === event.currentTarget;
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget && pressedBackdrop.current) event.currentTarget.close();
        }}
      >
        <button
          type="button"
          className={styles.close}
          aria-label={`閉じる: ${video.title}`}
          onClick={() => dialogRef.current?.close()}
        >
          <span aria-hidden="true">×</span>
        </button>
        <div className={`${styles.frame} ${styles.large}`}>
          <video
            ref={largeRef}
            className={styles.video}
            src={src}
            poster={poster}
            preload="none"
            muted
            loop
            playsInline
            aria-label={video.title}
            onClick={toggleLarge}
          />
          <Controls
            media={largeRef}
            title={video.title}
            onTogglePlay={toggleLarge}
            onToggleSound={() => toggleSound(largeRef.current)}
            onSeek={(seconds) => seekTo(largeRef.current, seconds)}
          />
        </div>
      </dialog>
    </>
  );
}

function Controls({
  media,
  title,
  onTogglePlay,
  onToggleSound,
  onSeek,
  onExpand,
}: {
  readonly media: RefObject<HTMLVideoElement | null>;
  readonly title: string;
  readonly onTogglePlay: () => void;
  readonly onToggleSound: () => void;
  readonly onSeek: (seconds: number) => void;
  readonly onExpand?: () => void;
}) {
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const dragging = useRef(false);

  useEffect(() => {
    const element = media.current;
    if (!element) return;
    const sync = () => {
      setPlaying(!element.paused);
      setMuted(element.muted);
      if (!dragging.current) setTime(element.currentTime);
      setDuration(Number.isFinite(element.duration) ? element.duration : 0);
    };
    const events = [
      "play",
      "pause",
      "volumechange",
      "timeupdate",
      "durationchange",
      "seeking",
      "seeked",
    ] as const;
    events.forEach((name) => element.addEventListener(name, sync));
    return () =>
      events.forEach((name) => element.removeEventListener(name, sync));
  }, [media]);


  return (
    <div className={styles.controls}>
      <input
        type="range"
        className={styles.seek}
        min={0}
        max={duration || 1}
        step="any"
        value={time}
        disabled={!duration}
        aria-label={`再生位置: ${title}`}
        aria-valuetext={`${clock(time)} / ${clock(duration)}`}
        style={
          {
            "--progress": `${duration ? (time / duration) * 100 : 0}%`,
          } as CSSProperties
        }
        onPointerDown={() => {
          dragging.current = true;
          addEventListener("pointerup", () => (dragging.current = false), { once: true });
        }}
        onChange={(event) => {
          setTime(event.currentTarget.valueAsNumber);
          onSeek(event.currentTarget.valueAsNumber);
        }}
        onKeyDown={(event) => {
          const step = (
            {
              ArrowLeft: -5,
              ArrowDown: -5,
              ArrowRight: 5,
              ArrowUp: 5,
            } as Record<string, number>
          )[event.key];
          if (step === undefined) return;
          event.preventDefault();
          onSeek(time + step);
        }}
      />
      <div className={styles.buttons}>
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={`${playing ? "一時停止" : "再生"}: ${title}`}
        >
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
            <path
              d={playing ? "M2 1h3v10H2zM7 1h3v10H7z" : "M2 1l9 5-9 5z"}
              fill="currentColor"
            />
          </svg>
        </button>
        <button
          type="button"
          className={styles.push}
          onClick={onToggleSound}
          aria-label={`${muted ? "音を出す" : "音を消す"}: ${title}`}
        >
          <svg
            viewBox="0 0 16 16"
            width="16"
            height="16"
            aria-hidden="true"
            data-icon={muted ? "speaker-off" : "speaker"}
          >
            <path d="M2 6h3l4-3.5v11L5 10H2z" fill="currentColor" />
            {muted ? (
              <path
                d="M11 5.5l4 5M15 5.5l-4 5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            ) : (
              <path
                d="M11 5.5a3.5 3.5 0 0 1 0 5M12.8 3.5a6.2 6.2 0 0 1 0 9"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            )}
          </svg>
        </button>
        {onExpand && (
          <button
            type="button"
            onClick={onExpand}
            aria-label={`大きく表示: ${title}`}
          >
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path
                d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
