import { useCallback, useState } from "react";
import Footer from "./Footer.jsx";
import Navbar from "./Navbar.jsx";
import Hero from "./Hero.jsx";
import ProductGrid from "./ProductGrid.jsx";
import CartDrawer from "./CartDrawer.jsx";

export default function Storefront() {
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [addedMessage, setAddedMessage] = useState("");

  const addToCart = useCallback((product) => {
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);
      return existing
        ? current.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item)
        : [...current, { ...product, quantity: 1 }];
    });
    setAddedMessage(`${product.name} added to your bag`);
    window.setTimeout(() => setAddedMessage(""), 2200);
  }, []);

  const updateQuantity = useCallback((id, quantity) => {
    setCart((current) => quantity < 1
      ? current.filter((item) => item.id !== id)
      : current.map((item) => item.id === id ? { ...item, quantity } : item));
  }, []);

  const openCart = useCallback(() => setCartOpen(true), []);
  const closeCart = useCallback(() => setCartOpen(false), []);
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <main className="storefront min-h-screen">
      <Navbar count={count} onCartOpen={openCart} />
      <Hero onQuickAdd={addToCart} />
      <ProductGrid onQuickAdd={addToCart} />
      <section className="shop-story" id="story">
        <span className="shop-section-kicker">02 / OUR POINT OF VIEW</span>
        <p>Less, but <em>loved longer.</em></p>
        <span>Good materials. Clear intentions. Pieces that earn their place.</span>
      </section>
      <Footer variant="shop" />
      <CartDrawer open={cartOpen} items={cart} onClose={closeCart} onQuantity={updateQuantity} />
      <div className={`shop-toast ${addedMessage ? "is-visible" : ""}`} role="status" aria-live="polite">
        {addedMessage}
      </div>
    </main>
  );
}
