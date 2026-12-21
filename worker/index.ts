/** Workers static assets ignore Range, which Safari needs to play video, so `/shorts/*` is answered here. */
import shortSizes from "./short-sizes.json";

declare class FixedLengthStream extends TransformStream<Uint8Array, Uint8Array> {
  constructor(length: number);
}

export interface Assets {
  fetch(request: Request): Promise<Response>;
}

function parseRange(
  header: string,
  size: number,
): { start: number; end: number } | "unsatisfiable" | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (match[1] === "" && match[2] === "")) return null;
  if (match[1] === "") {
    const length = Number(match[2]);
    if (length === 0) return "unsatisfiable";
    return { start: Math.max(size - length, 0), end: size - 1 };
  }
  const start = Number(match[1]);
  const end = match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
  if (start >= size || end < start) return "unsatisfiable";
  return { start, end };
}

function slice(start: number, length: number): TransformStream<Uint8Array, Uint8Array> {
  let offset = 0;
  return new TransformStream({
    transform(chunk, controller) {
      const from = Math.max(start - offset, 0);
      const to = Math.min(start + length - offset, chunk.byteLength);
      offset += chunk.byteLength;
      if (from < to) controller.enqueue(chunk.subarray(from, to));
      if (offset >= start + length) controller.terminate();
    },
  });
}

export async function serveRange(
  request: Request,
  assets: Assets,
  sizes: Readonly<Record<string, number>>,
): Promise<Response> {
  const range = request.headers.get("Range");
  const ifRange = request.headers.get("If-Range");
  const plain = new Request(request.url, {
    method: request.method,
    headers: request.headers,
  });
  plain.headers.delete("Range");
  plain.headers.delete("If-Range");
  const asset = await assets.fetch(plain);
  const headers = new Headers(asset.headers);
  headers.set("Accept-Ranges", "bytes");
  const whole = () =>
    new Response(asset.body, {
      status: asset.status,
      statusText: asset.statusText,
      headers,
    });

  const size = sizes[new URL(request.url).pathname];
  const useRange =
    request.method === "GET" &&
    asset.status === 200 &&
    range &&
    size !== undefined &&
    (!ifRange || ifRange === asset.headers.get("ETag")) &&
    !asset.headers.has("Content-Encoding");
  if (!useRange) return whole();

  const part = parseRange(range, size);
  if (part === null) return whole();
  if (part === "unsatisfiable") {
    await asset.body?.cancel();
    headers.set("Content-Range", `bytes */${size}`);
    headers.set("Content-Length", "0");
    return new Response(null, { status: 416, headers });
  }
  const length = part.end - part.start + 1;
  headers.set("Content-Range", `bytes ${part.start}-${part.end}/${size}`);
  headers.set("Content-Length", String(length));
  const body = length === size ? asset.body! : asset.body!.pipeThrough(slice(part.start, length));
  return new Response(body.pipeThrough(new FixedLengthStream(length)), { status: 206, headers });
}

const worker = {
  fetch(request: Request, env: { readonly ASSETS: Assets }) {
    return serveRange(request, env.ASSETS, shortSizes);
  },
};

export default worker;
