/** Workers static assets ignore Range, which Safari needs to play video, so `/shorts/*` is answered here. */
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

export async function serveRange(
  request: Request,
  assets: Assets,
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

  const etag = asset.headers.get("ETag");
  const useRange =
    request.method === "GET" &&
    asset.status === 200 &&
    range &&
    (!ifRange || ifRange === etag) &&
    !asset.headers.has("Content-Encoding");
  if (!useRange)
    return new Response(asset.body, {
      status: asset.status,
      statusText: asset.statusText,
      headers,
    });

  const body = await asset.arrayBuffer();
  const size = body.byteLength;
  const part = parseRange(range, size);
  if (part === null) return new Response(body, { status: 200, headers });
  if (part === "unsatisfiable") {
    headers.set("Content-Range", `bytes */${size}`);
    headers.set("Content-Length", "0");
    return new Response(null, { status: 416, headers });
  }
  const length = part.end - part.start + 1;
  headers.set("Content-Range", `bytes ${part.start}-${part.end}/${size}`);
  headers.set("Content-Length", String(length));
  return new Response(new Uint8Array(body, part.start, length), { status: 206, headers });
}

const worker = {
  fetch(request: Request, env: { readonly ASSETS: Assets }) {
    return serveRange(request, env.ASSETS);
  },
};

export default worker;
