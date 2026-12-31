import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

// Edit this list to add experiences or change their routes and descriptions.
export const demos = [
  { title: "Good Form", category: "Commerce", description: "Everyday pieces, chosen with care.", to: "/demos/ecommerce", art: "commerce", preview: "/website-previews/commerce.jpg" },
  { title: "Copperline Home Services", category: "Phoenix service", description: "A clear next step when a home needs attention.", to: "/demos/local-service", art: "service", preview: "/website-previews/service.jpg" },
  { title: "Copperline", category: "Glass house", description: "Desert modernism, shaped by light and material.", to: "/demos/copperline", art: "house", preview: "/website-previews/house.jpg" },
  { title: "Glass Prism", category: "Material study", description: "A crystal form with light moving through it.", to: "/demos/prism", art: "prism", preview: "/website-previews/prism.jpg" },
  { title: "Audio Equalizer", category: "Sound study", description: "Color and motion stirred by the sound around you.", to: "/demos/audio", art: "audio", preview: "/website-previews/audio.jpg" },
  { title: "Cyber Globe", category: "Spatial study", description: "A living map of routes and connections.", to: "/demos/globe", art: "globe", preview: "/website-previews/globe.jpg" },
  { title: "Nocturne Studio", category: "City drive", description: "Take the wheel through a sunlit city.", to: "/demos/nocturne", art: "nocturne", preview: "/website-previews/nocturne.jpg" },
];

function clamp(value) {
  return Math.max(0, Math.min(1, value));
}

