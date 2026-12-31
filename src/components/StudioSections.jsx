import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Boxes,
  Braces,
  Gauge,
  Layers3,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";
import { demos } from "./DemoCarousel.jsx";

const services = [
  {
    number: "01",
    icon: Layers3,
    title: "Website Design & Development",
    copy: "Modern, responsive websites designed around clear objectives, strong identity, and intuitive user journeys.",
  },
  {
    number: "02",
    icon: ShoppingBag,
    title: "E-commerce Development",
    copy: "Online stores with considered product discovery, streamlined shopping experiences, and conversion-focused design.",
  },
  {
    number: "03",
    icon: Boxes,
    title: "Interactive Digital Experiences",
    copy: "Custom interfaces, 3D environments, motion, and immersive web experiences that make a lasting impression.",
  },
  {
    number: "04",
    icon: Gauge,
    title: "Website Optimization & Redesign",
    copy: "Improve an existing website through better usability, visual clarity, performance, and conversion opportunities.",
  },
  {
    number: "05",
    icon: Braces,
    title: "Digital Strategy & Creative Development",
    copy: "Thoughtful digital solutions that connect creative direction, technical execution, and measurable business needs.",
  },
];

const process = [
  ["01", "Discovery", "Understand the business, audience, objectives, and project requirements."],
  ["02", "Strategy", "Define the structure, user journey, features, and creative direction."],
  ["03", "Design", "Develop the visual identity, layouts, interactions, and interface."],
  ["04", "Development", "Build, integrate, optimize, and test the finished experience."],
  ["05", "Launch", "Deploy the work and verify its functionality across devices."],
];

const projectDescriptions = {
  commerce: "Editorial commerce and considered product discovery.",
  service: "A clear, trust-led lead-generation experience.",
  house: "An interactive architectural glass-house walkthrough.",
  prism: "A real-time material and light experiment.",
  audio: "A fluid visual system driven by sound.",
  globe: "An interactive map of countries and global connections.",
  nocturne: "A responsive 3D city-driving experience.",
};

const initialInquiry = {
  name: "",
  email: "",
  company: "",
  projectType: "",
  budget: "",
  website: "",
  description: "",
  websiteHoneyPot: "",
};

