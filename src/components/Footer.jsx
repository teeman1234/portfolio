import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";

export default function Footer({ variant = "light" }) {
  return (
    <footer className={`site-footer site-footer--${variant}`}>
      <Link to="/" className="footer-wordmark">
        FIELDWORK<span>®</span>
      </Link>
      <span className="footer-note">Independent by design. Intentional by default.</span>
      <a href="mailto:hello@fieldwork.studio">
        Let&apos;s make something matter <ArrowUpRight size={14} aria-hidden="true" />
      </a>
      <span className="footer-year">© 2026</span>
    </footer>
  );
}
