"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type RefObject } from "react";
import { openingTopics, topics, type DesignId, type TopicId } from "@/data/assistant";
import { Answer } from "./answer";
import { defaultSource, type AnswerSource } from "./answer-source";
import { DesignDialog } from "./design-dialog";
import type { MascotCue } from "./mascot-canvas";
import { MascotFigure } from "./mascot-figure";
import { useConversation } from "./use-conversation";
import styles from "./assistant.module.css";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReduced(notify: () => void) {
  const query = window.matchMedia?.(REDUCED_MOTION);
  query?.addEventListener("change", notify);
  return () => query?.removeEventListener("change", notify);
}

type Corner = "free" | "ducked" | "away";

// The figure's outermost pixels are transparent fur tips; the bubble is solid.
const EDGE = 4;
const PRESSABLE = 'main :is(a[href], button, summary, [role="button"], input, select, textarea, video), .site-footer a[href]';

const HIDING = { free: 0, ducked: 1, away: 2 } as const;
const RISE_AFTER_SCROLL_MS = 500;

const shown = (element: Element) =>
  element.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) ?? true;

/**
 * The mascot steps down at once while something to press passes under it, and away while even that would cover it.
 * It comes back up only once scrolling has rested, so a page full of links does not make it bob.
 */
function useCorner(standing: RefObject<HTMLElement | null>, ducked: RefObject<HTMLElement | null>, visited: boolean) {
  const [corner, setCorner] = useState<Corner>("away");
  const applied = useRef<Corner>("away");
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    let observers: IntersectionObserver[] = [];
    let frame = 0;
    let rise = 0;
    let lastScroll = -Infinity;
    let wanted = applied.current;

    const apply = (next: Corner) => {
      applied.current = next;
      setCorner(next);
    };
    const settle = () => {
      clearTimeout(rise);
      const wait = lastScroll + RISE_AFTER_SCROLL_MS - performance.now();
      if (wait > 0) rise = window.setTimeout(settle, wait);
      else apply(wanted);
    };
    const want = (next: Corner) => {
      wanted = next;
      if (HIDING[next] < HIDING[applied.current]) return settle();
      clearTimeout(rise);
      if (next !== applied.current) apply(next);
    };
    const scrolled = () => {
      lastScroll = performance.now();
    };

    const watch = () => {
      observers.forEach((observer) => observer.disconnect());
      const targets = [...document.querySelectorAll(PRESSABLE)];
      const { clientWidth, clientHeight } = document.documentElement;
      const covered = { standing: [] as Set<Element>[], ducked: [] as Set<Element>[] };
      const any = (sets: Set<Element>[]) => sets.some((set) => set.size > 0);
      const update = () => want(any(covered.ducked) ? "away" : any(covered.standing) ? "ducked" : "free");
      observers = (["standing", "ducked"] as const).flatMap((pose) => {
        const zone = (pose === "standing" ? standing : ducked).current;
        const boxes = zone ? [zone, ...zone.children].map((element) => element.getBoundingClientRect()) : [];
        return boxes
          .map((box, index) => ({ box, edge: index === 0 ? EDGE : 0 }))
          .filter(({ box }) => box.width > 0 && box.height > 0)
          .map(({ box, edge }) => {
            const seen = new Set<Element>();
            covered[pose].push(seen);
            const observer = new IntersectionObserver(
              (entries) => {
                entries.forEach(({ target, isIntersecting }) =>
                  isIntersecting && shown(target) ? seen.add(target) : seen.delete(target),
                );
                update();
              },
              { rootMargin: `${-box.top - edge}px ${box.right - clientWidth - edge}px ${box.bottom - clientHeight - edge}px ${-box.left - edge}px` },
            );
            targets.forEach((target) => observer.observe(target));
            return observer;
          });
      });
    };
    const rewatch = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(watch);
    };
    watch();
    window.addEventListener("scroll", scrolled, { passive: true });
    window.addEventListener("resize", rewatch);
    const added = new MutationObserver(rewatch);
    const main = document.querySelector("main");
    if (main) added.observe(main, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(rise);
      window.removeEventListener("scroll", scrolled);
      added.disconnect();
      window.removeEventListener("resize", rewatch);
      observers.forEach((observer) => observer.disconnect());
    };
  }, [standing, ducked, visited]);
  return corner;
}

function followUps(lastQuestion: string | undefined): readonly TopicId[] {
  const last = Object.values(topics).find(({ question }) => question === lastQuestion);
  return last?.next ?? openingTopics.slice(0, 3);
}

