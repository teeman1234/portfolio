import { useState } from "react";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Clock3,
  MapPin,
  ShieldCheck,
  Star,
  Wrench,
  Wind,
  Zap,
} from "lucide-react";
import { Link } from "react-router-dom";

const services = [
  { icon: Wrench, title: "Plumbing", text: "From a persistent drip to a water heater that needs replacing, get it handled right." },
  { icon: Wind, title: "Heating & cooling", text: "Keep your home comfortable through triple-digit summers and cool desert nights." },
  { icon: Zap, title: "Electrical", text: "Safe, careful repairs and upgrades for the systems your home depends on." },
];

const faqs = [
  {
    question: "Do you really offer 24/7 emergency dispatch?",
    answer: "Yes. Copperline coordinates around-the-clock dispatch across Greater Phoenix. When you call, a real team member will help determine the right next step.",
  },
  {
    question: "Which areas around Phoenix do you serve?",
    answer: "Service is available across Phoenix, Tempe, Scottsdale, Mesa, Chandler, Glendale, and nearby communities. Call to confirm availability at your address.",
  },
  {
    question: "How soon can a technician arrive?",
    answer: "Arrival depends on your location, the issue, and current demand. We’ll give you a clear timing estimate before scheduling any work.",
  },
  {
    question: "Is there a charge for requesting an estimate?",
    answer: "No. Requesting an estimate is free. Any diagnostic or service fee is explained up front before you decide how to proceed.",
  },
  {
    question: "Are your technicians licensed and insured?",
    answer: "Copperline’s field team is licensed, insured, and background-checked. You’ll know who is coming and when to expect them.",
  },
];

function EstimateForm() {
  const [formState, setFormState] = useState("idle");
  const [name, setName] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const submittedName = new FormData(form).get("name");
    setName(submittedName);
    setFormState("loading");
    try {
      const formData = new URLSearchParams(new FormData(form));
      formData.set("form-name", "copperline-estimate");
      const response = await fetch("/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: formData.toString(),
      });
      if (!response.ok) throw new Error("The estimate request could not be submitted.");
      setFormState("sent");
      form.reset();
    } catch {
      setFormState("error");
    }
  }

  return (
    <div className="estimate-card">
      <div className="estimate-card-heading">
        <div>
          <span className="service-eyebrow">NO PRESSURE. JUST A CLEAR NEXT STEP.</span>
          <h2>Request a fast estimate</h2>
        </div>
        <span className="estimate-icon"><ArrowDownRight size={19} aria-hidden="true" /></span>
      </div>
      {formState === "sent" ? (
        <div className="estimate-success" role="status">
          <span><Check size={18} aria-hidden="true" /></span>
          <h3>Thanks, {name}.</h3>
          <p>Your estimate request has been sent. A member of the Copperline team can follow up with the next step.</p>
          <button onClick={() => setFormState("idle")}>Send another request <ArrowRight size={14} aria-hidden="true" /></button>
        </div>
      ) : formState === "error" ? (
        <div className="estimate-success" role="alert">
          <h3>We couldn&apos;t send that request.</h3>
          <p>Please try again, or call (602) 555-0148.</p>
          <button onClick={() => setFormState("idle")}>Try again <ArrowRight size={14} aria-hidden="true" /></button>
        </div>
      ) : (
        <form className="estimate-form" name="copperline-estimate" method="POST" action="/" netlify data-netlify="true" data-netlify-honeypot="estimate-honeypot" onSubmit={handleSubmit}>
          <input type="hidden" name="form-name" value="copperline-estimate" />
          <input type="hidden" name="estimate-honeypot" value="" />
          <label>
            <span>Your name</span>
            <input name="name" type="text" autoComplete="name" required minLength="2" />
          </label>
          <label>
            <span>Phone number</span>
            <input name="phone" type="tel" autoComplete="tel" inputMode="tel" required pattern="\+?[0-9]{10,15}" title="Enter 10 to 15 digits, optionally beginning with +." />
          </label>
          <label>
            <span>What can we help with?</span>
            <select name="service" defaultValue="" required>
              <option value="" disabled>Select a service</option>
              <option>Plumbing</option>
              <option>Heating & cooling</option>
              <option>Electrical</option>
              <option>Something else</option>
            </select>
          </label>
          <label>
            <span>How soon do you need help?</span>
            <select name="timing" defaultValue="" required>
              <option value="" disabled>Select a timeframe</option>
              <option>As soon as possible</option>
              <option>Within a few days</option>
              <option>Planning ahead</option>
            </select>
          </label>
          <button className="estimate-submit" type="submit" disabled={formState === "loading"}>
            {formState === "loading" ? "Sending…" : "Request my estimate"} <ArrowRight size={16} aria-hidden="true" />
          </button>
          <p className="estimate-privacy"><ShieldCheck size={13} aria-hidden="true" /> Your details stay private. No obligation.</p>
        </form>
      )}
    </div>
  );
}

