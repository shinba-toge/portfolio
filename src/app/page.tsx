import { Assistant } from "@/components/assistant/assistant";
import { DepthMotionController } from "@/components/depth/depth-motion-controller";
import { PortfolioHero } from "@/components/crown/portfolio-hero";
import { SectionNav } from "@/components/editorial/section-nav";
import {
  AboutStory,
  EditorialContact,
  EditorialGithub,
  EditorialFooter,
  EditorialHeader,
  EngineeringStory,
  QualityStory,
  WorkGrid,
} from "@/components/editorial/editorial-sections";
import "@/components/editorial/editorial.css";

export default function Home() {
  return (
    <>
      <div className="editorial" id="top" tabIndex={-1}>
        <EditorialHeader />
        <main>
          <DepthMotionController />
          <PortfolioHero />
          <SectionNav />
          <EngineeringStory />
          <QualityStory />
          <WorkGrid />
          <AboutStory />
          <EditorialContact />
          <EditorialGithub />
        </main>
        <EditorialFooter />
      </div>
      <Assistant />
    </>
  );
}
