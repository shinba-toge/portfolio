import styles from "./hero-depth-foreground.module.css";

/**
 * Decorative, deliberately out-of-focus facets at the frame edges. The
 * existing section-depth controller supplies their single scroll phase.
 */
export function HeroDepthForeground() {
  return (
    <div className={styles.foreground} data-scroll-depth="hero-foreground" data-depth-motion="static" aria-hidden="true">
      <div className={styles.upperWindow}>
        <div className={`${styles.shard} ${styles.upperShard}`} data-hero-front-layer="upper-right" />
      </div>
      <div className={styles.lowerWindow}>
        <div className={`${styles.shard} ${styles.lowerShard}`} data-hero-front-layer="lower-left" />
      </div>
    </div>
  );
}
