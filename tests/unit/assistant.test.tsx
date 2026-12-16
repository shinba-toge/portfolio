import { StrictMode } from "react";
import { createEvent, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Assistant } from "@/components/assistant/assistant";
import { createApiSource, createPreparedSource } from "@/components/assistant/answer-source";
import { designs, topics } from "@/data/assistant";
import { contactEmail, demoUrls } from "@/data/public-links";
import { startAnswerServer } from "./answer-server";

vi.mock("@/components/assistant/mascot-figure", () => ({
  MascotFigure: ({ cue }: { cue: { mood: string } }) => <i data-testid="mascot" data-mood={cue.mood} />,
}));

const launcher = () => screen.getByRole("button", { name: /チャットを開く/ });
const log = () => screen.getByRole("log", { name: "会話" });
const mood = () => screen.getByTestId("mascot").dataset.mood;

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    setTimeout(() => this.dispatchEvent(new Event("close")));
  };
});

let stop: (() => Promise<void>) | undefined;
afterEach(async () => {
  vi.restoreAllMocks();
  await stop?.();
  stop = undefined;
});

describe("prepared assistant", () => {
  const open = () => {
    render(<Assistant source={createPreparedSource(0)} />);
    fireEvent.click(launcher());
  };

  it("answers a chosen question without any request and says it is not connected to AI", async () => {
    const request = vi.spyOn(globalThis, "fetch");
    open();
    expect(screen.getByText(/AI は未接続/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: topics.rag.question }));
    expect(mood()).toBe("think");
    expect(await within(log()).findByText("資料の準備")).toBeInTheDocument();
    await waitFor(() => expect(mood()).toBe("happy"));
    expect(request).not.toHaveBeenCalled();
  });

  it("offers the next questions and links to the demos and mail", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: topics.demos.question }));
    expect(await screen.findByRole("link", { name: /Resource Scheduler/ })).toHaveAttribute("href", demoUrls.schedule);
    const next = screen.getByRole("group", { name: "次の質問" });
    await waitFor(() =>
      expect(within(next).getAllByRole("button").map((button) => button.textContent)).toEqual(
        topics.demos.next.map((id) => topics[id].question),
      ),
    );
    await waitFor(() => expect(within(next).getAllByRole("button")[0]).toBeEnabled());
    fireEvent.click(within(log()).getByRole("button", { name: topics.contact.question }));
    expect(await screen.findByRole("link", { name: /メールを送る/ })).toHaveAttribute("href", `mailto:${contactEmail}`);
  });

  it("opens the full design, and Escape inside it leaves the chat open", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: topics.chatbot.question }));
    fireEvent.click(await screen.findByRole("button", { name: "設計を詳しく見る" }));
    const dialog = screen.getByRole("dialog", { name: designs.chatbot.title });
    for (const decision of designs.chatbot.decisions) expect(within(dialog).getByText(decision)).toBeInTheDocument();
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.getByRole("button", { name: "チャットを閉じる" })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "設計を閉じる" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("keeps the full design open when effects run twice, and starts reading from its body", async () => {
    render(
      <StrictMode>
        <Assistant source={createPreparedSource(0)} />
      </StrictMode>,
    );
    fireEvent.click(launcher());
    fireEvent.click(screen.getByRole("button", { name: topics.rag.question }));
    fireEvent.click(await screen.findByRole("button", { name: "設計を詳しく見る" }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByRole("dialog", { name: designs.rag.title })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "設計の内容" })).toHaveFocus();
  });

  it("closes with Escape, returns focus and keeps the conversation", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: topics.inside.question }));
    await within(log()).findByText(/AI にはつないでいない/);
    fireEvent.keyDown(log(), { key: "Escape" });
    await waitFor(() => expect(launcher()).toHaveFocus());
    expect(launcher()).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(launcher());
    expect(within(log()).getByText(/AI にはつないでいない/)).toBeInTheDocument();
  });
});

