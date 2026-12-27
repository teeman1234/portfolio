import { ArrowDown, ArrowUpRight, Plus } from "lucide-react";
import { products } from "./ProductGrid.jsx";

const feature = products[0];

export default function Hero({ onQuickAdd }) {
  return (
    <section className="shop-hero">
      <div className="hero-story">
        <div className="shop-eyebrow"><span /> MADE TO BE WORN, NOT STORED</div>
        <h1>Good things<br />feel like <em>you.</em></h1>
        <p>
          Everyday pieces, considered from the first thread to the last wear.
          Made with care. Kept for a long time.
        </p>
        <a className="shop-primary" href="#collection">
          Find your uniform <ArrowDown size={16} aria-hidden="true" />
        </a>
        <div className="hero-proof">
          <span className="proof-star" aria-hidden="true">✳</span>
          <span><strong>Made for repeat wear</strong><small>Thoughtful materials, honest details</small></span>
        </div>
        <span className="hero-edition">VOL. 04&nbsp; / &nbsp;THE DAILY EDIT</span>
      </div>
      <div className="hero-feature">
        <img
          src={`https://images.unsplash.com/${feature.image}?auto=format&fit=crop&w=1200&q=85`}
          alt={feature.alt}
          fetchPriority="high"
        />
        <div className="hero-feature-shade" />
        <span className="feature-label"><i /> THE BESTSELLER</span>
        <div className="feature-caption">
          <div>
            <span>01 / CLOTHING</span>
            <h2>{feature.name}</h2>
            <p>{feature.note} <b>·</b> ${feature.price}</p>
          </div>
          <button
            className="feature-add"
            onClick={() => onQuickAdd(feature)}
            aria-label={`Add ${feature.name} to bag`}
          >
            <Plus size={19} aria-hidden="true" />
          </button>
        </div>
        <a className="feature-discover" href="#collection" aria-label="Explore the collection">
          <ArrowUpRight size={17} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
