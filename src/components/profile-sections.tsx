import { Brand } from "@/components/brand";
import { techStack } from "@/data/portfolio";

export function AboutSection() {
  return (
    <section className="section inset" id="about" aria-labelledby="about-title">
      <div className="section-heading">
        <h2 id="about-title">
          About<span>.</span>
        </h2>
      </div>
      <div className="about-grid">
        <div className="identity">
          <p className="identity-name">
            SHIMBA
            <br />
            TOGE<span>.</span>
          </p>
        </div>
        <div className="about-copy">
          <h3>
            課題を、
            <br />
            使える仕組みに。
          </h3>
          <p>
            Web・モバイル開発を軸に、要件定義から実装、AI駆動開発の品質管理まで取り組んでいます。
          </p>
        </div>
      </div>
      <div className="toolbox" id="toolbox">
        <h3>Tech stack.</h3>
        <div className="stack">
          {techStack.map(({ category, technologies }) => (
            <dl key={category}>
              <dt>{category}</dt>
              <dd>
                {technologies.map((technology) => (
                  <span key={technology}>{technology}</span>
                ))}
              </dd>
            </dl>
          ))}
        </div>
      </div>
    </section>
  );
}

export function GitHubSection() {
  return (
    <section
      className="section github inset"
      id="github"
      aria-labelledby="github-title"
    >
      <div className="github-banner">
        <h2 id="github-title">GitHub.</h2>
        <a
          className="github-link"
          href="https://github.com/shinba-toge"
          target="_blank"
          rel="noopener noreferrer"
        >
          shinba-toge <b aria-hidden="true">↗</b>
        </a>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="footer">
      <Brand />
      <a href="#top" className="back-top">
        Back to top ↑
      </a>
    </footer>
  );
}
