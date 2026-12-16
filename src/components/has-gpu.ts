const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render/i;

let answer: boolean | undefined;

function probe() {
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return false;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return !SOFTWARE_RENDERER.test(name);
}

/** Preparing a 3D scene on a CPU renderer freezes the page, so ask before loading one. */
export function hasGpu() {
  return (answer ??= probe());
}
