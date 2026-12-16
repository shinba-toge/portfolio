import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent, PointerEvent } from "react";

export type CrystalOrientation = { yaw: number; pitch: number };
const PITCH_LIMIT = .52;
const DRAG_THRESHOLD = 6;
const YAW_PER_PIXEL = .009;
const PITCH_PER_PIXEL = .006;
const ARROW_STEP = Math.PI / 12;
const YAW_DECAY = 1.2; // per second; measured drag speed decays, rather than jumping to a fixed end angle
const PITCH_DECAY = 4.5;
const MAX_YAW_SPEED = 17.5; // radians/second
const MAX_PITCH_SPEED = .85;
const TAP_SPEED = 9.6;
const STOP_SPEED = .08;
const MAX_MOMENTUM_SECONDS = 5;
const TAU = 2 * Math.PI;
const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));
const boundedYaw = (value: number) => Math.abs(value) > 8 * TAU ? value % TAU : value;

// Integrate exponential friction exactly over the elapsed interval, including
// the point where speed reaches the stop threshold. This avoids frame-rate
// dependence and lets quicker flicks travel farther than a deliberate drag.
function advanceAxis(speed: number, dt: number, friction: number) {
  if (Math.abs(speed) <= STOP_SPEED) return { delta: 0, speed: 0 };
  const timeToStop = Math.log(Math.abs(speed) / STOP_SPEED) / friction;
  const elapsed = Math.min(dt, timeToStop);
  const delta = speed * -Math.expm1(-friction * elapsed) / friction;
  return { delta, speed: dt >= timeToStop ? 0 : speed * Math.exp(-friction * elapsed) };
}

function measureVelocity(previous: number, instantaneous: number, dtMs: number) {
  if (previous === 0 || previous * instantaneous < 0) return instantaneous;
  const weight = 1 - Math.exp(-dtMs / 35);
  return previous + (instantaneous - previous) * weight;
}

export function dragOrientation(
  orientation: CrystalOrientation,
  dx: number,
  dy: number,
): CrystalOrientation {
  return {
    yaw: boundedYaw(orientation.yaw + dx * YAW_PER_PIXEL),
    pitch: clamp(orientation.pitch + dy * PITCH_PER_PIXEL, PITCH_LIMIT),
  };
}

type Gesture = {
  pointerId: number;
  surface: HTMLElement;
  touch: boolean;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  lastTime: number;
  moved: boolean;
  velocity: CrystalOrientation;
  tapBoost: number;
};

function releaseCapture(gesture: Gesture) {
  // A pointer may already have been cancelled by the browser's scroll handling.
  try {
    if (gesture.surface.hasPointerCapture?.(gesture.pointerId)) {
      gesture.surface.releasePointerCapture(gesture.pointerId);
    }
  } catch {
    /* already released */
  }
}

