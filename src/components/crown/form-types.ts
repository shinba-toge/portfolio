import type { BufferGeometry } from "three";
export type Vector = [number, number, number];
/** Material slots in grouped meshes: 0 ceramic, 1 cobalt, 2 satin edge. */
export interface FormPart {
  geometry: BufferGeometry;
  palette: "white" | "blue" | "edge" | "grouped";
  position?: Vector;
  rotation?: Vector;
}
