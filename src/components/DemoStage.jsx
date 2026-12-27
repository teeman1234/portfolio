import { createContext, useContext, useEffect, useRef, useState } from "react";

const DemoActivityContext = createContext(false);

export function useDemoActive() {
  return useContext(DemoActivityContext);
}

export function useElementVisibility(elementRef) {
  const [active, setActive] = useState(false);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return undefined;

    let intersectsViewport = false;
    const updateActivity = () => setActive(intersectsViewport && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      intersectsViewport = entry.isIntersecting && entry.intersectionRatio > 0;
      updateActivity();
    }, { threshold: 0.01 });

    observer.observe(element);
    document.addEventListener("visibilitychange", updateActivity);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", updateActivity);
    };
  }, [elementRef]);

  return active;
}

export default function DemoStage({ title, description, controls, className = "", shadeClassName = "", children }) {
  const stageRef = useRef(null);
  const active = useElementVisibility(stageRef);

  return (
    <DemoActivityContext.Provider value={active}>
      <main ref={stageRef} className={`immersive-demo ${className}`}>
        <div className="immersive-demo-canvas">{children}</div>
        <div className={`immersive-demo-shade ${shadeClassName}`} aria-hidden="true" />
        <header className="immersive-demo-caption">
          <h1>{title}</h1>
          <p>{description}</p>
        </header>
        <details className="immersive-demo-drawer" open>
          <summary>Live controls</summary>
          <div className="demo-controls">{controls}</div>
        </details>
      </main>
    </DemoActivityContext.Provider>
  );
}