export default function PhoenixService() {
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <main className="service-page min-h-screen">
      <div className="service-utility">
        <span><MapPin size={13} aria-hidden="true" /> Serving Greater Phoenix, AZ · 24/7 Dispatch</span>
        <a href="tel:+16025550148">Need help now? <strong>(602) 555-0148</strong> <ArrowUpRight size={13} aria-hidden="true" /></a>
      </div>
      <header className="service-nav">
        <Link to="/" className="service-wordmark">
          <span className="copper-mark"><i /><i /><i /></span>
          COPPERLINE<span>HOME SERVICES</span>
        </Link>
        <nav aria-label="Service navigation">
          <a href="#services">Services</a>
          <a href="#why-copperline">Why Copperline</a>
          <a href="#faq">FAQs</a>
          <a className="service-nav-call" href="tel:+16025550148"><span /> Call (602) 555-0148</a>
        </nav>
        <Link to="/" className="service-index-link"><ArrowLeft size={14} aria-hidden="true" /> WORK INDEX</Link>
      </header>

      <section className="service-hero">
        <div className="service-hero-copy">
          <span className="service-eyebrow"><span /> LOCAL PEOPLE. REAL PEACE OF MIND.</span>
          <h1>Home problems.<br />Handled <em>humanely.</em></h1>
          <p>
            Plumbing, comfort, and electrical help from people who live and
            work in the Valley. Clear answers, careful work, no runaround.
          </p>
          <div className="service-rating">
            <div className="star-row" aria-label="Rated 5 out of 5">
              {Array.from({ length: 5 }, (_, index) => <Star key={index} size={14} fill="currentColor" aria-hidden="true" />)}
            </div>
            <span><strong>Local care, every call.</strong><small>Trusted by Phoenix-area homeowners</small></span>
          </div>
          <div className="service-hero-cta">
            <a href="#estimate" className="amber-button">Request a free estimate <ArrowRight size={16} aria-hidden="true" /></a>
            <span><Clock3 size={14} aria-hidden="true" /> Dispatch, day or night</span>
          </div>
        </div>
        <div className="service-hero-visual">
          <img
            src="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1400&q=85"
            alt="Warm modern desert home at sunset"
            fetchPriority="high"
          />
          <div className="hero-visual-shade" />
          <div className="visual-location"><MapPin size={13} aria-hidden="true" /> PHOENIX, ARIZONA</div>
          <div className="visual-caption">
            <span>THE VALLEY, WELL LOOKED AFTER</span>
            <strong>Good service feels close to home.</strong>
          </div>
          <span className="visual-crosshair" aria-hidden="true">+</span>
        </div>
      </section>

      <section className="trust-stats" id="why-copperline">
        <div className="trust-intro"><span className="service-eyebrow">WHY COPPERLINE</span><strong>Care you can count on.</strong></div>
        <div className="trust-stat"><strong>24<span>/7</span></strong><span>Emergency dispatch</span></div>
        <div className="trust-stat"><strong>100<span>%</span></strong><span>Licensed & insured</span></div>
        <div className="trust-stat"><strong>0<span>$</span></strong><span>Pressure to decide</span></div>
      </section>

      <section className="service-offerings" id="services">
        <div className="service-section-heading">
          <div><span className="service-eyebrow">HELP FOR THE HOME YOU LOVE</span><h2>Skilled hands.<br /><em>Steady answers.</em></h2></div>
          <p>We make the next step simple, whether it&apos;s urgent or you&apos;re planning ahead.</p>
        </div>
        <div className="service-grid">
          {services.map(({ icon: Icon, title, text }, index) => (
            <article className="service-card" key={title}>
              <div className="service-card-top"><span>0{index + 1} / SERVICE</span><Icon size={20} strokeWidth={1.6} aria-hidden="true" /></div>
              <h3>{title}</h3>
              <p>{text}</p>
              <a href="#estimate" aria-label={`Request an estimate for ${title}`}>Get help with {title.toLowerCase()} <ArrowUpRight size={14} aria-hidden="true" /></a>
            </article>
          ))}
        </div>
      </section>

      <section className="estimate-section" id="estimate">
        <div className="estimate-story">
          <span className="service-eyebrow">LET&apos;S GET YOU BACK TO COMFORTABLE</span>
          <h2>Tell us what&apos;s<br />going on.</h2>
          <p>A few details help us point you in the right direction. A real person will take it from there.</p>
          <div className="estimate-promise"><ShieldCheck size={17} aria-hidden="true" /><span><strong>Clear before we begin.</strong><small>We explain your options and costs before work starts.</small></span></div>
        </div>
        <EstimateForm />
      </section>

      <section className="faq-section" id="faq">
        <div className="faq-title"><span className="service-eyebrow">GOOD QUESTIONS, STRAIGHT ANSWERS</span><h2>Before we<br />pick up a tool.</h2><a href="tel:+16025550148">Still unsure? Give us a call <ArrowUpRight size={14} aria-hidden="true" /></a></div>
        <div className="faq-list">
          {faqs.map((item, index) => (
            <article className={`faq-item ${openFaq === index ? "is-open" : ""}`} key={item.question}>
              <h3>
                <button onClick={() => setOpenFaq(openFaq === index ? -1 : index)} aria-expanded={openFaq === index}>
                  <span>{item.question}</span><ChevronDown size={17} aria-hidden="true" />
                </button>
              </h3>
              <div className="faq-answer" hidden={openFaq !== index}><p>{item.answer}</p></div>
            </article>
          ))}
        </div>
      </section>

      <footer className="service-footer">
        <div><Link to="/" className="service-wordmark"><span className="copper-mark"><i /><i /><i /></span>COPPERLINE</Link><p>Good service lives close to home.</p></div>
        <div className="service-footer-middle"><span>SERVING GREATER PHOENIX, AZ · DAY & NIGHT</span><Link to="/">Back to selected work <ArrowUpRight size={13} aria-hidden="true" /></Link></div>
        <a href="tel:+16025550148" className="service-footer-phone">(602) 555-0148 <ArrowUpRight size={15} aria-hidden="true" /></a>
      </footer>
      <div className="service-mobile-bar">
        <a href="tel:+16025550148"><span>Call Now</span><ArrowUpRight size={15} aria-hidden="true" /></a>
        <a href="#estimate">Free Quote <ArrowRight size={15} aria-hidden="true" /></a>
      </div>
      <div className="service-concept-note">CONCEPT EXPERIENCE · PHONE AND FORM ARE PREVIEW-ONLY</div>
    </main>
  );
}
