import type { AnswerPart, DesignId } from "@/data/assistant";
import type { Exchange } from "./use-conversation";
import styles from "./assistant.module.css";

function Part({ part, onOpenDesign }: { readonly part: AnswerPart; readonly onOpenDesign: (id: DesignId) => void }) {
  switch (part.kind) {
    case "text":
      return <p className={styles.text}>{part.text}</p>;
    case "steps":
      return (
        <ol className={styles.steps}>
          {part.steps.map(({ title, text }) => (
            <li key={title}>
              <strong>{title}</strong>
              <span>{text}</span>
            </li>
          ))}
        </ol>
      );
    case "links":
      return (
        <ul className={styles.links}>
          {part.links.map(({ label, href, note }) => (
            <li key={href}>
              <a href={href}>
                <strong>{label}</strong>
                {note && <span>{note}</span>}
              </a>
            </li>
          ))}
        </ul>
      );
    case "design":
      return (
        <button type="button" className={styles.more} onClick={() => onOpenDesign(part.id)}>
          設計を詳しく見る
        </button>
      );
  }
}

interface AnswerProps {
  readonly exchange: Exchange;
  readonly onOpenDesign: (id: DesignId) => void;
}

export function Answer({ exchange: { question, parts, status }, onOpenDesign }: AnswerProps) {
  return (
    <div className={styles.exchange} data-status={status}>
      <p className={styles.question}>{question}</p>
      {status === "waiting" ? (
        <p className={styles.waiting}>
          <span className={styles.srOnly}>答えを用意しています</span>
          <i aria-hidden="true" />
          <i aria-hidden="true" />
          <i aria-hidden="true" />
        </p>
      ) : (
        <div className={styles.answer}>
          {parts.map((part, index) => (
            <Part key={index} part={part} onOpenDesign={onOpenDesign} />
          ))}
          {status === "stopped" && <p className={styles.text}>途中で止めました。</p>}
          {status === "failed" && (
            <p className={styles.text}>答えを受け取れませんでした。少し待ってから、もう一度お試しください。</p>
          )}
        </div>
      )}
    </div>
  );
}
