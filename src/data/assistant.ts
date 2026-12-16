import { contactEmail, demoUrls } from "./public-links";

export type DesignId = "chatbot" | "rag";
export type TopicId = DesignId | "demos" | "services" | "inside" | "contact";

export interface AnswerStep {
  readonly title: string;
  readonly text: string;
}

export interface AnswerLink {
  readonly label: string;
  readonly href: string;
  readonly note?: string;
}

export type AnswerPart =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "steps"; readonly steps: readonly AnswerStep[] }
  | { readonly kind: "links"; readonly links: readonly AnswerLink[] }
  | { readonly kind: "design"; readonly id: DesignId };

export interface Topic {
  readonly question: string;
  readonly answer: readonly AnswerPart[];
  readonly next: readonly TopicId[];
}

export const topics: Readonly<Record<TopicId, Topic>> = {
  chatbot: {
    question: "チャットボットはどう作る？",
    answer: [
      {
        kind: "text",
        text: "画面と AI の間にサーバーを置く設計にします。AI の鍵を守り、使われすぎも防げます。",
      },
      {
        kind: "steps",
        steps: [
          { title: "画面", text: "質問を送り、答えを少しずつ表示する" },
          { title: "サーバー", text: "入力の確認、回数の上限、鍵の管理" },
          { title: "AI", text: "役割と、答えてよい範囲を指示する" },
          { title: "記録と評価", text: "決まった質問で、答えの質を点検する" },
        ],
      },
      { kind: "design", id: "chatbot" },
    ],
    next: ["rag", "inside", "contact"],
  },
  rag: {
    question: "RAG はどう設計する？",
    answer: [
      {
        kind: "text",
        text: "RAG は、社内の資料を探してから AI が答える仕組みです。答えの質は、AI より先に「探し方」で決まります。",
      },
      {
        kind: "steps",
        steps: [
          { title: "資料の準備", text: "見出しごとに分け、探せる形で保存する" },
          { title: "検索", text: "言葉の一致と、意味の近さの両方で探す" },
          { title: "回答", text: "出典をつける。なければ「分からない」と答える" },
          { title: "評価", text: "検索と回答を、別々に採点する" },
        ],
      },
      { kind: "design", id: "rag" },
    ],
    next: ["chatbot", "demos", "contact"],
  },
  inside: {
    question: "このチャットの仕組みは？",
    answer: [
      {
        kind: "text",
        text: "用意した回答を返しています。AI にはつないでいないので、費用はかからず、送った内容がどこかへ渡ることもありません。\n\n画面と「答えを返す部分」は分けて作りました。AI につながるサーバーの URL を設定すれば、入力欄が現れ、この画面のまま AI の答えを表示できます。",
      },
      {
        kind: "links",
        links: [
          {
            label: "コードを見る",
            href: "https://github.com/shinba-toge/portfolio/tree/main/src/components/assistant",
          },
        ],
      },
    ],
    next: ["chatbot", "rag", "contact"],
  },
  demos: {
    question: "デモを見たい",
    answer: [
      { kind: "text", text: "登録なしで触れるデモが 3 つあります。" },
      {
        kind: "links",
        links: [
          {
            label: "Resource Scheduler",
            href: demoUrls.schedule,
            note: "欠員や割り込みで崩れた週の予定を組み直す",
          },
          {
            label: "AI Workflow Studio",
            href: demoUrls.flow,
            note: "日報を、根拠つきのレポートにする",
          },
          {
            label: "Operations Desk",
            href: demoUrls["op-table"],
            note: "在庫、発注、支払いをつなぐ",
          },
        ],
      },
    ],
    next: ["services", "chatbot", "rag"],
  },
  services: {
    question: "どんな仕事を頼める？",
    answer: [
      {
        kind: "text",
        text: "Web・モバイルの業務アプリを、要件の整理から設計、実装、公開まで引き受けています。",
      },
      {
        kind: "steps",
        steps: [
          { title: "業務の画面化", text: "表計算や紙で回している業務をまとめる" },
          { title: "要件の具体化", text: "触れる試作を見ながら、作るものを決める" },
          { title: "AI の活用", text: "日報や問い合わせの整理、社内資料の検索" },
          { title: "使いやすさの改善", text: "いまの業務アプリを直す" },
        ],
      },
    ],
    next: ["demos", "chatbot", "contact"],
  },
  contact: {
    question: "仕事を相談したい",
    answer: [
      {
        kind: "text",
        text: "メールでご連絡ください。作りたいものが言葉になっていない段階でも大丈夫です。",
      },
      {
        kind: "links",
        links: [{ label: "メールを送る", href: `mailto:${contactEmail}`, note: contactEmail }],
      },
    ],
    next: ["services", "demos", "chatbot"],
  },
};

