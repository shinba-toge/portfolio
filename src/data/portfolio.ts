export type PreviewKind = "schedule" | "flow" | "op-table";

export interface PortfolioProject {
  readonly name: string;
  readonly description: string;
  readonly noteTitle: string;
  readonly note: string;
  readonly kind: PreviewKind;
}

// These are independent demo projects built locally, not existing client works.
export const projects = [
  {
    name: "Resource Scheduler",
    description: "予定が変わっても、計画は止めない。",
    noteTitle: "制約と操作性",
    note: "欠員や緊急タスクで崩れた週の組み直し案を見比べ、試して、取り消せる。制約違反の表示とドラッグ操作を軸に設計。",
    kind: "schedule",
  },
  {
    name: "AI Workflow Studio",
    description: "日報や問い合わせを、根拠つきのレポートに。",
    noteTitle: "生成結果の品質管理",
    note: "生成、確認、承認を分け、レポートの根拠を原文までたどれる。記載が足りない日報は、差し戻して追記を待つ。",
    kind: "flow",
  },
  {
    name: "Operations Desk",
    description: "棚から、支払いまで。在庫・発注・支払いをひとつに。",
    noteTitle: "在庫とお金の照合",
    note: "棚の残数、発注、請求をひとつの流れでつなぎ、未着と請求額のずれを確認できる。",
    kind: "op-table",
  },
] as const satisfies readonly PortfolioProject[];

export interface ShortVideo {
  /** `public/shorts/<id>.mp4` and `public/shorts/<id>.jpg`, made by `scripts/prepare-short.mjs`. */
  readonly id: string;
  readonly title: string;
  readonly description: string;
}

export const shortVideos: readonly ShortVideo[] = [
  {
    id: "kaigo-sottonetto",
    title: "介護そっとねっと 介護をより身近に",
    description: "携わったネイティブアプリ「介護そっとねっと」を紹介する PR 動画です。",
  },
  {
    id: "kids-ai-rules",
    title: "おうちの AI ルール",
    description: "子どもに AI を使わせる前に、家庭で決めておきたい約束を伝える動画です。",
  },
  {
    id: "japan-first-month",
    title: "Your First 30 Days in Japan",
    description: "来日したばかりの人に、14 日以内の住所の届け出を伝える動画です。",
  },
  {
    id: "molkky-together",
    title: "モルック、みんなでやるから楽しい",
    description: "モルックは、仲間と遊ぶほど楽しいことを伝える動画です。",
  },
];

export const techStack = [
  {
    category: "Web / UI",
    technologies: [
      "Next.js",
      "TypeScript",
      "React",
      "Tailwind CSS",
      "TanStack Query",
      "shadcn/ui",
    ],
  },
  {
    category: "Mobile",
    technologies: ["React Native", "Expo"],
  },
  {
    category: "Backend / Data",
    technologies: [
      "Node.js",
      "Supabase",
      "PostgreSQL",
      "Prisma",
      "Drizzle ORM",
      "Firebase",
    ],
  },
  {
    category: "AI & Workflow",
    technologies: ["Claude Code", "Codex", "Gemini", "AI SDK", "n8n", "pstack"],
  },
  {
    category: "Quality / CI",
    technologies: [
      "GitHub",
      "GitHub Actions",
      "Playwright",
      "Vitest",
      "ESLint",
    ],
  },
  {
    category: "Cloud / Ops",
    technologies: ["AWS", "Vercel", "Docker", "Sentry", "Linux"],
  },
] as const;

export type Technology = (typeof techStack)[number]["technologies"][number];

export const primaryStack = [
  "Next.js",
  "TypeScript",
  "React",
  "Supabase",
] as const satisfies readonly Technology[];

// Locally hosted brand assets (see docs/tech-icons.md). pstack has no verified public mark.
export const technologyIcons = {
  "Next.js": "nextjs",
  TypeScript: "typescript",
  React: "react",
  "Tailwind CSS": "tailwindcss",
  "TanStack Query": "tanstack",
  "shadcn/ui": "shadcnui",
  "React Native": "reactnative",
  Expo: "expo",
  "Node.js": "nodejs",
  Supabase: "supabase",
  PostgreSQL: "postgresql",
  Prisma: "prisma",
  "Drizzle ORM": "drizzle",
  Firebase: "firebase",
  "Claude Code": "claudecode",
  Codex: "codex",
  Gemini: "gemini",
  "AI SDK": "aisdk",
  n8n: "n8n",
  pstack: null,
  GitHub: "github",
  "GitHub Actions": "githubactions",
  Playwright: "playwright",
  Vitest: "vitest",
  ESLint: "eslint",
  AWS: "aws",
  Vercel: "vercel",
  Docker: "docker",
  Sentry: "sentry",
  Linux: "linux",
} as const satisfies Record<Technology, string | null>;
