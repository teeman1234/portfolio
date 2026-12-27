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
    const titles = {
      "/": "Fieldwork — Independent Design & Development",
      "/demos/ecommerce": "Good Form Studio — Everyday Pieces, Considered",
      "/demos/local-service": "Copperline Home Services — Phoenix",
      "/demos/prism": "Glass Prism — Interactive Material Study",
      "/demos/audio": "Audio Equalizer — Generative Sound Sculpture",
      "/demos/globe": "Cyber Globe — Global Network Study",
      "/demos/copperline": "Copperline — A Glass House in the Desert",
      "/demos/nocturne": "Nocturne Studio — Digital Flagship Experiences",
    };
    document.title = titles[pathname] ?? titles["/"];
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
