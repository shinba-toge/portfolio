"use client";

import { useEffect } from "react";
import { observeDepthMotion } from "./depth-motion";

/** Non-rendering client island for the page's decorative background layers. */
export function DepthMotionController() {
  useEffect(() => observeDepthMotion(document), []);
  return null;
}
