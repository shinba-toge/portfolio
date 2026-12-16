# SHIMBA TOGE — Portfolio

白とコバルトブルーを基調にした、個人ポートフォリオサイトです。Web・モバイル開発の進め方と、架空データで動く 3 つのデモを紹介しています。

**公開サイト**: https://portfolio.togeworks.workers.dev

| デモ | 内容 |
|---|---|
| [Resource Scheduler](https://resource-scheduler.togeworks.workers.dev) | 欠員や緊急タスクで崩れた週間計画を組み直す |
| [AI Workflow Studio](https://ai-workflow-studio.togeworks.workers.dev) | 日報や問い合わせを、根拠つきのレポートにまとめる |
| [Operations Desk](https://operations-desk.togeworks.workers.dev) | 在庫、発注、支払いをひとつの流れで確認する |

## 技術

- Next.js（App Router）/ React / TypeScript
- Three.js による、ドラッグとキーボードで回せる 3D のクリスタル。WebGL が使えない環境では静止画に切り替え
- スクロールに連動する図版と背景。動きを減らす設定に対応
- Vitest / Testing Library / Playwright

## ローカル起動

Node.js 22.13 以降（22 系）、または 24 以降。

```bash
npm ci
npm run dev -- --hostname 127.0.0.1
```

## 検証

```bash
npm run check                    # lint、型、単体テスト、ビルド
npx playwright install chromium  # 初回のみ
npm run test:e2e
```

`npm run build:static` で、静的ファイルを `out/` に書き出します。通常のビルド結果を上書きするので、E2E の前には `npm run build` をやり直してください。

## 素材

図版（`public/art/comic/`）は、このサイトのために AI で生成し、配信用に加工した画像です。

技術ロゴの出典とライセンスは [docs/tech-icons.md](docs/tech-icons.md) にあります。各ロゴの商標は、それぞれの権利者に帰属します。
