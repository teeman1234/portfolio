import DemoCarousel from "./DemoCarousel.jsx";
import AgencyNavigation from "./AgencyNavigation.jsx";
import StudioSections from "./StudioSections.jsx";

export default function PortfolioPage() {
  return (
    <div id="top" className="portfolio-home">
      <AgencyNavigation />
      <DemoCarousel />
      <StudioSections />
    </div>
  );
}
