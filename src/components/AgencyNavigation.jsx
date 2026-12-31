import { useEffect, useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";

const navigation = [
  { label: "Work", href: "#work" },
  { label: "Services", href: "#services" },
  { label: "About", href: "#about" },
  { label: "Contact", href: "#contact" },
];

export default function AgencyNavigation() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  const closeMenu = () => setOpen(false);

  return (
    <header className="agency-nav" aria-label="Primary navigation">
      <a className="agency-nav__brand" href="#top" aria-label="FIELDWORK home">
        FIELDWORK<span>.</span>
      </a>
      <nav id="agency-mobile-menu" className={`agency-nav__links ${open ? "is-open" : ""}`} aria-label="Main navigation">
        {navigation.map((item) => (
          <a key={item.href} href={item.href} onClick={closeMenu}>
            {item.label}
          </a>
        ))}
      </nav>
      <a className="agency-nav__cta" href="#contact">
        Start a project
        <ArrowUpRight size={14} aria-hidden="true" />
      </a>
      <button
        className="agency-nav__menu"
        type="button"
        aria-expanded={open}
        aria-controls="agency-mobile-menu"
        aria-label={open ? "Close navigation" : "Open navigation"}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <X size={18} /> : <Menu size={18} />}
      </button>
    </header>
  );
}
