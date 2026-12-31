import { Link } from "react-router-dom";

export default function Footer({ variant = "light" }) {
  return (
    <footer className={`site-footer site-footer--${variant}`}>
      <Link to="/" className="footer-wordmark">
        FIELDWORK<span>®</span>
      </Link>
      <span className="footer-note">Independent by design. Intentional by default.</span>
      <span>Project inquiries should be connected to a verified email or form service.</span>
      <span className="footer-year">© 2026</span>
    </footer>
  );
}
