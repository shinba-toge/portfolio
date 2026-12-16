import styles from "./depth-background.module.css";

type DepthVariant = "hero" | "engineering" | "quality" | "works" | "about" | "inquiry" | "contact";

export const depthSectionClass = styles.section;

/** Decorative planes only; no content, animation state or input interception. */
export function DepthBackground({ variant }: { readonly variant: DepthVariant }) {
  const layers = variant !== "contact" && (
    <>
      <div className={`${styles.layer} ${styles.far}`} data-depth-layer="far" />
      <div className={`${styles.layer} ${styles.mid}`} data-depth-layer="mid" />
      <div className={`${styles.layer} ${styles.near}`} data-depth-layer="near" />
    </>
  );

  return (
    <div
      className={`${styles.background} ${styles[variant]}`}
      data-scroll-depth={variant}
      aria-hidden="true"
    >
      {variant === "hero" ? layers : (
        <div className={styles.chapterTransition} data-chapter-transition={variant}>
          <div className={styles.chapterEdge} data-chapter-fold="edge" />
          <div className={styles.chapterPaper} data-chapter-fold="paper">
            {layers}
          </div>
        </div>
      )}
    </div>
  );
}
