import { topics, type AnswerPart } from "@/data/assistant";

export interface ChatMessage {
  readonly role: "user" | "assistant";
  readonly content: string;
}

/** The chat UI depends only on this, so a real AI backend can replace the prepared answers. */
export interface AnswerSource {
  readonly acceptsFreeText: boolean;
  answer(messages: readonly ChatMessage[], signal: AbortSignal): AsyncIterable<AnswerPart>;
}

const NOT_PREPARED: readonly AnswerPart[] = [
  { kind: "text", text: "その質問の答えは用意していません。メールで直接お尋ねください。" },
  ...topics.contact.answer.slice(1),
];

function preparedAnswer(messages: readonly ChatMessage[]) {
  const question = messages.at(-1)?.content;
  return Object.values(topics).find((topic) => topic.question === question);
}

function pause(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const cancel = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", cancel);
      resolve();
    }, ms);
    if (signal.aborted) cancel();
    else signal.addEventListener("abort", cancel, { once: true });
  });
}

export function createPreparedSource(delayMs = 700): AnswerSource {
  return {
    acceptsFreeText: false,
    async *answer(messages, signal) {
      await pause(delayMs, signal);
      yield* preparedAnswer(messages)?.answer ?? NOT_PREPARED;
    },
  };
}

/**
 * Expects `POST { messages }` and a streamed UTF-8 plain-text reply.
 * The server owns the model key, input checks and rate limits, and must break the connection
 * when the model fails midway. Prepared choices keep their links, except the one about this chat.
 */
export function createApiSource(url: string): AnswerSource {
  return {
    acceptsFreeText: true,
    async *answer(messages, signal) {
      const prepared = preparedAnswer(messages);
      if (prepared && prepared !== topics.inside) {
        yield* prepared.answer;
        return;
      }
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages }),
        signal,
      });
      if (!response.ok || !response.body) throw new Error(`Assistant API: ${response.status}`);
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let empty = true;
      for (;;) {
        const { done, value } = await reader.read();
        const text = done ? decoder.decode() : decoder.decode(value, { stream: true });
        if (text.trim()) empty = false;
        if (text) yield { kind: "text", text };
        if (done && empty) throw new Error("Assistant API: empty reply");
        if (done) return;
      }
    },
  };
}

const apiUrl = process.env.NEXT_PUBLIC_ASSISTANT_API_URL;
export const defaultSource = apiUrl ? createApiSource(apiUrl) : createPreparedSource();
