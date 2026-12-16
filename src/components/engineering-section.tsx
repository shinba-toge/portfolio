"use client";

import { Fragment, useState } from "react";
import { engineeringSteps } from "@/data/portfolio";

function stepNumber(index: number): string {
  return String(index + 1).padStart(2, "0");
}

export function EngineeringSection() {
  const [selection, setSelection] = useState({ index: 0, revision: 0 });
  const selected = engineeringSteps[selection.index];
  const animationClass = selection.revision > 0 ? "step-in" : undefined;

  return (
    <section
      className="section engineering inset"
      id="engineering"
      aria-labelledby="engineering-title"
    >
      <div className="section-heading">
        <h2 id="engineering-title">
          Engineering<span>.</span>
        </h2>
      </div>
      <div className="engineering-intro">
        <h3>
          設計から、<span>品質まで。</span>
        </h3>
        <p>AI駆動開発のプロセス</p>
      </div>
      <div className="pipeline">
        <div className="steps" role="group" aria-label="開発工程を選ぶ">
          {engineeringSteps.map((step, index) => (
            <button
              type="button"
              className="step"
              key={step.label}
              aria-pressed={selection.index === index}
              aria-controls="step-detail"
              onClick={() =>
                setSelection((previous) =>
                  previous.index === index
                    ? previous
                    : { index, revision: previous.revision + 1 },
                )
              }
            >
              <span className="step-index">{stepNumber(index)}</span>
              <strong>{step.label}</strong>
              <small>{step.subtitle}</small>
              <span className="step-marker" aria-hidden="true">
                {selection.index === index ? "✓" : "→"}
              </span>
            </button>
          ))}
        </div>
        <div className="step-detail" id="step-detail" aria-live="polite">
          <Fragment key={selection.revision}>
            <span
              className={animationClass ? "step-number step-in" : "step-number"}
              id="step-number"
            >
              {stepNumber(selection.index)}
            </span>
            <div className={animationClass}>
              <h4 id="step-title">{selected.title}</h4>
              <p id="step-desc">{selected.description}</p>
            </div>
          </Fragment>
        </div>
      </div>
    </section>
  );
}
