import { useCallback, useEffect, useRef, useState } from "react";
import type { AnswerPart } from "@/data/assistant";
import type { AnswerSource, ChatMessage } from "./answer-source";

export interface Exchange {
  readonly id: number;
  readonly question: string;
  readonly parts: readonly AnswerPart[];
  readonly status: "waiting" | "answering" | "done" | "failed" | "stopped";
}

function plainText(parts: readonly AnswerPart[]) {
  return parts
    .flatMap((part) => {
      if (part.kind === "text") return [part.text];
      return part.kind === "steps" ? part.steps.map(({ title, text }) => `\n${title}: ${text}`) : [];
    })
    .join("");
}

/** Streamed text arrives in fragments that belong to one paragraph flow. */
function append(parts: readonly AnswerPart[], part: AnswerPart): readonly AnswerPart[] {
  const last = parts.at(-1);
  return part.kind === "text" && last?.kind === "text"
    ? [...parts.slice(0, -1), { kind: "text", text: last.text + part.text }]
    : [...parts, part];
}

function toMessages(history: readonly Exchange[], question: string): ChatMessage[] {
  return [
    ...history
      .filter(({ status }) => status === "done")
      .flatMap((entry): ChatMessage[] => [
        { role: "user", content: entry.question },
        { role: "assistant", content: plainText(entry.parts) },
      ]),
    { role: "user", content: question },
  ];
}

export function useConversation(source: AnswerSource) {
  const [exchanges, setExchanges] = useState<readonly Exchange[]>([]);
  const running = useRef<AbortController | null>(null);

  useEffect(() => () => running.current?.abort(), []);

  const ask = useCallback(
    async (question: string): Promise<boolean> => {
      if (running.current) return false;
      const controller = new AbortController();
      running.current = controller;
      const id = exchanges.length;
      const update = (change: (entry: Exchange) => Exchange) => {
        setExchanges((all) => all.map((entry) => (entry.id === id ? change(entry) : entry)));
      };
      setExchanges((all) => [...all, { id, question, parts: [], status: "waiting" }]);
      try {
        for await (const part of source.answer(toMessages(exchanges, question), controller.signal)) {
          if (controller.signal.aborted) break;
          update((entry) => ({ ...entry, parts: append(entry.parts, part), status: "answering" }));
        }
        controller.signal.throwIfAborted();
        update((entry) => ({ ...entry, status: "done" }));
        return true;
      } catch {
        update((entry) => ({ ...entry, status: controller.signal.aborted ? "stopped" : "failed" }));
        return false;
      } finally {
        if (running.current === controller) running.current = null;
      }
    },
    [exchanges, source],
  );

  const stop = useCallback(() => running.current?.abort(), []);

  return { exchanges, ask, stop };
}
