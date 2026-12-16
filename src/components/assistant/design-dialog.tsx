"use client";

import { useEffect, useRef } from "react";
import { designs, type DesignId } from "@/data/assistant";
import { contactEmail } from "@/data/public-links";
import styles from "./design-dialog.module.css";

export function DesignDialog({ id, onClose }: { readonly id: DesignId; readonly onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const design = designs[id];

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    bodyRef.current?.focus();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby="design-title"
      onClose={(event) => {
        if (!event.currentTarget.open) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div className={styles.sheet}>
        <div className={styles.header}>
          <h2 id="design-title">{design.title}</h2>
          <button type="button" aria-label="設計を閉じる" onClick={() => ref.current?.close()}>
            <span aria-hidden="true">×</span>
          </button>
        </div>
        <div ref={bodyRef} className={styles.body} role="region" aria-label="設計の内容" tabIndex={0}>
          <p className={styles.lead}>{design.lead}</p>
          {design.lanes.map(({ label, steps }) => (
            <section className={styles.lane} key={label} aria-label={label}>
              <h3>{label}</h3>
              <ol>
                {steps.map(({ title, role, reason, tools }) => (
                  <li key={title}>
                    <h4>{title}</h4>
                    <p>{role}</p>
                    <p className={styles.reason}>
                      <span>理由</span>
                      {reason}
                    </p>
                    {tools && (
                      <p className={styles.tools}>
                        <span>使う技術の例</span>
                        {tools.join(" / ")}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          ))}
          <section className={styles.decisions}>
            <h3>作る前に、一緒に決めること</h3>
            <ul>
              {design.decisions.map((decision) => (
                <li key={decision}>{decision}</li>
              ))}
            </ul>
            <a href={`mailto:${contactEmail}`}>この内容で相談する</a>
          </section>
        </div>
      </div>
    </dialog>
  );
}
