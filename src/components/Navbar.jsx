import { ArrowLeft, ArrowRight, ShoppingBag } from "lucide-react";
import { Link } from "react-router-dom";

export default function Navbar({ count, onCartOpen }) {
  return (
    <>
      <div className="shop-announcement">Complimentary shipping on orders over $150</div>
      <header className="shop-nav">
        <Link to="/" className="shop-back" aria-label="Back to selected work">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>WORK INDEX</span>
        </Link>
        <Link to="/storefront" className="shop-logo">
          GOOD FORM<span>STUDIO</span>
        </Link>
        <nav className="shop-links" aria-label="Store navigation">
          <a href="#collection">Shop</a>
          <a href="#story">Our approach</a>
          <button className="cart-trigger" onClick={onCartOpen} aria-label={`Open bag, ${count} items`}>
            <ShoppingBag size={18} strokeWidth={1.6} aria-hidden="true" />
            <span>Bag</span>
            <span className="cart-badge" aria-live="polite">{count}</span>
          </button>
        </nav>
        <Link to="/" className="shop-mobile-index" aria-label="Back to work index">
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </header>
    </>
  );
}
