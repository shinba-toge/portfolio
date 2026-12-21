"use client";

import { useEffect, useRef, useState } from "react";
import type { ShortVideo as Video } from "@/data/portfolio";
import styles from "./short-video.module.css";

let speaking: HTMLVideoElement | null = null;

/** Plays muted while on screen unless motion is reduced; the visitor can pause it or turn the sound on. */
export function ShortVideo({ video }: { readonly video: Video }) {
  const ref = useRef<HTMLVideoElement>(null);
  const held = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio < 0.5) {
          element.pause();
          element.muted = true;
        } else if (!held.current && !still.matches) {
          void element.play().catch(() => {});
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const play = () => {
    held.current = false;
    void ref.current?.play().catch(() => {});
  };
  const togglePlay = () => {
    const element = ref.current;
    if (!element) return;
    if (element.paused) return play();
    held.current = true;
    element.pause();
  };
  const toggleSound = () => {
    const element = ref.current;
    if (!element) return;
    element.muted = !element.muted;
    if (element.muted) return;
    if (speaking && speaking !== element) speaking.muted = true;
    speaking = element;
    play();
  };

  return (
    <figure className={styles.short}>
      <div className={`${styles.frame} graphic-shadow`}>
        <video
          ref={ref}
          className={styles.video}
          src={`/shorts/${video.id}.mp4`}
          poster={`/shorts/${video.id}.jpg`}
          preload="none"
          muted
          loop
          playsInline
          aria-label={video.title}
          onClick={toggleSound}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onVolumeChange={(event) => setMuted(event.currentTarget.muted)}
        />
        <div className={styles.controls}>
          <button type="button" onClick={togglePlay} aria-label={`${playing ? "一時停止" : "再生"}: ${video.title}`}>
            <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
              <path d={playing ? "M2 1h3v10H2zM7 1h3v10H7z" : "M2 1l9 5-9 5z"} fill="currentColor" />
            </svg>
          </button>
          <button type="button" onClick={toggleSound}>
            {muted ? "音を出す" : "音を消す"}
          </button>
        </div>
      </div>
      <figcaption>
        <h4>{video.title}</h4>
        <p>{video.description}</p>
      </figcaption>
    </figure>
  );
}