describe("assistant connected to a backend", () => {
  const ask = (question: string) => {
    fireEvent.change(screen.getByRole("textbox", { name: "質問" }), { target: { value: question } });
    fireEvent.click(screen.getByRole("button", { name: "送る" }));
  };

  it("accepts free text and streams the reply into the same screen, with the history", async () => {
    const bodies: string[] = [];
    let finish = () => {};
    const server = await startAnswerServer(async (body, _request, response) => {
      bodies.push(body);
      response.write("はい、");
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
      response.end("対応できます。");
    });
    stop = server.close;
    render(<Assistant source={createApiSource(server.url)} />);
    fireEvent.click(launcher());
    expect(screen.getByText("入力した質問には AI が答えます")).toBeInTheDocument();
    ask("   ");
    expect(bodies).toHaveLength(0);
    ask("在庫管理も頼めますか");
    expect(await within(log()).findByText("はい、")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "送る" })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "質問" })).toHaveFocus();
    finish();
    expect(await within(log()).findByText("はい、対応できます。")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "送る" })).toBeEnabled());
    ask("納期は？");
    await waitFor(() => expect(bodies).toHaveLength(2));
    finish();
    expect(JSON.parse(bodies[1]).messages).toEqual([
      { role: "user", content: "在庫管理も頼めますか" },
      { role: "assistant", content: "はい、対応できます。" },
      { role: "user", content: "納期は？" },
    ]);
  });

  it("explains a failed reply and lets the visitor ask again", async () => {
    const server = await startAnswerServer((_body, _request, response) => {
      response.statusCode = 500;
      response.end();
    });
    stop = server.close;
    render(<Assistant source={createApiSource(server.url)} />);
    fireEvent.click(launcher());
    ask("質問");
    expect(await within(log()).findByText(/答えを受け取れませんでした/)).toBeInTheDocument();
    await waitFor(() => expect(mood()).toBe("idle"));
    expect(screen.getByRole("button", { name: "送る" })).toBeEnabled();
  });

  it("lets the visitor stop a reply that never comes, then ask again", async () => {
    const bodies: string[] = [];
    const server = await startAnswerServer((body, _request, response) => {
      bodies.push(body);
      if (bodies.length > 1) response.end("はい。");
    });
    stop = server.close;
    render(<Assistant source={createApiSource(server.url)} />);
    fireEvent.click(launcher());
    ask("質問");
    await waitFor(() => expect(bodies).toHaveLength(1));
    fireEvent.click(screen.getByRole("button", { name: "止める" }));
    expect(await within(log()).findByText("途中で止めました。")).toBeInTheDocument();
    ask("もう一度");
    expect(await within(log()).findByText("はい。")).toBeInTheDocument();
    expect(JSON.parse(bodies[1]).messages).toEqual([{ role: "user", content: "もう一度" }]);
  });

  it("does not pull the reader back while a reply is streaming", async () => {
    let write = (text: string) => void text;
    const server = await startAnswerServer((_body, _request, response) => {
      write = (text) => void response.write(text);
      response.write("1");
    });
    stop = server.close;
    render(<Assistant source={createApiSource(server.url)} />);
    fireEvent.click(launcher());
    const scroll = vi.fn();
    log().scrollTo = scroll;
    ask("質問");
    expect(await within(log()).findByText("1")).toBeInTheDocument();
    const before = scroll.mock.calls.length;
    write("2");
    expect(await within(log()).findByText("12")).toBeInTheDocument();
    expect(scroll).toHaveBeenCalledTimes(before);
    fireEvent.click(screen.getByRole("button", { name: "止める" }));
  });

  it("keeps the chat open when Escape only cancels a Japanese conversion", () => {
    render(<Assistant source={createApiSource("http://127.0.0.1:9/")} />);
    fireEvent.click(launcher());
    const input = screen.getByRole("textbox", { name: "質問" });
    fireEvent(input, createEvent.keyDown(input, { key: "Escape", isComposing: true }));
    expect(screen.getByRole("complementary")).toHaveAttribute("data-open", "true");
  });
});
