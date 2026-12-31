import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import DemoSwitcher from "./components/DemoSwitcher.jsx";
import ScrollToTop from "./components/ScrollToTop.jsx";

const PortfolioHome = lazy(() => import("./pages/PortfolioHome.jsx"));
const EcommerceSite = lazy(() => import("./pages/EcommerceSite.jsx"));
const LocalServiceSite = lazy(() => import("./pages/LocalServiceSite.jsx"));
const PrismSite = lazy(() => import("./pages/PrismSite.jsx"));
const AudioEqualizerSite = lazy(() => import("./pages/AudioEqualizerSite.jsx"));
const CyberGlobeSite = lazy(() => import("./pages/CyberGlobeSite.jsx"));
const CopperlineHouseSite = lazy(() => import("./pages/CopperlineHouseSite.jsx"));
const NocturneStudioSite = lazy(() => import("./pages/NocturneStudioSite.jsx"));

export default function App() {
  const { pathname } = useLocation();
  const isDemo = pathname.startsWith("/demos/");

  useEffect(() => {
    const metadata = {
      "/": {
        title: "Fieldwork — Independent Design & Development",
        description: "Premium website design, e-commerce, 3D development, and interactive digital experiences.",
      },
      "/demos/ecommerce": {
        title: "Good Form Studio — Everyday Pieces, Considered",
        description: "An editorial e-commerce storefront concept by FIELDWORK.",
      },
      "/demos/local-service": {
        title: "Copperline Home Services — Phoenix",
        description: "A trust-led Phoenix home-services lead-generation concept.",
      },
      "/demos/prism": {
        title: "Glass Prism — Interactive Material Study",
        description: "An interactive glass prism and crystal-galaxy material study.",
      },
      "/demos/audio": {
        title: "Audio Equalizer — Generative Sound Sculpture",
        description: "An audio-responsive fluid sculpture with opt-in microphone input.",
      },
      "/demos/globe": {
        title: "Cyber Globe — Global Network Study",
        description: "An interactive 3D globe for exploring countries and connections.",
      },
      "/demos/copperline": {
        title: "Copperline — A Glass House in the Desert",
        description: "A scroll-based 3D glass-house architectural experience.",
      },
      "/demos/nocturne": {
        title: "Nocturne Studio — Digital Flagship Experiences",
        description: "An interactive 3D Miami city-driving experience.",
      },
    };
    const pageMetadata = metadata[pathname] ?? metadata["/"];
    document.title = pageMetadata.title;
    let description = document.querySelector('meta[name="description"]');
    if (!description) {
      description = document.createElement("meta");
      description.setAttribute("name", "description");
      document.head.appendChild(description);
    }
    description.setAttribute("content", pageMetadata.description);

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", `https://portfolio-nckt.netlify.app${pathname}`);

    let ogTitle = document.querySelector('meta[property="og:title"]');
    if (!ogTitle) {
      ogTitle = document.createElement("meta");
      ogTitle.setAttribute("property", "og:title");
      document.head.appendChild(ogTitle);
    }
    ogTitle.setAttribute("content", pageMetadata.title);

    let ogDescription = document.querySelector('meta[property="og:description"]');
    if (!ogDescription) {
      ogDescription = document.createElement("meta");
      ogDescription.setAttribute("property", "og:description");
      document.head.appendChild(ogDescription);
    }
    ogDescription.setAttribute("content", pageMetadata.description);
  }, [pathname]);

  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<main className="route-loading min-h-screen bg-[#050507]" role="status">Preparing the experience…</main>}>
        <Routes key={pathname}>
          <Route path="/" element={<PortfolioHome />} />
          <Route path="/demos/ecommerce" element={<EcommerceSite />} />
          <Route path="/demos/local-service" element={<LocalServiceSite />} />
          <Route path="/demos/prism" element={<PrismSite />} />
          <Route path="/demos/audio" element={<AudioEqualizerSite />} />
          <Route path="/demos/globe" element={<CyberGlobeSite />} />
          <Route path="/demos/copperline" element={<CopperlineHouseSite />} />
          <Route path="/demos/nocturne" element={<NocturneStudioSite />} />
          <Route path="/storefront" element={<Navigate to="/demos/ecommerce" replace />} />
          <Route path="/phoenix" element={<Navigate to="/demos/local-service" replace />} />
          <Route path="/showcase" element={<Navigate to="/demos/prism" replace />} />
          <Route path="/portfolio" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      {isDemo && <DemoSwitcher />}
    </>
  );
}