export function Assistant({ source = defaultSource }: { readonly source?: AnswerSource }) {
  const [open, setOpen] = useState(false);
  const [returning, setReturning] = useState(false);
  const [visited, setVisited] = useState(false);
  const [cue, setCue] = useState<MascotCue>({ mood: "idle" });
  const [design, setDesign] = useState<DesignId | null>(null);
  const { exchanges, ask, stop } = useConversation(source);
  const reduced = useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia?.(REDUCED_MOTION).matches ?? false,
    () => false,
  );
  const standingRef = useRef<HTMLDivElement>(null);
  const duckedRef = useRef<HTMLDivElement>(null);
  const corner = useCorner(standingRef, duckedRef, visited);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const last = exchanges.at(-1);
  const lastId = last?.id;
  const waiting = last?.status === "waiting";
  const busy = waiting || last?.status === "answering";

  const show = () => {
    setOpen(true);
    setVisited(true);
    setCue({ mood: "greet" });
  };
  const hide = () => {
    setOpen(false);
    setReturning(true);
    setCue({ mood: "idle" });
    requestAnimationFrame(() => launcherRef.current?.focus({ preventScroll: true }));
  };
  const send = async (question: string) => {
    if (busy) return;
    setCue({ mood: "think" });
    const answered = await ask(question);
    setCue({ mood: answered ? "happy" : "idle" });
  };
  const choose = (question: string) => {
    logRef.current?.focus({ preventScroll: true });
    void send(question);
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const question = String(new FormData(form).get("question") ?? "").trim();
    if (!question || busy) return;
    form.reset();
    inputRef.current?.focus({ preventScroll: true });
    void send(question);
  };

  useEffect(() => {
    if (open) logRef.current?.focus({ preventScroll: true });
  }, [open]);

  // Bring the question to the top once it is asked and once its answer starts, then leave the reader alone.
  useEffect(() => {
    const log = logRef.current;
    const entry = log?.lastElementChild;
    if (!log || lastId === undefined || !(entry instanceof HTMLElement)) return;
    log.scrollTo?.({ top: entry.offsetTop - 12, behavior: reduced ? "auto" : "smooth" });
  }, [lastId, waiting, reduced]);

  const choices = (ids: readonly TopicId[]) =>
    ids.map((id) => (
      <button type="button" key={id} disabled={busy} onClick={() => choose(topics[id].question)}>
        {topics[id].question}
      </button>
    ));

  return (
    <aside
      className={styles.assistant}
      aria-label="チャット案内"
      data-open={open}
      data-corner={open ? "free" : returning && corner === "away" ? "ducked" : corner}
      data-visited={visited}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.nativeEvent.isComposing && open && !design) hide();
      }}
    >
      <div className={styles.zones} aria-hidden="true">
        <div ref={standingRef} className={styles.launcher} data-pose="free">
          <span className={styles.bubble}>何か聞いてみる？</span>
        </div>
        <div ref={duckedRef} className={styles.launcher} data-pose="ducked">
          <span className={styles.bubble}>何か聞いてみる？</span>
        </div>
      </div>
      <button
        ref={launcherRef}
        type="button"
        className={styles.launcher}
        data-pose={open || corner === "free" ? "free" : "ducked"}
        onBlur={() => setReturning(false)}
        aria-expanded={open}
        aria-controls="assistant-panel"
        aria-label="何か聞いてみる？ チャットを開く"
        hidden={open}
        onClick={show}
      >
        <span className={styles.bubble}>何か聞いてみる？</span>
      </button>

      <section id="assistant-panel" className={styles.panel} aria-label="チャット" inert={!open}>
        <div className={styles.header}>
          <div>
            <h2>ポートフォリオ案内</h2>
            <p>{source.acceptsFreeText ? "入力した質問には AI が答えます" : "用意した回答で答えます（AI は未接続）"}</p>
          </div>
          <button type="button" aria-label="チャットを閉じる" onClick={hide}>
            <span aria-hidden="true">×</span>
          </button>
        </div>
        <div ref={logRef} className={styles.log} role="log" aria-label="会話" tabIndex={0}>
          <div className={styles.opening}>
            <p className={styles.text}>こんにちは！ 気になることを選んでください。</p>
            <div className={styles.choices}>{choices(openingTopics)}</div>
          </div>
          {exchanges.map((exchange) => (
            <Answer key={exchange.id} exchange={exchange} onOpenDesign={setDesign} />
          ))}
        </div>
        {last && (
          <div className={styles.followUps} role="group" aria-label="次の質問">
            {choices(followUps(last.question))}
          </div>
        )}
        {source.acceptsFreeText && (
          <form className={styles.form} onSubmit={submit}>
            <label className={styles.srOnly} htmlFor="assistant-question">質問</label>
            <input ref={inputRef} id="assistant-question" name="question" maxLength={500} autoComplete="off" placeholder="質問を入力" />
            {busy ? (
              <button
                type="button"
                key="stop"
                onClick={() => {
                  stop();
                  inputRef.current?.focus({ preventScroll: true });
                }}
              >
                止める
              </button>
            ) : (
              <button type="submit" key="send">送る</button>
            )}
          </form>
        )}
      </section>

      <div className={styles.mascot}>
        <MascotFigure cue={cue} still={reduced} />
      </div>

      {design && <DesignDialog id={design} onClose={() => setDesign(null)} />}
    </aside>
  );
}
