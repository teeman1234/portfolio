import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";

const websites = [
  { title: "Good Form", kind: "Commerce", to: "/demos/ecommerce", accent: "green" },
  { title: "Copperline Home Services", kind: "Phoenix service", to: "/demos/local-service", accent: "amber" },
  { title: "Copperline", kind: "Glass house", to: "/demos/copperline", accent: "copper" },
  { title: "Glass Prism", kind: "Material study", to: "/demos/prism", accent: "cyan" },
  { title: "Audio Equalizer", kind: "Audio · 3D", to: "/demos/audio", accent: "pink" },
  { title: "Cyber Globe", kind: "Data · 3D", to: "/demos/globe", accent: "emerald" },
  { title: "Nocturne Studio", kind: "Creative studio", to: "/demos/nocturne", accent: "amber" },
];

export default function DemoSwitcher() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  return (
    <aside className="demo-switcher">
      {open && (
        <div className="demo-switcher-panel" id="demo-switcher-panel">
          <div className="demo-switcher-heading">
            <span>Choose a website</span>
          </div>
          <div className="demo-switcher-list">
            {websites.map((website) => (
              <Link
                className={`demo-switcher-link demo-switcher-link--${website.accent} ${pathname === website.to ? "is-current" : ""}`}
                to={website.to}
                aria-current={pathname === website.to ? "page" : undefined}
                key={website.to}
              >
                <span><strong>{website.title}</strong><small>{website.kind}</small></span>
                <span aria-hidden="true">↗</span>
              </Link>
            ))}
          </div>
        </div>
      )}
      <button
        className="demo-switcher-toggle"
        aria-expanded={open}
        aria-controls="demo-switcher-panel"
        onClick={() => setOpen((value) => !value)}
      >
        <span>{open ? "CLOSE WEBSITES" : "EXPLORE ALL WEBSITES"}</span>
        <span aria-hidden="true">{open ? "−" : "+"}</span>
      </button>
      <Link className="demo-switcher-home" to="/">← Back to Portfolio</Link>
    </aside>
  );
}
