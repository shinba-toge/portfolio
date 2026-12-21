import Image from "next/image";
import { ComicScene } from "@/components/comic/comic-scene";
import { ContactMail } from "@/components/contact/contact-mail";
import { ShortVideo } from "@/components/shorts/short-video";
import { contactEmail, demoUrls } from "@/data/public-links";
import {
  DepthBackground,
  depthSectionClass,
} from "@/components/depth/depth-background";
import {
  primaryStack,
  projects,
  shortVideos,
  techStack,
  technologyIcons,
  type PreviewKind,
  type Technology,
} from "@/data/portfolio";

const workMeta: Record<PreviewKind, { id: string; type: string }> = {
  schedule: { id: "scheduler", type: "Scheduling / Operations" },
  flow: { id: "workflow", type: "AI / Workflow" },
  "op-table": { id: "desk", type: "Inventory / Operations" },
};

function EditorialBrand() {
  return (
    <a className="logo" href="#top" aria-label="SHIMBA TOGE ホーム">
      <span className="graphic-shadow" aria-hidden="true">
        ST
      </span>
      <strong lang="en">SHIMBA TOGE</strong>
    </a>
  );
}

export function EditorialHeader() {
  return (
    <header className="site-header">
      <EditorialBrand />
      <nav aria-label="ナビゲーション">
        <a className="nav-link" href="#engineering" lang="en">
          Engineering
        </a>
        <a className="nav-link" href="#works" lang="en">
          Works
        </a>
        {shortVideos.length > 0 && (
          <a className="nav-link nav-shorts" href="#shorts" lang="en">
            Shorts
          </a>
        )}
        <a className="nav-link" href="#about" lang="en">
          About
        </a>
        <a className="nav-link" href="#contact" lang="en">
          Contact
        </a>
        <a className="nav-contact" href="#github" lang="en">
          GitHub <span aria-hidden="true">↘</span>
        </a>
      </nav>
    </header>
  );
}

function Chapter({ children }: { children: string }) {
  return (
    <div className="chapter">
      <span className="chapter-index" lang="en">
        {children}
      </span>
      <span className="chapter-line" aria-hidden="true" />
    </div>
  );
}

export function EngineeringStory() {
  return (
    <section
      className={`editorial-section concept ${depthSectionClass}`}
      id="engineering"
      aria-labelledby="engineering-title"
    >
      <DepthBackground variant="engineering" />
      <Chapter>01 / Engineering</Chapter>
      <div className="concept-grid">
        <div className="story-copy">
          <h2 id="engineering-title">
            画面で、
            <br />
            認識を揃える。
          </h2>
          <p className="story-description">
            「こんな機能がほしい」を、まず画面に。
            <br />
            試作で要件を具体化し、業務に合う設計へ。
          </p>
        </div>
        <ComicScene scene="engineering" />
      </div>
    </section>
  );
}

export function QualityStory() {
  return (
    <section
      className={`quality-section ${depthSectionClass}`}
      id="quality"
      aria-labelledby="quality-title"
    >
      <DepthBackground variant="quality" />
      <div className="quality-inner">
        <Chapter>02 / AI-driven quality</Chapter>
        <div className="quality-grid">
          <div className="story-copy">
            <h2 id="quality-title">
              同じミスを、
              <br />
              次のルールに。
            </h2>
            <p className="story-description">
              繰り返す実装ミスは、コミット前の自動検証へ。変更を可視化し、重要な機能はコードまで確認する。生まれた時間を、設計と対話に使います。
            </p>
          </div>
          <ComicScene scene="quality" />
        </div>
      </div>
    </section>
  );
}

