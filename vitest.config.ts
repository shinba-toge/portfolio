import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "jsdom",
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    setupFiles: ["tests/unit/setup.ts"],
    coverage: {
      provider: "v8",
      include: [
        "src/components/assistant/answer-source.ts",
        "src/components/assistant/answer.tsx",
        "src/components/assistant/assistant.tsx",
        "src/components/assistant/design-dialog.tsx",
        "src/components/assistant/mascot-figure.tsx",
        "src/components/assistant/mascot-rig.ts",
        "src/components/assistant/use-conversation.ts",
        "src/components/crown/orbit.ts",
        "src/components/crown/portfolio-hero.tsx",
        "src/components/crown/hero-motion.ts",
        "src/components/comic/comic-scene.tsx",
        "src/components/comic/scroll-motion.ts",
        "src/components/depth/depth-motion.ts",
        "src/components/depth/depth-motion-controller.tsx",
        "src/components/editorial/section-nav.tsx",
        "src/components/has-gpu.ts",
      ],
      reporter: ["text", "html", "json-summary"],
      thresholds: {
        statements: 80,
        branches: 80,
        functions: 80,
        lines: 80,
      },
    },
  },
});
