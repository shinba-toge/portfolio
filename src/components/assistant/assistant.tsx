"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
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

type Corner = "free" | "ducked" | "footer";

/** The mascot ducks below the edge while the Hero's demo links, the mail and GitHub links or the footer need the corner. */
function useCorner() {
  const [corner, setCorner] = useState<Corner>("ducked");
  useEffect(() => {
    const links = document.querySelectorAll(".hero-projects, #contact a, #github a");
    const footer = document.querySelector(".site-footer");
    if (!links.length || !footer || typeof IntersectionObserver === "undefined") return;
    const visible = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) =>
        isIntersecting ? visible.add(target) : visible.delete(target),
      );
      setCorner(visible.has(footer) ? "footer" : visible.size ? "ducked" : "free");
    });
    links.forEach((link) => observer.observe(link));
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);
  return corner;
}

function followUps(lastQuestion: string | undefined): readonly TopicId[] {
  const last = Object.values(topics).find(({ question }) => question === lastQuestion);
  return last?.next ?? openingTopics.slice(0, 3);
}

export function Assistant({ source = defaultSource }: { readonly source?: AnswerSource }) {
  const [open, setOpen] = useState(false);
  const [visited, setVisited] = useState(false);
  const [cue, setCue] = useState<MascotCue>({ mood: "idle" });
  const [design, setDesign] = useState<DesignId | null>(null);
  const { exchanges, ask, stop } = useConversation(source);
  const reduced = useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia?.(REDUCED_MOTION).matches ?? false,
    () => false,
  );
  const corner = useCorner();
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
      data-corner={open ? "free" : corner}
      data-visited={visited}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.nativeEvent.isComposing && open && !design) hide();
      }}
    >
      <button
        ref={launcherRef}
        type="button"
        className={styles.launcher}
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
