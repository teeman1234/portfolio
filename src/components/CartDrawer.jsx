import { Minus, Plus, ShoppingBag, X } from "lucide-react";
import { useEffect, useState } from "react";

const FREE_SHIPPING = 150;
const money = (value) => `$${value.toFixed(2)}`;

export default function CartDrawer({ open, items, onClose, onQuantity }) {
  const [checkoutNotice, setCheckoutNotice] = useState(false);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const remaining = Math.max(FREE_SHIPPING - subtotal, 0);
  const progress = Math.min((subtotal / FREE_SHIPPING) * 100, 100);

  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    document.body.classList.add("drawer-open");
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.classList.remove("drawer-open");
    };
  }, [open, onClose]);

  useEffect(() => {
    if (open) setCheckoutNotice(false);
  }, [open]);

  if (!open) return null;

  return (
    <div className="drawer-layer">
      <button className="drawer-backdrop" onClick={onClose} aria-label="Close shopping bag" />
      <aside className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title">
        <div className="drawer-header">
          <div>
            <span className="shop-section-kicker">GOOD FORM STUDIO</span>
            <h2 id="cart-title">Your bag <span>({items.reduce((sum, item) => sum + item.quantity, 0)})</span></h2>
          </div>
          <button className="drawer-close" onClick={onClose} aria-label="Close shopping bag">
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="shipping-meter">
          <p>
            {remaining > 0
              ? <>You&apos;re <strong>{money(remaining)}</strong> away from complimentary shipping.</>
              : <><strong>You unlocked complimentary shipping.</strong> Good choice.</>}
          </p>
          <div className="shipping-track" role="progressbar" aria-label="Free shipping progress" aria-valuemin="0" aria-valuemax={FREE_SHIPPING} aria-valuenow={Math.min(subtotal, FREE_SHIPPING)}>
            <span style={{ width: `${progress}%` }} />
          </div>
        </div>

        <div className="cart-items">
          {items.length === 0 ? (
            <div className="empty-cart">
              <span className="empty-bag-icon"><ShoppingBag size={21} strokeWidth={1.4} aria-hidden="true" /></span>
              <h3>A good place to start.</h3>
              <p>Your bag is taking a well-earned breath. Find something you&apos;ll reach for often.</p>
              <button className="shop-primary" onClick={onClose}>Explore the collection</button>
            </div>
          ) : items.map((item) => (
            <article className="cart-item" key={item.id}>
              <img src={`https://images.unsplash.com/${item.image}?auto=format&fit=crop&w=240&q=75`} alt={item.alt} />
              <div className="cart-item-info">
                <h3>{item.name}</h3>
                <p>{item.note}</p>
                <div className="quantity-control" aria-label={`Quantity for ${item.name}`}>
                  <button onClick={() => onQuantity(item.id, item.quantity - 1)} aria-label={`Decrease ${item.name} quantity`}>
                    <Minus size={13} aria-hidden="true" />
                  </button>
                  <span aria-live="polite">{item.quantity}</span>
                  <button onClick={() => onQuantity(item.id, item.quantity + 1)} aria-label={`Increase ${item.name} quantity`}>
                    <Plus size={13} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <span className="cart-item-price">{money(item.price * item.quantity)}</span>
            </article>
          ))}
        </div>

        {items.length > 0 && (
          <div className="drawer-summary">
            <div className="summary-row"><span>Subtotal</span><strong>{money(subtotal)}</strong></div>
            <div className="summary-row"><span>Shipping</span><span>{remaining === 0 ? "Complimentary" : "$8.00"}</span></div>
            <div className="summary-row summary-total"><span>Estimated total</span><strong>{money(subtotal + (remaining === 0 ? 0 : 8))}</strong></div>
            <button className="checkout-button" onClick={() => setCheckoutNotice(true)}>
              Continue to checkout <span>→</span>
            </button>
            {checkoutNotice && (
              <p className="checkout-notice" role="status">
                This is a storefront preview; checkout is not connected and no order was placed.
              </p>
            )}
            <p className="drawer-reassurance">Thoughtfully packed. Ready for the everyday.</p>
          </div>
        )}
      </aside>
    </div>
  );
}