export function WorkGrid() {
  return (
    <section
      id="works"
      className={`editorial-section works ${depthSectionClass}`}
      aria-labelledby="works-title"
    >
      <DepthBackground variant="works" />
      <Chapter>03 / Works</Chapter>
      <div className="section-heading">
        <h2 id="works-title" lang="en">
          Next up.
        </h2>
        <p>これまでの開発で培ったアイデアを、オリジナルのデモへ。</p>
      </div>
      <div className="work-grid">
        {projects.map((project, index) => {
          const { id, type } = workMeta[project.kind];
          return (
            <article
              className="work-card"
              id={id}
              aria-labelledby={`${id}-title`}
              key={id}
            >
              <a
                className="work-visual graphic-shadow"
                href={demoUrls[project.kind]}
                aria-label={`デモを開く: ${project.name}`}
              >
                <span className="work-number" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="mock-app" aria-hidden="true">
                  <Image
                    src={`/works/${id}.webp`}
                    width={1200}
                    height={788}
                    alt=""
                    unoptimized
                  />
                </div>
                <span className="work-flag graphic-shadow">
                  <span>デモを開く</span> <b aria-hidden="true">↗</b>
                </span>
              </a>
              <div className="work-detail">
                <p className="work-category" lang="en">
                  {type}
                </p>
                <h3 id={`${id}-title`} lang="en">
                  {project.name}
                </h3>
                <p className="work-description">{project.description}</p>
                <details className="work-notes">
                  <summary>設計のポイント</summary>
                  <div>
                    <strong>{project.noteTitle}</strong>
                    <p>{project.note}</p>
                  </div>
                </details>
              </div>
            </article>
          );
        })}
      </div>
      {shortVideos.length > 0 && (
        <section id="shorts" className="shorts" aria-labelledby="shorts-title">
          <div className="shorts-heading">
            <h3 id="shorts-title" lang="en">
              Shorts
            </h3>
            <p>AI を用いた動画生成で、PR 動画などにも対応しています。</p>
          </div>
          <ul className="shorts-list">
            {shortVideos.map((video) => (
              <li key={video.id}>
                <ShortVideo video={video} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}

function TechLabel({ technology }: { readonly technology: Technology }) {
  const icon = technologyIcons[technology];

  return (
    <li className="tech-label" lang="en">
      {icon && (
        <Image
          src={`/tech/${icon}.svg`}
          width={24}
          height={24}
          alt=""
          unoptimized
          className="tech-icon"
        />
      )}
      <span>{technology}</span>
    </li>
  );
}

function StackDisclosure() {
  return (
    <details className="stack-disclosure">
      <summary lang="en">Tech stack.</summary>
      <div className="editorial-stack" lang="en">
        {techStack.map(({ category, technologies }) => (
          <dl key={category}>
            <dt>{category}</dt>
            <dd>
              <ul role="list" className="tech-list">
                {technologies.map((technology) => (
                  <TechLabel key={technology} technology={technology} />
                ))}
              </ul>
            </dd>
          </dl>
        ))}
      </div>
    </details>
  );
}

export function AboutStory() {
  return (
    <section
      id="about"
      className={`editorial-section about ${depthSectionClass}`}
      aria-labelledby="about-title"
    >
      <DepthBackground variant="about" />
      <Chapter>04 / About</Chapter>
      <div className="about-grid">
        <div className="story-copy">
          <h2 id="about-title">
            面倒を、
            <br />
            仕組みに。
          </h2>
          <p className="story-description">
            Web・モバイルの要件定義から本番運用まで。
            <br />
            使う人の話に耳を傾け、依頼の先にある「もっと使いやすく」を考えることが好きです。
          </p>
          <ul
            className="stack-highlight tech-list"
            role="list"
            aria-label="主要技術"
          >
            {primaryStack.map((technology) => (
              <TechLabel key={technology} technology={technology} />
            ))}
          </ul>
        </div>
        <div className="about-art">
          <ComicScene scene="about" />
        </div>
      </div>
      <StackDisclosure />
    </section>
  );
}

export function EditorialContact() {
  return (
    <section
      id="contact"
      className={`editorial-section inquiry ${depthSectionClass}`}
      aria-labelledby="contact-title"
    >
      <DepthBackground variant="inquiry" />
      <Chapter>05 / Contact</Chapter>
      <div className="inquiry-grid">
        <div className="story-copy">
          <h2 id="contact-title">
            まずは、
            <br />
            話すところから。
          </h2>
          <p className="story-description">
            Web・モバイル開発、業務改善、AI活用のご相談をお聞かせください。
          </p>
        </div>
        <ContactMail address={contactEmail} />
      </div>
    </section>
  );
}

export function EditorialGithub() {
  return (
    <section
      id="github"
      className={`contact ${depthSectionClass}`}
      aria-labelledby="github-title"
    >
      <DepthBackground variant="contact" />
      <div>
        <span lang="en">GitHub</span>
        <h2 id="github-title" lang="en">
          More to <br />
          build.
        </h2>
        <p className="story-description">まだまだ、つくりたいものがある。</p>
      </div>
      <a
        href="https://github.com/shinba-toge"
        className="skew-cta graphic-shadow"
        aria-label="GitHubを見る"
      >
        <span>
          <span lang="en">GitHub</span>を見る
        </span>{" "}
        <b aria-hidden="true">↗</b>
      </a>
    </section>
  );
}

export function EditorialFooter() {
  return (
    <footer className="site-footer">
      <EditorialBrand />
      <span lang="en">SHIMBA TOGE / Portfolio</span>
      <a href="#top" lang="en">
        Back to top <span aria-hidden="true">↑</span>
      </a>
    </footer>
  );
}
