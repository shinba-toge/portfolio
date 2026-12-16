import { Box3, Euler, Matrix4, Quaternion, Vector3 } from "three";
import type { MotionFrame } from "./scene-pose";
import type { FormPart, Vector } from "./form-types";
export function formBounds(parts: readonly FormPart[]) {
  const bounds = new Box3();
  for (const part of parts) {
    part.geometry.computeBoundingBox();
    if (!part.geometry.boundingBox) continue;
    const matrix = new Matrix4().compose(
      new Vector3(...(part.position ?? [0, 0, 0])),
      new Quaternion().setFromEuler(new Euler(...(part.rotation ?? [0, 0, 0]))),
      new Vector3(1, 1, 1),
    );
    bounds.union(part.geometry.boundingBox.clone().applyMatrix4(matrix));
  }
  return bounds;
}

export function normalizeParts(parts: readonly FormPart[]) {
  const bounds = formBounds(parts);
  const center = bounds.getCenter(new Vector3());
  const size = Math.max(...bounds.getSize(new Vector3()).toArray());
  return { center, scale: Number.isFinite(size) && size > 0 ? 3.6 / size : 1 };
}

export function getFormPose(frame: MotionFrame): { position: Vector; rotation: Vector } {
  const theta = frame.phase * Math.PI * 2;
  return {
    position: [frame.pointerX * 0.13, Math.sin(theta) * 0.10 - frame.pointerY * 0.09, 0],
    rotation: [
      0.045 * Math.sin(theta) + frame.pointerY * 0.07,
      0.45 * Math.sin(theta) + frame.pointerX * 0.12,
      0.035 * Math.sin(theta) + frame.pointerX * 0.025,
    ],
  };
}