export default function DemoCarousel() {
  const trackRef = useRef(null);
  const stageRef = useRef(null);
  const ringRef = useRef(null);
  const cardRefs = useRef([]);
  const progressRef = useRef(0);
  const hoverRef = useRef(null);
  const selectedRef = useRef(null);
  const selectionTimerRef = useRef(0);
  const reducedMotionRef = useRef(false);
  const [hovered, setHovered] = useState(null);
  const [selected, setSelected] = useState(null);
  const navigate = useNavigate();
  hoverRef.current = hovered;
  selectedRef.current = selected;

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => { reducedMotionRef.current = preference.matches; };
    updatePreference();
    preference.addEventListener("change", updatePreference);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    let frameId = 0;
    const updateScroll = () => {
      frameId = 0;
      if (!trackRef.current || !stageRef.current) return;
      const rect = trackRef.current.getBoundingClientRect();
      const travel = Math.max(1, trackRef.current.offsetHeight - window.innerHeight);
      const progress = clamp(-rect.top / travel);
      progressRef.current = progress;
      stageRef.current.style.setProperty("--cards-opacity", String(clamp((progress - 0.14) / 0.2)));
      stageRef.current.style.setProperty("--star-opacity", String(1 - clamp((progress - 0.02) / 0.38)));
      stageRef.current.style.setProperty("--carousel-intro-opacity", String(0.12 * (1 - clamp((progress - 0.18) / 0.3))));
      stageRef.current.dataset.phase = progress < 0.18 ? "star" : "carousel";
      const orbit = stageRef.current.querySelector(".demo-carousel-orbit");
      if (orbit) orbit.inert = progress < 0.18;
    };
    const onScroll = () => {
      if (!frameId) frameId = window.requestAnimationFrame(updateScroll);
    };
    updateScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, []);

  useEffect(() => {
    let animationFrame = 0;
    let previousTime = 0;
    let rotation = -20;
    const tick = (time) => {
      const delta = previousTime ? Math.min((time - previousTime) / 1000, 0.04) : 0;
      previousTime = time;
      const scrollOffset = progressRef.current * 52;
      if (selectedRef.current !== null) {
        const target = -scrollOffset - selectedRef.current * (360 / demos.length);
        const difference = ((target - rotation + 540) % 360) - 180;
        rotation += difference * Math.min(1, delta * 3.2);
      } else if (hoverRef.current === null && !reducedMotionRef.current) {
        rotation += delta * 8; // Adjust the degrees-per-second rotation here.
      }

      const angle = rotation + scrollOffset;
      if (ringRef.current) ringRef.current.style.setProperty("--ring-angle", `${angle}deg`);
      cardRefs.current.forEach((card, index) => {
        if (!card) return;
        const radians = (angle + index * (360 / demos.length)) * Math.PI / 180;
        const depth = (Math.cos(radians) + 1) / 2;
        card.style.setProperty("--card-scale", String(0.76 + depth * 0.24));
        card.style.setProperty("--card-opacity", String(0.24 + depth * 0.76));
        card.style.setProperty("--card-blur", `${(1 - depth) * 1.6}px`);
        card.style.zIndex = String(Math.round(depth * 20));
      });
      animationFrame = window.requestAnimationFrame(tick);
    };
    animationFrame = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(animationFrame);
      if (selectionTimerRef.current) window.clearTimeout(selectionTimerRef.current);
    };
  }, []);

  function openDemo(index) {
    if (selectionTimerRef.current) window.clearTimeout(selectionTimerRef.current);
    setSelected(index);
    selectionTimerRef.current = window.setTimeout(() => navigate(demos[index].to), 650);
  }

  function scrollToCarousel() {
    const stageTop = trackRef.current?.offsetTop ?? 0;
    window.scrollTo({
      top: stageTop + window.innerHeight * 0.55,
      behavior: reducedMotionRef.current ? "auto" : "smooth",
    });
  }
  function scrollToContact() {
    document.querySelector("#contact")?.scrollIntoView({ behavior: reducedMotionRef.current ? "auto" : "smooth" });
  }
  function selectCard(index) {
    if (selectionTimerRef.current) window.clearTimeout(selectionTimerRef.current);
    setSelected(index);
  }
  function moveCard(delta) {
    const current = selectedRef.current ?? 0;
    selectCard((current + delta + demos.length) % demos.length);
  }
  function handleCarouselKeyDown(event) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      moveCard(-1);
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      moveCard(1);
    }
  }

  return (
    <main className="demo-carousel-track" ref={trackRef}>
      <section
        className="demo-carousel-stage"
        ref={stageRef}
        tabIndex={0}
        onKeyDown={handleCarouselKeyDown}
        aria-label="FIELDWORK project carousel"
      >
        <div className="demo-carousel-star" aria-hidden="true">
          <div className="demo-carousel-star-art" />
        </div>
        <div className="demo-carousel-vignette" aria-hidden="true" />
        <div className="demo-carousel-intro">
          <p>Independent digital design &amp; development.</p>
          <h1>Digital experiences<br />built to <em>move forward.</em></h1>
          <div className="demo-carousel-intro__actions">
            <button type="button" onClick={scrollToCarousel}>Explore our work</button>
            <button className="demo-carousel-intro__secondary" type="button" onClick={scrollToContact}>Start a project</button>
          </div>
        </div>
        <div className="demo-carousel-orbit" aria-label="Interactive website carousel">
          <div className="demo-carousel-ring" ref={ringRef}>
            {demos.map((demo, index) => (
              <button
                ref={(element) => { cardRefs.current[index] = element; }}
                className={`demo-carousel-card demo-carousel-card--${demo.art} ${selected === index ? "is-selected" : ""}`}
                key={demo.to}
                type="button"
                style={{ "--card-angle": `${index * (360 / demos.length)}deg` }}
                onPointerEnter={() => setHovered(index)}
                onPointerLeave={() => setHovered(null)}
                onFocus={() => setHovered(index)}
                onBlur={() => setHovered(null)}
                onClick={() => openDemo(index)}
                aria-label={`Open ${demo.title}: ${demo.description}`}
                aria-pressed={selected === index}
              >
                <span className="demo-carousel-card-art" aria-hidden="true">
                  <img src={demo.preview} alt="" loading="eager" />
                </span>
                <span className="demo-carousel-card-copy">
                  <small>{demo.category}</small>
                  <strong>{demo.title}</strong>
                  <span>{demo.description}</span>
                </span>
                <span className="demo-carousel-card-open" aria-hidden="true">Open ↗</span>
              </button>
            ))}
          </div>
        </div>
        <div className="demo-carousel-caption">
          <span>Scroll to explore all websites</span>
          <div className="demo-carousel-caption__controls" aria-label="Carousel controls">
            <button type="button" onClick={() => moveCard(-1)} aria-label="Previous project">←</button>
            <span>{hovered === null ? (selected === null ? "Hover to pause · Select a project" : demos[selected].title) : demos[hovered].title}</span>
            <button type="button" onClick={() => moveCard(1)} aria-label="Next project">→</button>
          </div>
        </div>
      </section>
    </main>
  );
}
