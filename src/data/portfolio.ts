export type PreviewKind = "schedule" | "flow" | "op-table";

export interface PortfolioProject {
  readonly name: string;
  readonly description: string;
  readonly noteTitle: string;
  readonly note: string;
  readonly action: string;
  readonly title: string;
  readonly left: string;
  readonly right: string;
  readonly nav: readonly string[];
  readonly kind: PreviewKind;
}

// These are independent demo projects built locally, not existing client works.
export const projects = [
  {
    name: "Resource Scheduler",
    description: "予定が変わっても、計画は止めない。",
    noteTitle: "制約と操作性",
    note: "欠員や緊急タスクで崩れた週の組み直し案を見比べ、試して、取り消せる。制約違反の表示とドラッグ操作を軸に設計。",
    action: "+ Assign",
    title: "Week schedule",
    left: "Week 01 – 07",
    right: "Team view",
    nav: ["Overview", "Schedule", "Resources"],
    kind: "schedule",
  },
  {
    name: "AI Workflow Studio",
    description: "日報や問い合わせを、根拠つきのレポートに。",
    noteTitle: "生成結果の品質管理",
    note: "生成、確認、承認を分け、レポートの根拠を原文までたどれる。記載が足りない日報は、差し戻して追記を待つ。",
    action: "Run",
    title: "Review workflow",
    left: "Draft workflow",
    right: "4 stages",
    nav: ["Overview", "Workflows", "Runs"],
    kind: "flow",
  },
  {
    name: "Operations Desk",
    description: "棚から、支払いまで。在庫・発注・支払いをひとつに。",
    noteTitle: "在庫とお金の照合",
    note: "棚の残数、発注、請求をひとつの流れでつなぎ、未着と請求額のずれを確認できる。",
    action: "+ New",
    title: "Requests",
    left: "All requests",
    right: "4 records",
    nav: ["Overview", "Requests", "Members"],
    kind: "op-table",
  },
] as const satisfies readonly PortfolioProject[];

export interface EngineeringStep {
  readonly label: string;
  readonly subtitle: string;
  readonly title: string;
  readonly description: string;
}

export const engineeringSteps = [
  {
    label: "Design",
    subtitle: "要件・設計",
    title: "実装前の認識を合わせる。",
    description:
      "画面イメージやPoCで要件を確認し、詳細設計と変更範囲を明確にする。",
  },
  {
    label: "Build",
    subtitle: "AI実装",
    title: "設計とルールに沿って実装。",
    description: "開発方針をAIにも明文化し、変更の内容を可視化する。",
  },
  {
    label: "Verify",
    subtitle: "自動検証",
    title: "自動検証で品質を守る。",
    description:
      "アンチパターンを事前に検出する仕組みとテストを開発フローに組み込む。",
  },
  {
    label: "Review",
    subtitle: "人による確認",
    title: "重要度に応じてレビュー。",
    description:
      "コア機能はコード単位、軽微な変更はPR単位で確認し、ブラウザでも検証する。",
  },
] as const satisfies readonly EngineeringStep[];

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
