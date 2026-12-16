import { Brand } from "@/components/brand";

/** Static site navigation outside the page's main landmark. */
export function SiteHeader() {
  return (
    <header className="site-header">
      <Brand />
      <nav className="nav" aria-label="ナビゲーション">
        <a href="#works">Works</a>
        <a href="#engineering">Engineering</a>
        <a href="#about">About</a>
        <a className="nav-github" href="#github">GitHub</a>
      </nav>
    </header>
  );
}
