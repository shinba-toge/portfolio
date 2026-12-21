<a href="https://portfolio.togeworks.workers.dev"><img src="docs/readme/hero.webp" alt="ポートフォリオの PC とスマートフォンの画面と、案内役の青いキャラ。見出しは「面倒を、仕組みに。」" width="100%"></a>

# SHIMBA TOGE Portfolio

Web・モバイルの業務アプリを、要件の整理から設計、実装、公開まで引き受けています。
このリポジトリは、その進め方と 3 つのデモを紹介するポートフォリオサイトのソースコードです。
サイトの右下にいるキャラに聞くと、AI チャットボットや RAG をどう設計するかも答えます（[設計の説明](#右下のチャットの設計)）。

**[サイトを見る](https://portfolio.togeworks.workers.dev)** ・ **[相談する（togeworks@gmail.com）](mailto:togeworks@gmail.com)**

## 触れるデモ

どれも登録なしで、すぐに操作できます。架空のデータで作った個人制作で、実際のお客さまの事例ではありません。

### 1. Resource Scheduler：崩れた週の予定を組み直す

<a href="https://resource-scheduler.togeworks.workers.dev"><img src="docs/readme/resource-scheduler.webp" alt="Resource Scheduler の画面。欠員と緊急タスクに対する 2 つの再計画案" width="100%"></a>

急な欠員や割り込みの仕事が入ったとき、スキルや稼働時間を守った組み直し案を 2 つ並べます。比べて、試して、1 回で元に戻せます。

[デモ](https://resource-scheduler.togeworks.workers.dev) ・ [設計の説明とコード](https://github.com/shinba-toge/resource-scheduler)

### 2. AI Workflow Studio：日報を、根拠つきのレポートにする

<a href="https://ai-workflow-studio.togeworks.workers.dev"><img src="docs/readme/ai-workflow-studio.webp" alt="AI Workflow Studio の画面。日報の原文と、根拠つきのレポート" width="100%"></a>

日報や問い合わせを項目ごとに整理し、どの文を根拠にしたかを原文までたどれます。記載が足りない日報は差し戻せます。

[デモ](https://ai-workflow-studio.togeworks.workers.dev) ・ [設計の説明とコード](https://github.com/shinba-toge/ai-workflow-studio)

### 3. Operations Desk：在庫、発注、支払いをつなぐ

<a href="https://operations-desk.togeworks.workers.dev"><img src="docs/readme/operations-desk.webp" alt="Operations Desk の画面。入荷待ちの商品と、請求額の差" width="100%"></a>

届ききっていない商品や、発注と合わない請求を見つけます。確認が済むまで、支払済みにはできません。

[デモ](https://operations-desk.togeworks.workers.dev) ・ [設計の説明とコード](https://github.com/shinba-toge/operations-desk)

## 相談できること

- 表計算や紙で回している業務を、画面にまとめたい
- 作りたいものはあるが、要件がまだ言葉になっていない
- 日報や問い合わせの整理に AI を使いたいが、誤りが心配
- いまの業務アプリを、使いやすく直したい

## 進め方

1. **画面で認識を揃える**：先に触れる試作を作り、それを見ながら要件を決めます。
2. **完成の条件を決める**：何ができたら完成かと、その確かめ方を、作る前に決めます。
3. **小さく作って確かめる**：自動テストと実際の画面操作の両方で確かめます。
4. **同じミスを仕組みで防ぐ**：見つかった不具合は、次から自動で見つかる検査に加えます。

開発には AI（Claude Code、Codex）を使っています。何を作るか、どの案を選ぶか、何を完成とするかは人が決めています。

## このサイトの設計

<img src="docs/readme/demo.gif" alt="3D のクリスタルをドラッグで回し、下へスクロールする様子" width="100%">

**3D を入れると、表示が遅くなる**

- 選んだこと: 文字と静止画を先に出し、3D は後から読み込む
- 理由: 3D を待たずに読み始められる。GPU が使えない PC で無理に動かすと画面が固まるので、静止画のまま見せる。読み込みに失敗したときも同じ

**3D の操作方法**

- 選んだこと: ドラッグ、キーボード、画面のボタンの 3 通り
- 理由: マウスが使えない人も同じものを見られる

**動きの量**

- 選んだこと: 見えていない間は描画を止め、「動きを減らす」設定では自動で動かさない
- 理由: 電池の消費と、動きが苦手な人の負担を減らす

**問い合わせの受け方**

- 選んだこと: フォームを置かず、メールにする
- 理由: 個人情報を預かるサーバーを持たずに済む

```mermaid
flowchart TD
    A["ページを開く"] --> B["文字と静止画を表示"]
    B --> C{"GPU が使えるか"}
    C -->|使える| D["3D を後から読み込んで切り替え"]
    C -->|使えない| E["静止画のまま表示"]
    D -->|途中で失敗| E
```

## 右下のチャットの設計

<img src="docs/readme/assistant.webp" alt="右下のキャラを押すと開くチャット。RAG の設計を、短い図で答えている" width="100%">

右下のキャラを押すと、チャットボットや RAG をどう設計するかを答えます。いまは AI につながず、用意した回答を返しています。

**あとから AI につなげられる形**

- 選んだこと: 画面と「答えを返す部分」を分ける
- 理由: AI のサーバーの URL を `NEXT_PUBLIC_ASSISTANT_API_URL` に設定すれば、画面を変えずに AI の答えを表示できる

**質問のしかた**

- 選んだこと: いまは質問をボタンで選ぶ形だけにし、AI につないだときに入力欄を出す
- 理由: 自由に入力できると、用意した回答では答えられない質問が来る

**キャラの描画**

- 選んだこと: 3D は動くときだけ描き、GPU が使えない環境では静止画にする
- 理由: 読むことの邪魔をせず、電池の消費も抑えられる

```mermaid
flowchart LR
    A["チャットの画面"] --> B{"答えを返す部分"}
    B -->|いま| C["用意した回答"]
    B -.->|URL を設定| D["サーバー<br>鍵の管理、入力の確認、回数の上限"]
    D -.-> E["AI"]
```

実線が、いま動いている部分です。点線の接続は、仮のサーバーを使ったテストで確かめています。

## 品質の確かめ方

| 検査 | 結果（2026年12月21日） |
| --- | ---: |
| 単体テスト | 116 件成功 |
| 実際のブラウザでの操作テスト | 74 件成功 |
| 型チェック、lint、ビルド | 成功 |

## 使った技術

Next.js 16 / React 19 / TypeScript / Three.js（React Three Fiber）/ Vitest / Playwright / Cloudflare Workers（静的配信。動画だけ、途中から読む要求に Worker で答える）

## 手元で動かす

Node.js 22.13 以降（22 系）、または 24 以降が必要です。

```sh
npm ci
npm run dev -- --hostname 127.0.0.1
```

<details>
<summary>検査と、公開用の書き出し</summary>

```sh
npm run check                    # lint、型、単体テスト、ビルド
npx playwright install chromium  # 初回だけ
npm run test:e2e                 # 通常のビルドと、仮のショート動画を入れたビルドを作ってから動かす
npm run build:static             # out/ に静的ファイルを書き出す
```

`build:static` は通常のビルド結果を上書きします。`npm run test:e2e` は、ビルドを作り直してから動きます。

</details>

<details>
<summary>ショート動画の足し方</summary>

```sh
node scripts/prepare-short.mjs <動画ファイル> <id>  # public/shorts/<id>.mp4 と <id>.jpg を作る
```

続けて、`src/data/portfolio.ts` の `shortVideos` に `{ id, title, description }` を 1 件足します。動画は 60 秒以内、1 ファイル 25 MB までです。1 本もないあいだは、セクションもメニューの項目も出ません。

</details>

## 素材

図版（`public/art/comic/`）は、このサイトのために AI で生成した画像です。右下のキャラは、コードで作った自作の 3D です。技術ロゴの出典とライセンスは [docs/tech-icons.md](docs/tech-icons.md) にあります。各ロゴの商標は、それぞれの権利者に帰属します。