export function useCrystalOrbit({ reduced, onInteract }: {
  reduced: boolean;
  onInteract: () => void;
}) {
  const orientation = useRef<CrystalOrientation>({ yaw: 0, pitch: 0 });
  const gesture = useRef<Gesture | null>(null);
  const animation = useRef<number | null>(null);
  const momentum = useRef<CrystalOrientation>({ yaw: 0, pitch: 0 });
  const lastDirection = useRef<1 | -1>(1);
  const [active, setActive] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [revision, setRevision] = useState(0);

  const changed = useCallback(() => setRevision(value => value + 1), []);
  const cancelAnimation = useCallback(() => {
    if (animation.current !== null) {
      cancelAnimationFrame(animation.current);
      animation.current = null;
    }
    momentum.current = { yaw: 0, pitch: 0 };
  }, []);
  const clearGesture = useCallback(() => {
    const previous = gesture.current;
    gesture.current = null;
    if (previous) releaseCapture(previous);
  }, []);
  const stop = useCallback(() => {
    cancelAnimation();
    clearGesture();
    setDragging(false);
    setActive(false);
    changed();
  }, [cancelAnimation, clearGesture, changed]);

  const reset = useCallback(() => {
    orientation.current = { yaw: 0, pitch: 0 };
    lastDirection.current = 1;
    stop();
  }, [stop]);

  const startMomentum = useCallback((velocity: CrystalOrientation) => {
    cancelAnimation();
    momentum.current = {
      yaw: clamp(velocity.yaw, MAX_YAW_SPEED),
      pitch: clamp(velocity.pitch, MAX_PITCH_SPEED),
    };
    if (Math.max(Math.abs(momentum.current.yaw), Math.abs(momentum.current.pitch)) <= STOP_SPEED) {
      momentum.current = { yaw: 0, pitch: 0 };
      setActive(false);
      changed();
      return;
    }
    let last: number | undefined;
    let elapsed = 0;
    setActive(true);
    const frame = (now: number) => {
      last ??= now;
      const dt = Math.min(Math.max(0, (now - last) / 1000), MAX_MOMENTUM_SECONDS - elapsed);
      last = now;
      elapsed += dt;
      const yaw = advanceAxis(momentum.current.yaw, dt, YAW_DECAY);
      const pitch = advanceAxis(momentum.current.pitch, dt, PITCH_DECAY);
      const targetPitch = orientation.current.pitch + pitch.delta;
      const nextPitch = clamp(targetPitch, PITCH_LIMIT);
      orientation.current = {
        yaw: boundedYaw(orientation.current.yaw + yaw.delta),
        pitch: nextPitch,
      };
      momentum.current = {
        yaw: yaw.speed,
        pitch: targetPitch !== nextPitch ? 0 : pitch.speed,
      };
      if (elapsed < MAX_MOMENTUM_SECONDS && (momentum.current.yaw !== 0 || momentum.current.pitch !== 0)) {
        animation.current = requestAnimationFrame(frame);
      } else {
        animation.current = null;
        momentum.current = { yaw: 0, pitch: 0 };
        setActive(false);
        changed();
      }
    };
    animation.current = requestAnimationFrame(frame);
  }, [cancelAnimation, changed]);

  const spin = useCallback((boost = 0) => {
    const direction = lastDirection.current;
    if (reduced) {
      cancelAnimation();
      orientation.current = { ...orientation.current, yaw: boundedYaw(orientation.current.yaw + direction * Math.PI / 2) };
      setActive(false);
      changed();
    } else {
      // A tap adds energy in the previous deliberate direction. Repeated
      // taps can replenish momentum, but never exceed the same flick cap.
      const sameDirection = Math.max(0, boost * direction);
      startMomentum({ yaw: direction * Math.min(MAX_YAW_SPEED, TAP_SPEED + .6 * sameDirection), pitch: 0 });
    }
  }, [startMomentum, cancelAnimation, changed, reduced]);

  const onPointerDown = useCallback((event: PointerEvent<HTMLElement>) => {
    if (event.isPrimary === false || event.button !== 0 || gesture.current) return;
    const tapBoost = momentum.current.yaw;
    cancelAnimation();
    onInteract();
    const surface = event.currentTarget;
    gesture.current = {
      pointerId: event.pointerId,
      surface,
      touch: event.pointerType === "touch",
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      lastTime: event.timeStamp,
      moved: false,
      velocity: { yaw: 0, pitch: 0 },
      tapBoost,
    };
    try { surface.setPointerCapture?.(event.pointerId); } catch { /* pointer no longer active */ }
    if (event.pointerType !== "touch") {
      surface.focus({ preventScroll: true });
      event.preventDefault();
    }
    setActive(true);
    changed();
  }, [cancelAnimation, changed, onInteract]);

  const onPointerMove = useCallback((event: PointerEvent<HTMLElement>) => {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (!current.moved) {
      const dx = event.clientX - current.startX;
      const dy = event.clientY - current.startY;
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      // Touch interaction follows the horizontal direction; vertical gestures
      // are handed back to the browser's native page scroll (touch-action: pan-y).
      if (current.touch && Math.abs(dy) > Math.abs(dx)) {
        stop();
        return;
      }
      current.moved = true;
      setDragging(true);
    }
    const dx = event.clientX - current.lastX;
    const dy = current.touch ? 0 : event.clientY - current.lastY;
    if (!dx && !dy) return;
    const previous = orientation.current;
    orientation.current = dragOrientation(previous, dx, dy);
    const dt = Math.max(12, event.timeStamp - current.lastTime);
    if (Math.abs(dx) >= 2) lastDirection.current = dx > 0 ? 1 : -1;
    current.velocity = {
      yaw: measureVelocity(current.velocity.yaw, dx * YAW_PER_PIXEL * 1000 / dt, dt),
      pitch: measureVelocity(current.velocity.pitch, (orientation.current.pitch - previous.pitch) * 1000 / dt, dt),
    };
    current.lastX = event.clientX;
    current.lastY = event.clientY;
    current.lastTime = event.timeStamp;
    changed();
  }, [changed, stop]);

  const onPointerUp = useCallback((event: PointerEvent<HTMLElement>) => {
    if (gesture.current?.pointerId !== event.pointerId) return;
    onPointerMove(event);
    const current = gesture.current;
    if (!current) return;
    clearGesture();
    setDragging(false);
    if (!current.moved) {
      spin(event.timeStamp - current.lastTime < 180 ? current.tapBoost : 0);
      return;
    }
    const releaseAge = Math.max(0, event.timeStamp - current.lastTime);
    if (!reduced && releaseAge < 140) {
      const ageFade = Math.exp(-releaseAge / 80);
      startMomentum({
        yaw: current.velocity.yaw * ageFade,
        pitch: current.velocity.pitch * ageFade,
      });
      return;
    }
    setActive(false);
    changed();
  }, [startMomentum, changed, clearGesture, onPointerMove, reduced, spin]);

  const onPointerCancel = useCallback((event: PointerEvent<HTMLElement>) => {
    if (gesture.current?.pointerId === event.pointerId) stop();
  }, [stop]);

  const onClick = useCallback((event: MouseEvent<HTMLElement>) => {
    // Screen readers can invoke role=button via a virtual click without a
    // preceding pointer or keyboard event. Physical clicks are handled at
    // pointerup already, so do not spin a second time.
    if (event.detail !== 0) return;
    const boost = momentum.current.yaw;
    stop();
    onInteract();
    spin(boost);
  }, [onInteract, spin, stop]);

  /** A discrete, single-pointer alternative to dragging either axis. */
  const step = useCallback((direction: "left" | "right" | "up" | "down") => {
    const yaw = direction === "left" ? -ARROW_STEP : direction === "right" ? ARROW_STEP : 0;
    const pitch = direction === "up" ? -ARROW_STEP : direction === "down" ? ARROW_STEP : 0;
    stop();
    onInteract();
    if (yaw !== 0) lastDirection.current = yaw > 0 ? 1 : -1;
    orientation.current = {
      yaw: boundedYaw(orientation.current.yaw + yaw),
      pitch: clamp(orientation.current.pitch + pitch, PITCH_LIMIT),
    };
    changed();
  }, [changed, onInteract, stop]);

  const onKeyDown = useCallback((event: KeyboardEvent<HTMLElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      if (event.repeat) return;
      const boost = momentum.current.yaw;
      stop();
      onInteract();
      spin(boost);
      return;
    }
    let direction: "left" | "right" | "up" | "down";
    switch (event.key) {
      case "ArrowLeft": direction = "left"; break;
      case "ArrowRight": direction = "right"; break;
      case "ArrowUp": direction = "up"; break;
      case "ArrowDown": direction = "down"; break;
      default: return;
    }
    event.preventDefault();
    step(direction);
  }, [onInteract, spin, stop, step]);

  useEffect(() => {
    if (reduced && animation.current !== null) stop();
  }, [reduced, stop]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && (gesture.current || animation.current !== null)) stop();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      cancelAnimation();
      clearGesture();
    };
  }, [cancelAnimation, clearGesture, stop]);

  return {
    orientation, active, revision, dragging, reset, stop, step,
    handlers: {
      onPointerDown, onPointerMove, onPointerUp, onPointerCancel,
      onLostPointerCapture: onPointerCancel, onKeyDown, onClick,
    },
  };
}
