"use client";

import { useRef, useState } from "react";
import { HeroBackground } from "@/components/hero/hero-background";
import { ProjectPreview } from "@/components/projects/project-preview";
import { projects } from "@/data/portfolio";
import { useHeroVisibility } from "@/hooks/use-hero-visibility";
import { useParallax } from "@/hooks/use-parallax";
import { useProjectTransition } from "@/hooks/use-project-transition";

const HERO_LAYERS = [
  { xVariable: "--far-x", yVariable: "--far-y", xDistance: 11, yDistance: 8 },
  { xVariable: "--near-x", yVariable: "--near-y", xDistance: -6, yDistance: -5 },
] as const;

const WORK_LAYERS = [
  { xVariable: "--work-x", yVariable: "--work-y", xDistance: 6, yDistance: 4 },
] as const;

function formatNumber(index: number) {
  return String(index + 1).padStart(2, "0");
}

export function ProjectShowcase() {
  const { activeIndex, phase, transitionId, select, move } =
    useProjectTransition(projects.length);
  const [paused, setPaused] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);

  const hero = useRef<HTMLDivElement>(null);
  const works = useRef<HTMLElement>(null);
  const worksTitle = useRef<HTMLHeadingElement>(null);
  const workVisual = useRef<HTMLDivElement>(null);
  useHeroVisibility(hero);
  const heroParallax = useParallax(hero, HERO_LAYERS, !paused);
  const workParallax = useParallax(workVisual, WORK_LAYERS);

  const project = projects[activeIndex];
  const wipeClass = phase === "idle" ? "wipe" : "wipe play";

  function viewProject(index: number) {
    select(index);
    // Focus the stable heading and reveal the section; CSS respects motion preferences.
    worksTitle.current?.focus({ preventScroll: true });
    works.current?.scrollIntoView({ block: "start", behavior: "auto" });
  }

  return (
    <>
      <div
        ref={hero}
        className="hero-area"
        data-motion-paused={paused}
        id="hero-area"
        onPointerMove={heroParallax.onPointerMove}
        onPointerLeave={heroParallax.onPointerLeave}
      >
        <HeroBackground />

        <div className="hero inset">
          <div className="hero-copy">
            <p className="eyebrow">Product engineer</p>
            <h1 className="headline" aria-label="BUILD WITH INTENT.">
              <span>Build</span>
              <span className="outline">with</span>
              <span className="accent">intent.</span>
            </h1>
            <p>仕組みを設計し、使える形にする。</p>
            <div className="hero-actions">
              <a className="cta" href="#works">
                作品を見る <b aria-hidden="true">↘</b>
              </a>
            </div>
          </div>

          <section className="deck" aria-label="作品を選んで見る">
            <span className="deck-label">制作予定のデモ</span>
            <span id="project-selection-hint" hidden>選択すると作品の詳細に移動します。</span>
            {projects.map((item, index) => (
              <button
                type="button"
                className="card"
                key={item.name}
                aria-describedby="project-selection-hint"
                aria-pressed={activeIndex === index}
                aria-controls="project-detail"
                onClick={() => viewProject(index)}
              >
                <span className="card-num" aria-hidden="true">
                  {formatNumber(index)}
                </span>
                <span className="card-name">{item.name}</span>
                <span className="card-arrow" aria-hidden="true">
                  {activeIndex === index ? "✓" : "↘"}
                </span>
              </button>
            ))}
          </section>
        </div>

        <button
          className="background-toggle"
          type="button"
          aria-label="背景モーションの一時停止"
          aria-pressed={paused}
          title={paused ? "背景モーションを再生" : "背景モーションを一時停止"}
          onClick={() => {
            heroParallax.reset();
            setPaused((value) => !value);
          }}
        >
          <span aria-hidden="true">{paused ? "▶" : "Ⅱ"}</span>
        </button>
      </div>

      <section className="section inset" id="works" aria-labelledby="works-title" ref={works}>
        <div className="section-heading">
          <h2 id="works-title" ref={worksTitle} tabIndex={-1}>Works<span>.</span></h2>
          <div className="works-right">
            <span className="status-badge">制作予定のオリジナルデモ</span>
            <div className="works-control" role="group" aria-label="作品を切り替える">
              <button type="button" aria-label="前の作品" onClick={() => move(-1)}>
                <span aria-hidden="true">←</span>
              </button>
              <span>
                {formatNumber(activeIndex)} / {String(projects.length).padStart(2, "0")}
              </span>
              <button type="button" aria-label="次の作品" onClick={() => move(1)}>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </div>

        <figure className="work-figure" id="project-detail">
          <figcaption className="work-lead" aria-live="polite" aria-atomic="true">
            <h3>{project.name}</h3>
            <p>{project.description}</p>
          </figcaption>
          <div
            className="work-visual"
            ref={workVisual}
            onPointerMove={workParallax.onPointerMove}
            onPointerLeave={workParallax.onPointerLeave}
          >
            <ProjectPreview project={project} />
            <div key={transitionId} className={wipeClass} aria-hidden="true" />
          </div>
        </figure>
        <div className="work-link-row">
          <div className="work-links">
            <button
              className="design-toggle"
              type="button"
              aria-expanded={notesOpen}
              aria-controls="notes"
              onClick={() => setNotesOpen((open) => !open)}
            >
              設計のポイント <span aria-hidden="true">{notesOpen ? "−" : "+"}</span>
            </button>
            <span className="project-availability">デモ・ソースは準備中</span>
          </div>
        </div>
        <div className="notes" id="notes" hidden={!notesOpen}>
          <h4>{project.noteTitle}</h4>
          <p>{project.note}</p>
        </div>
      </section>
    </>
  );
}
