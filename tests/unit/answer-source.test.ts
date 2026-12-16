import { afterEach, describe, expect, it } from "vitest";
import { createApiSource, createPreparedSource, type AnswerSource } from "@/components/assistant/answer-source";
import { topics, type AnswerPart } from "@/data/assistant";
import { contactEmail } from "@/data/public-links";
import { startAnswerServer } from "./answer-server";

async function collect(source: AnswerSource, content: string, signal = new AbortController().signal) {
  const parts: AnswerPart[] = [];
  for await (const part of source.answer([{ role: "user", content }], signal)) parts.push(part);
  return parts;
}

let stop: (() => Promise<void>) | undefined;
afterEach(async () => {
  await stop?.();
  stop = undefined;
});

describe("prepared answers", () => {
  it.each(Object.values(topics))("answers $question", async ({ question, answer }) => {
    expect(await collect(createPreparedSource(0), question)).toEqual(answer);
  });

  it("offers mail instead of guessing at a question it has no answer for", async () => {
    const parts = await collect(createPreparedSource(0), "単価はいくらですか？");
    expect(parts[0]).toMatchObject({ kind: "text", text: expect.stringContaining("用意していません") });
    expect(JSON.stringify(parts)).toContain(`mailto:${contactEmail}`);
  });

  it("stops when the conversation is cancelled", async () => {
    const controller = new AbortController();
    const pending = collect(createPreparedSource(10_000), topics.rag.question, controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });
});

describe("API answers", () => {
  it("sends the conversation and reads a streamed reply, even when a character is split", async () => {
    let received = "";
    const bytes = Buffer.from("こんにちは");
    const server = await startAnswerServer(async (body, _request, response) => {
      received = body;
      response.write(bytes.subarray(0, 4));
      await new Promise((resolve) => setTimeout(resolve, 20));
      response.end(bytes.subarray(4));
    });
    stop = server.close;
    const parts = await collect(createApiSource(server.url), "挨拶して");
    expect(parts.map((part) => (part.kind === "text" ? part.text : "")).join("")).toBe("こんにちは");
    expect(JSON.parse(received)).toEqual({ messages: [{ role: "user", content: "挨拶して" }] });
  });

  it("reports a refused request as a failure", async () => {
    const server = await startAnswerServer((_body, _request, response) => {
      response.statusCode = 429;
      response.end("too many");
    });
    stop = server.close;
    await expect(collect(createApiSource(server.url), "質問")).rejects.toThrow("429");
  });

  it("reports an empty reply as a failure", async () => {
    const server = await startAnswerServer((_body, _request, response) => void response.end("\n"));
    stop = server.close;
    await expect(collect(createApiSource(server.url), "質問")).rejects.toThrow("empty");
  });

  it("answers the prepared choices with their links, and leaves how it works to the AI", async () => {
    let requests = 0;
    const server = await startAnswerServer((_body, _request, response) => {
      requests += 1;
      response.end("AI の答え");
    });
    stop = server.close;
    const source = createApiSource(server.url);
    expect(await collect(source, topics.demos.question)).toEqual(topics.demos.answer);
    expect(requests).toBe(0);
    expect(await collect(source, topics.inside.question)).toEqual([{ kind: "text", text: "AI の答え" }]);
  });
});
