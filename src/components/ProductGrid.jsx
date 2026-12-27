import { ArrowUpRight, Plus } from "lucide-react";
import { useState } from "react";

export const products = [
  {
    id: 1,
    name: "The Everyday Rib",
    category: "Essentials",
    note: "Organic cotton · Ink",
    price: 68,
    badge: "BESTSELLER",
    image: "photo-1551163943-3f6a855d1153",
    alt: "Soft cotton everyday top",
  },
  {
    id: 2,
    name: "Sunday Trouser",
    category: "New Arrivals",
    note: "TENCEL™ blend · Oat",
    price: 128,
    badge: "JUST IN",
    image: "photo-1483985988355-763728e1935b",
    alt: "Relaxed wide-leg trouser in a neutral tone",
  },
  {
    id: 3,
    name: "Soft Structure Shirt",
    category: "Essentials",
    note: "Washed linen · Chalk",
    price: 112,
    badge: "",
    image: "photo-1598554747436-c9293d6a588f",
    alt: "Lightweight linen shirt with a relaxed drape",
  },
  {
    id: 4,
    name: "The Weekend Layer",
    category: "New Arrivals",
    note: "Recycled wool · Moss",
    price: 154,
    badge: "JUST IN",
    image: "photo-1434389677669-e08b4cac3105",
    alt: "Textural outer layer in a deep natural green",
  },
  {
    id: 5,
    name: "Form Tank",
    category: "Essentials",
    note: "Organic cotton · Bone",
    price: 54,
    badge: "",
    image: "photo-1525507119028-ed4c629a60a3",
    alt: "Minimal wardrobe staple in a light neutral shade",
  },
  {
    id: 6,
    name: "Longline Cardigan",
    category: "New Arrivals",
    note: "Responsible merino · Sand",
    price: 186,
    badge: "JUST IN",
    image: "photo-1576566588028-4147f3842f27",
    alt: "Soft knit cardigan with a clean, understated silhouette",
  },
  {
    id: 7,
    name: "Daily Canvas Tote",
    category: "Essentials",
    note: "Reclaimed cotton · Natural",
    price: 42,
    badge: "",
    image: "photo-1590874103328-eac38a683ce7",
    alt: "Natural canvas carryall for daily essentials",
  },
  {
    id: 8,
    name: "Easy Column Dress",
    category: "New Arrivals",
    note: "Linen blend · Terracotta",
    price: 142,
    badge: "JUST IN",
    image: "photo-1495385794356-15371f348c31",
    alt: "Relaxed column dress in a warm earthy tone",
  },
];

const filters = ["All", "New Arrivals", "Essentials"];

function ProductCard({ product, onQuickAdd }) {
  return (
    <article className="product-card">
      <div className="product-image-wrap">
        <img
          src={`https://images.unsplash.com/${product.image}?auto=format&fit=crop&w=800&q=82`}
          alt={product.alt}
          loading="lazy"
        />
        {product.badge && <span className="product-badge">{product.badge}</span>}
        <button
          className="quick-add"
          onClick={() => onQuickAdd(product)}
          aria-label={`Quick add ${product.name} to bag`}
        >
          <Plus size={15} aria-hidden="true" />
          <span>Quick add</span>
        </button>
      </div>
      <div className="product-details">
        <div>
          <h3>{product.name}</h3>
          <p>{product.note}</p>
        </div>
        <span className="product-price">${product.price}</span>
      </div>
    </article>
  );
}

export default function ProductGrid({ onQuickAdd }) {
  const [activeFilter, setActiveFilter] = useState("All");
  const filteredProducts =
    activeFilter === "All"
      ? products
      : products.filter((product) => product.category === activeFilter);

  return (
    <section className="collection-section" id="collection">
      <div className="collection-head">
        <div>
          <span className="shop-section-kicker">01 / THE COLLECTION</span>
          <h2>Wear it on repeat.</h2>
          <p>Fewer, better things for all the in-between moments.</p>
        </div>
        <a href="#story" className="collection-note">
          Considered by design <ArrowUpRight size={15} aria-hidden="true" />
        </a>
      </div>
      <div className="collection-controls">
        <div className="filter-list" role="group" aria-label="Filter products">
          {filters.map((filter) => (
            <button
              key={filter}
              className={activeFilter === filter ? "filter-button is-active" : "filter-button"}
              onClick={() => setActiveFilter(filter)}
              aria-pressed={activeFilter === filter}
            >
              {filter}
            </button>
          ))}
        </div>
        <span className="product-count">0{filteredProducts.length} PIECES</span>
      </div>
      <div className="product-grid">
        {filteredProducts.map((product) => (
          <ProductCard key={product.id} product={product} onQuickAdd={onQuickAdd} />
        ))}
      </div>
    </section>
  );
}
