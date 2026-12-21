import { readdirSync, statSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import worker, { serveRange } from "../../worker/index";
import shortSizes from "../../worker/short-sizes.json";

class FixedLengthStream extends TransformStream<Uint8Array, Uint8Array> {
  constructor(length: number) {
    let seen = 0;
    super({
      transform(chunk, controller) {
        seen += chunk.byteLength;
        controller.enqueue(chunk);
      },
      flush() {
        if (seen !== length) throw new Error(`expected ${length} bytes, got ${seen}`);
      },
    });
  }
}
beforeEach(() => vi.stubGlobal("FixedLengthStream", FixedLengthStream));

const bytes = Uint8Array.from({ length: 100 }, (_, index) => index);
const assets = {
  fetch: vi.fn(async (request: Request) => {
    if (request.headers.get("If-None-Match") === '"v1"')
      return new Response(null, { status: 304 });
    const chunks = [bytes.subarray(0, 7), bytes.subarray(7, 40), bytes.subarray(40)];
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        chunks.forEach((chunk) => controller.enqueue(chunk));
        controller.close();
      },
    });
    return new Response(body, {
      headers: { "Content-Type": "video/mp4", ETag: '"v1"' },
    });
  }),
};
const sizes = { "/shorts/a.mp4": 100 };
const get = (headers: Record<string, string> = {}, method = "GET") =>
  serveRange(
    new Request("https://example.com/shorts/a.mp4", { method, headers }),
    assets,
    sizes,
  );

describe("shorts range worker", () => {
  it("answers a byte range with 206 and only those bytes", async () => {
    const response = await get({ Range: "bytes=10-19" });
    expect(response.status).toBe(206);
    expect(response.headers.get("Content-Range")).toBe("bytes 10-19/100");
    expect(response.headers.get("Content-Length")).toBe("10");
    expect(response.headers.get("Content-Type")).toBe("video/mp4");
    expect([...new Uint8Array(await response.arrayBuffer())]).toEqual([
      10, 11, 12, 13, 14, 15, 16, 17, 18, 19,
    ]);
    expect(assets.fetch.mock.lastCall![0].headers.get("Range")).toBeNull();
  });

  it("stops reading the file once the range is sent", async () => {
    let pulled = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(bytes.subarray(pulled * 10, pulled * 10 + 10));
        pulled += 1;
        if (pulled === 10) controller.close();
      },
    });
    const response = await serveRange(
      new Request("https://example.com/shorts/a.mp4", { headers: { Range: "bytes=12-15" } }),
      { fetch: async () => new Response(body) },
      sizes,
    );
    expect([...new Uint8Array(await response.arrayBuffer())]).toEqual([12, 13, 14, 15]);
    expect(pulled).toBeLessThan(5);
  });

  it("returns the whole file when its size is not recorded", async () => {
    const response = await serveRange(
      new Request("https://example.com/shorts/b.mp4", { headers: { Range: "bytes=0-1" } }),
      assets,
      sizes,
    );
    expect(response.status).toBe(200);
    expect((await response.arrayBuffer()).byteLength).toBe(100);
  });

  it("records the size of every short in public/shorts", () => {
    const dir = "public/shorts/";
    const actual = Object.fromEntries(
      readdirSync(dir)
        .filter((name) => name.endsWith(".mp4"))
        .map((name) => [`/shorts/${name}`, statSync(dir + name).size]),
    );
    expect(shortSizes).toEqual(actual);
  });

  it("cuts a range that spans several chunks of the file", async () => {
    const response = await get({ Range: "bytes=5-41" });
    expect([...new Uint8Array(await response.arrayBuffer())]).toEqual(
      Array.from({ length: 37 }, (_, index) => index + 5),
    );
  });

  it("passes a compressed file through whole", async () => {
    const response = await serveRange(
      new Request("https://example.com/shorts/a.mp4", { headers: { Range: "bytes=0-1" } }),
      { fetch: async () => new Response(bytes, { headers: { "Content-Encoding": "br" } }) },
      sizes,
    );
    expect(response.status).toBe(200);
    expect((await response.arrayBuffer()).byteLength).toBe(100);
  });

  it("supports open-ended, suffix and over-long ranges as Safari sends them", async () => {
    expect(
      (await get({ Range: "bytes=0-1" })).headers.get("Content-Range"),
    ).toBe("bytes 0-1/100");
    expect(
      (await get({ Range: "bytes=90-" })).headers.get("Content-Range"),
    ).toBe("bytes 90-99/100");
    expect(
      (await get({ Range: "bytes=-5" })).headers.get("Content-Range"),
    ).toBe("bytes 95-99/100");
    expect(
      (await get({ Range: "bytes=-500" })).headers.get("Content-Range"),
    ).toBe("bytes 0-99/100");
    expect(
      (await get({ Range: "bytes=95-500" })).headers.get("Content-Range"),
    ).toBe("bytes 95-99/100");
  });

  it("answers 416 for a range outside the file", async () => {
    for (const range of ["bytes=100-", "bytes=20-10", "bytes=-0"]) {
      const response = await get({ Range: range });
      expect(response.status).toBe(416);
      expect(response.headers.get("Content-Range")).toBe("bytes */100");
    }
  });

  it("returns the whole file for no range, an unreadable range, a stale If-Range or HEAD", async () => {
    for (const [headers, method] of [
      [{}, "GET"],
      [{ Range: "bytes=0-1,5-6" }, "GET"],
      [{ Range: "items=0-1" }, "GET"],
      [{ Range: "bytes=0-1", "If-Range": '"old"' }, "GET"],
      [{ Range: "bytes=0-1" }, "HEAD"],
    ] as const) {
      const response = await get(headers, method);
      expect(response.status).toBe(200);
      expect(response.headers.get("Accept-Ranges")).toBe("bytes");
      if (method === "GET")
        expect((await response.arrayBuffer()).byteLength).toBe(100);
    }
    expect((await get({ Range: "bytes=0-1", "If-Range": '"v1"' })).status).toBe(
      206,
    );
  });

  it("passes revalidation through untouched", async () => {
    const response = await worker.fetch(
      new Request("https://example.com/shorts/a.mp4", {
        headers: { "If-None-Match": '"v1"', Range: "bytes=0-1" },
      }),
      { ASSETS: assets },
    );
    expect(response.status).toBe(304);
  });
});