export default function StudioSections() {
  const [inquiry, setInquiry] = useState(initialInquiry);
  const [errors, setErrors] = useState({});
  const [submitStatus, setSubmitStatus] = useState("idle");

  const updateInquiry = (event) => {
    const { name, value } = event.target;
    setInquiry((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const submitInquiry = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!inquiry.name.trim()) nextErrors.name = "Enter your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inquiry.email)) nextErrors.email = "Enter a valid email address.";
    if (!inquiry.projectType) nextErrors.projectType = "Select a project type.";
    if (!inquiry.description.trim()) nextErrors.description = "Describe what you would like to build.";
    if (inquiry.websiteHoneyPot) nextErrors.websiteHoneyPot = "Submission could not be verified.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setSubmitStatus("loading");
    const formData = new URLSearchParams({
      "form-name": "fieldwork-inquiry",
      name: inquiry.name,
      email: inquiry.email,
      company: inquiry.company,
      projectType: inquiry.projectType,
      budget: inquiry.budget,
      website: inquiry.website,
      description: inquiry.description,
    });
    try {
      const response = await fetch("/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: formData.toString(),
      });
      if (!response.ok) throw new Error("The inquiry could not be submitted.");
      setSubmitStatus("success");
      setInquiry(initialInquiry);
    } catch {
      setSubmitStatus("error");
    }
  };

  return (
    <div className="fieldwork-agency" id="top">
      <section className="agency-work" id="work" aria-labelledby="work-heading">
        <header className="agency-section-heading">
          <div>
            <span className="agency-kicker">Selected work / 01—07</span>
            <h2 id="work-heading">A collection of digital experiences.</h2>
          </div>
          <p>Explore a range of commerce, lead-generation, architectural, spatial, generative, and interactive work.</p>
        </header>
        <div className="agency-project-grid">
          {demos.map((project, index) => (
            <Link
              className={`agency-project-card agency-project-card--${project.art}`}
              to={project.to}
              key={project.to}
              aria-label={`Explore ${project.title}`}
            >
              <div className="agency-project-card__visual">
                <img src={project.preview} alt={`${project.title} website preview`} loading="lazy" />
                <span className="agency-project-card__index">{String(index + 1).padStart(2, "0")}</span>
                <span className="agency-project-card__open" aria-hidden="true">
                  <ArrowUpRight size={18} />
                </span>
              </div>
              <div className="agency-project-card__meta">
                <div>
                  <span>{project.category}</span>
                  <h3>{project.title}</h3>
                </div>
                <p>{projectDescriptions[project.art]}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="agency-services" id="services" aria-labelledby="services-heading">
        <header className="agency-section-heading agency-section-heading--light">
          <div>
            <span className="agency-kicker">Capabilities</span>
            <h2 id="services-heading">What we do.</h2>
          </div>
          <p>Creative thinking and technical execution, focused on useful, memorable digital outcomes.</p>
        </header>
        <div className="agency-services-grid">
          {services.map((service) => {
            const Icon = service.icon;
            return (
              <article className="agency-service-card" key={service.number}>
                <div className="agency-service-card__top">
                  <span>{service.number}</span>
                  <Icon size={20} strokeWidth={1.5} aria-hidden="true" />
                </div>
                <h3>{service.title}</h3>
                <p>{service.copy}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="agency-process" aria-labelledby="process-heading">
        <header className="agency-section-heading">
          <div>
            <span className="agency-kicker">The approach</span>
            <h2 id="process-heading">From concept to experience.</h2>
          </div>
        </header>
        <div className="agency-process-list">
          {process.map(([number, title, copy]) => (
            <article key={number}>
              <span>{number}</span>
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="agency-about" id="about" aria-labelledby="about-heading">
        <div className="agency-about__mark" aria-hidden="true">
          <Sparkles size={42} strokeWidth={1} />
        </div>
        <div>
          <span className="agency-kicker">About Fieldwork</span>
          <h2 id="about-heading">Independent by nature.<br /><em>Built with intention.</em></h2>
        </div>
        <p>
          FIELDWORK is an independent design and development studio focused on building distinctive digital experiences.
          We bring together design, technology, and creative thinking to develop websites and interactive products that
          make a lasting impression.
        </p>
      </section>

      <section className="agency-contact" id="contact" aria-labelledby="contact-heading">
        <header>
          <div>
            <span className="agency-kicker">Project inquiry</span>
            <h2 id="contact-heading">Let&apos;s make something happen.</h2>
          </div>
          <p>
            Tell us what you&apos;re building, what you&apos;re trying to achieve, and how we can help.
            Your inquiry will be sent to the FIELDWORK inbox.
          </p>
        </header>
        {submitStatus === "success" ? (
          <div className="agency-form-success" role="status">
            <Sparkles size={24} aria-hidden="true" />
            <h3>Your inquiry has been sent.</h3>
            <p>Thank you. FIELDWORK will review the details and follow up by email.</p>
            <button type="button" onClick={() => { setSubmitStatus("idle"); setInquiry(initialInquiry); }}>
              Start another inquiry
            </button>
          </div>
        ) : (
          <form
            className="agency-form"
            name="fieldwork-inquiry"
            method="POST"
            action="/"
            netlify
            data-netlify="true"
            data-netlify-honeypot="websiteHoneyPot"
            onSubmit={submitInquiry}
            noValidate
          >
            <input type="hidden" name="form-name" value="fieldwork-inquiry" />
            <div className="agency-form__grid">
              <label>
                <span>Name *</span>
                <input name="name" value={inquiry.name} onChange={updateInquiry} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "name-error" : undefined} />
                {errors.name && <small id="name-error">{errors.name}</small>}
              </label>
              <label>
                <span>Email *</span>
                <input type="email" name="email" value={inquiry.email} onChange={updateInquiry} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-error" : undefined} />
                {errors.email && <small id="email-error">{errors.email}</small>}
              </label>
              <label>
                <span>Company or business</span>
                <input name="company" value={inquiry.company} onChange={updateInquiry} />
              </label>
              <label>
                <span>Website URL</span>
                <input type="url" name="website" value={inquiry.website} onChange={updateInquiry} />
              </label>
              <label>
                <span>Project type *</span>
                <select name="projectType" value={inquiry.projectType} onChange={updateInquiry} aria-invalid={Boolean(errors.projectType)} aria-describedby={errors.projectType ? "type-error" : undefined}>
                  <option value="">Select a service</option>
                  <option>New website</option>
                  <option>Website redesign</option>
                  <option>E-commerce</option>
                  <option>Interactive experience</option>
                  <option>3D development</option>
                  <option>Website optimization</option>
                  <option>Other</option>
                </select>
                {errors.projectType && <small id="type-error">{errors.projectType}</small>}
              </label>
              <label>
                <span>Estimated budget</span>
                <select name="budget" value={inquiry.budget} onChange={updateInquiry}>
                  <option value="">Choose a range</option>
                  <option>To be determined</option>
                  <option>Starter scope</option>
                  <option>Mid-range scope</option>
                  <option>Advanced scope</option>
                </select>
              </label>
              <label className="agency-form__description">
                <span>Project description *</span>
                <textarea name="description" rows="5" value={inquiry.description} onChange={updateInquiry} aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? "description-error" : undefined} />
                {errors.description && <small id="description-error">{errors.description}</small>}
              </label>
              <label className="agency-form__honeypot" aria-hidden="true">
                <span>Leave this field empty</span>
                <input
                  tabIndex="-1"
                  autoComplete="off"
                  name="websiteHoneyPot"
                  value={inquiry.websiteHoneyPot}
                  onChange={updateInquiry}
                />
              </label>
            </div>
            {submitStatus === "error" && (
              <p className="agency-form__error" role="alert">The inquiry could not be sent. Please try again or email teejay.abdallah03@outlook.com.</p>
            )}
            <button className="agency-form__submit" type="submit" disabled={submitStatus === "loading"}>
              {submitStatus === "loading" ? "Sending inquiry…" : "Send inquiry"}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </form>
        )}
      </section>

      <section className="agency-closing" aria-labelledby="closing-heading">
        <span className="agency-kicker">Start a conversation</span>
        <h2 id="closing-heading">Have something in mind?</h2>
        <p>Let&apos;s build something worth experiencing.</p>
        <a href="#contact">
          Start a project
          <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </section>

      <footer className="agency-footer">
        <a className="agency-footer__brand" href="#top">FIELDWORK<span>.</span></a>
        <p>Independent design and development for distinctive digital experiences.</p>
        <nav aria-label="Footer navigation">
          <a href="#work">Work</a>
          <a href="#services">Services</a>
          <a href="#about">About</a>
          <a href="#contact">Contact</a>
        </nav>
        <span>© 2026 FIELDWORK</span>
      </footer>
    </div>
  );
}