export const openingTopics: readonly TopicId[] = [
  "chatbot",
  "rag",
  "demos",
  "services",
  "inside",
  "contact",
];

export interface DesignStep {
  readonly title: string;
  readonly role: string;
  readonly reason: string;
  readonly tools?: readonly string[];
}

export interface Design {
  readonly title: string;
  readonly lead: string;
  readonly lanes: readonly { readonly label: string; readonly steps: readonly DesignStep[] }[];
  readonly decisions: readonly string[];
}

export const designs: Readonly<Record<DesignId, Design>> = {
  chatbot: {
    title: "チャットボットの設計",
    lead: "小さく始めて、あとから資料の検索や社内システムとの連携を足せる形にします。",
    lanes: [
      {
        label: "質問を受ける",
        steps: [
          {
            title: "画面",
            role: "答えを少しずつ表示し、途中で止められるようにする",
            reason: "全部できるまで待たせず、読み始められるように",
            tools: ["Next.js", "React", "AI SDK"],
          },
          {
            title: "サーバー",
            role: "AI の鍵を預かり、入力の確認と回数の上限をかける",
            reason: "鍵を画面側に置くと、誰でも使えてしまうから",
            tools: ["Next.js", "TypeScript"],
          },
        ],
      },
      {
        label: "答えを作る",
        steps: [
          {
            title: "会話の組み立て",
            role: "役割、答えてよい範囲、これまでの会話をまとめて渡す",
            reason: "範囲を決めないと、関係のない質問にも答えるから",
          },
          {
            title: "AI",
            role: "用途に合うモデルを選び、あとで差し替えられるようにする",
            reason: "料金と性能は、変わり続けるから",
            tools: ["Claude", "Gemini"],
          },
          {
            title: "人への引き継ぎ",
            role: "答えられない質問は、担当者やメールへつなぐ",
            reason: "無理に答えさせると、誤った案内になるから",
          },
        ],
      },
      {
        label: "よくし続ける",
        steps: [
          {
            title: "記録と評価",
            role: "会話と費用を記録し、決まった質問で答えを点検する",
            reason: "指示を直したとき、前より悪くなっていないか分かるように",
            tools: ["Supabase", "Sentry"],
          },
        ],
      },
    ],
    decisions: [
      "誰の、どんな質問に答えるか",
      "答えてはいけないことは何か",
      "1 か月の費用の上限",
      "会話を保存するか、いつ消すか",
    ],
  },
  rag: {
    title: "RAG の設計",
    lead: "資料を準備する流れと、質問に答える流れを分けて作ります。",
    lanes: [
      {
        label: "資料を準備する",
        steps: [
          {
            title: "取り込み",
            role: "PDF や社内の文書から文章を取り出し、更新と削除も反映する",
            reason: "古い資料が残ると、古い答えを返すから",
          },
          {
            title: "分割",
            role: "見出しのまとまりで分け、資料名とページを付ける",
            reason: "文の途中で切ると意味が崩れ、出典も示せないから",
          },
          {
            title: "保存",
            role: "意味の近さで探せる数値にして、原文と一緒に保存する",
            reason: "資料と閲覧の権限を、同じ場所で管理できるように",
            tools: ["Supabase", "PostgreSQL（pgvector）"],
          },
        ],
      },
      {
        label: "質問に答える",
        steps: [
          {
            title: "検索",
            role: "その人が見てよい資料だけを、言葉の一致と意味の近さで探す",
            reason: "型番は言葉の一致、言い回しの違いは意味の近さが得意だから",
          },
          {
            title: "絞り込み",
            role: "質問との関係が深い順に並べ直し、上位だけを AI に渡す",
            reason: "関係のない資料が混ざると、答えがぶれるから",
          },
          {
            title: "回答",
            role: "渡した資料だけを根拠に答え、出典をつける",
            reason: "見つからないときに「分からない」と言えるように",
            tools: ["Claude", "AI SDK"],
          },
        ],
      },
      {
        label: "よくし続ける",
        steps: [
          {
            title: "評価",
            role: "質問と正解の組を用意し、検索と回答を別々に採点する",
            reason: "間違いの原因が、探し方か答え方かを切り分けるため",
          },
        ],
      },
    ],
    decisions: [
      "対象にする資料と、更新のしかた",
      "誰が、どの資料を見てよいか",
      "間違えたときの影響と、人が確認する場面",
      "どこまで正しく答えられたら公開するか",
    ],
  },
};
