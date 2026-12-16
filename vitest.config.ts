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
        "src/components/projects/project-showcase.tsx",
        "src/components/engineering-section.tsx",
        "src/hooks/use-project-transition.ts",
        "src/hooks/use-parallax.ts",
        "src/hooks/use-hero-visibility.ts",
        "src/lib/wrap-index.ts",
        "src/components/crown/orbit.ts",
        "src/components/crown/portfolio-hero.tsx",
        "src/components/crown/hero-motion.ts",
        "src/components/comic/comic-scene.tsx",
        "src/components/comic/scroll-motion.ts",
        "src/components/depth/depth-motion.ts",
        "src/components/depth/depth-motion-controller.tsx",
        "src/components/editorial/section-nav.tsx",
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
