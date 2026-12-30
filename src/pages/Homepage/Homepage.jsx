import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Image as ImageIcon,
  MapPin,
  Menu,
  Minus,
  ShieldCheck,
  Smartphone,
  Star,
  Users,
  X,
  BadgeCheck,
  CircleDollarSign,
  SlidersHorizontal,
  Flame,
} from "lucide-react";
import logo from "../../assets/images/gx-logo.png";
import {
  getHomepage,
  getHomepageCities,
  getHomepageSocial,
  getHomepageFeatured,
  submitHomepageEnquiry,
} from "../../services/homepageServices";
import styles from "./homepage.module.css";
import defaultHomepageContent from "./defaultHomepageContent.json";
import heroPhone from "./assets/hero-phone.png";
import aboutRitual from "./assets/about-ritual.png";
import downloadPhone from "./assets/download-phone.png";
import panditJi from "./assets/pandit-ji.png";
import pindDaan from "./assets/pind-daan.png";
import asthiPackage from "./assets/asthi-visarjan-package.png";
import googlePlay from "./assets/google-play.png";
import appStore from "./assets/app-store.png";
import benefitVerified from "./assets/benefit-verified.svg";
import benefitPricing from "./assets/benefit-pricing.svg";
import benefitCustomize from "./assets/benefit-customize.svg";
import statTemple from "./assets/stat-temple.svg";
import statRitual from "./assets/stat-ritual.svg";
import statUsers from "./assets/stat-users.svg";
import statShield from "./assets/stat-shield.svg";
import packageCheck from "./assets/package-check.svg";
import sacredCitiesMap from "./assets/sacred-cities-map.png";
import cityMarker from "./assets/city-marker.png";
import cityPin from "./assets/city-pin.svg";
import familyTreeArtwork from "./assets/family-tree.png";
import testimonialQuote from "./assets/testimonial-quote.svg";
import faqArtwork from "./assets/faq-phone.png";
import faqPlus from "./assets/faq-plus.svg";
import footerLogo from "./assets/footer-logo.svg";

// Only the supplied, matching design assets are used for empty API image fields.
// A URL provided by the API always takes precedence.
const normalize = (value = "") =>
  value.toLowerCase().trim().replace(/[–—]/g, "-").replace(/\s+/g, " ");
const serviceArtwork = {
  "pandit ji": panditJi,
  "pind-daan vidhi": pindDaan,
  havan: pindDaan, // The Figma reference intentionally uses this same photo.
};
const packageArtwork = { "asthi visarjan & pind daan seva": asthiPackage };
const benefitArtwork = {
  verified: benefitVerified,
  pricing: benefitPricing,
  customize: benefitCustomize,
};
const statArtwork = {
  temple: statTemple,
  ritual: statRitual,
  users: statUsers,
  shield: statShield,
};

const icons = {
  verified: BadgeCheck,
  clock: Clock,
  shield: ShieldCheck,
  users: Users,
  location: MapPin,
  temple: BadgeCheck,
  pricing: CircleDollarSign,
  customize: SlidersHorizontal,
  ritual: Flame,
};
const EMPTY_FORM = { firstName: "", lastName: "", email: "", message: "" };

function Action({ action, variant = "" }) {
  if (!action?.label) return null;
  const className = [styles.button, variant].filter(Boolean).join(" ");
  return action.href ? (
    <a className={className} href={action.href}>
      {action.label}
    </a>
  ) : (
    <span className={className} aria-disabled="true">
      {action.label}
    </span>
  );
}

function Logo({ data, fallback = logo }) {
  return (
    <a className={styles.logo} href="#home" aria-label={data.logoAlt}>
      <img
        src={data.logoUrl || fallback}
        alt={data.logoAlt}
        onError={(event) => {
          if (event.currentTarget.src !== new URL(fallback, window.location.href).href)
            event.currentTarget.src = fallback;
        }}
      />
    </a>
  );
}

function Media({
  src,
  alt,
  className = "",
  phone = false,
  eager = false,
  reveal,
  slideMotion = false,
}) {
  const [failedUrl, setFailedUrl] = useState(null);
  const hasImage = Boolean(src && src !== failedUrl);
  return (
    <div
      data-reveal={reveal}
      data-slide-motion={slideMotion ? "" : undefined}
      className={[
        styles.media,
        className,
        !hasImage && styles.placeholder,
        !hasImage && phone && styles.phoneMedia,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {hasImage ? (
        <img
          src={src}
          alt={alt}
          loading={eager ? "eager" : "lazy"}
          onError={() => setFailedUrl(src)}
        />
      ) : phone ? (
        <div className={styles.phoneMock} role="img" aria-label={alt + " (image placeholder)"}>
          <div className={styles.phoneNotch} />
          <div className={styles.phoneTop}>
            <span>Garunx</span>
            <Menu size={18} />
          </div>
          <div className={styles.phoneHero}>
            <ImageIcon size={30} />
          </div>
          <div className={styles.phoneTiles}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i}>
                <ImageIcon size={18} />
              </div>
            ))}
          </div>
          <div className={styles.phoneLine} />
          <div className={styles.phoneLine} />
          <div className={styles.phonePreview}>
            <ImageIcon size={22} />
          </div>
          <div className={styles.phoneBottom}>
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
      ) : (
        <div
          className={styles.placeholderContent}
          role="img"
          aria-label={alt + " (image placeholder)"}
        >
          <ImageIcon aria-hidden="true" />
          <span>{alt}</span>
        </div>
      )}
    </div>
  );
}

function Heading({ section, centered = false, inline = false, light = false }) {
  return (
    <div
      data-reveal="up"
      className={[styles.heading, centered && styles.centered, light && styles.lightHeading]
        .filter(Boolean)
        .join(" ")}
    >
      {section.eyebrow && <div className={styles.eyebrow}>{section.eyebrow}</div>}
      <h2>
        {section.title}
        {inline ? " " : null}
        <em className={inline ? styles.inlineAccent : ""}>{section.accent}</em>
      </h2>
      {section.description && <p>{section.description}</p>}
    </div>
  );
}

// All slider indices refer to actual API records (or actual groups of records).
function carouselKey(event, index, count, select) {
  if (count < 2 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return false;
  const next = {
    ArrowLeft: (index + count - 1) % count,
    ArrowRight: (index + 1) % count,
    Home: 0,
    End: count - 1,
  }[event.key];
  if (next === undefined) return false;
  event.preventDefault();
  select(next, event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : undefined);
  return true;
}

function useCarousel(count, label) {
  const [page, setPage] = useState(0);
  const index = Math.min(page, Math.max(count - 1, 0));
  const track = useRef(null);
  const previousIndex = useRef(index);
  const motionDirection = useRef(1);
  const gesture = useRef(null);
  const suppressClick = useRef(false);
  const wheel = useRef({ last: 0, distance: 0, advanced: false });
  const select = (next, direction) => {
    if (count > 0) {
      motionDirection.current = direction ?? (next >= index ? 1 : -1);
      setPage((next + count) % count);
    }
  };
  // Animate changed content, not the gesture surface, so focus and pointer capture
  // remain intact. No dependency and no mandatory animation for reduced motion.
  useLayoutEffect(() => {
    if (previousIndex.current === index) return;
    previousIndex.current = index;
    if (!track.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animations = [];
    const distance = 14 * motionDirection.current;
    track.current.querySelectorAll("[data-slide-motion]").forEach((node) => {
      if (typeof node.animate !== "function") return;
      animations.push(
        node.animate(
          [
            { opacity: 0.78, translate: distance + "px 0" },
            { opacity: 1, translate: "0 0" },
          ],
          { duration: 280, easing: "cubic-bezier(.2,.75,.25,1)" },
        ),
      );
    });
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const stop = () => {
      if (preference.matches) animations.forEach((animation) => animation.cancel());
    };
    preference.addEventListener?.("change", stop);
    return () => {
      preference.removeEventListener?.("change", stop);
      animations.forEach((animation) => animation.cancel());
    };
  }, [index]);
  // Use pointer events for touch and mouse dragging. Vertical page scrolling and
  // ordinary links/buttons remain available; a recognised swipe never books a service.
  const surface = {
    ref: track,
    role: "region",
    "aria-roledescription": "carousel",
    "aria-label": label,
    tabIndex: count > 1 ? 0 : undefined,
    "data-carousel": count > 1 ? "interactive" : "static",
    onKeyDown: (event) => {
      if (event.target === event.currentTarget) carouselKey(event, index, count, select);
    },
    onPointerDown: (event) => {
      suppressClick.current = false;
      if (
        count < 2 ||
        !event.isPrimary ||
        event.button !== 0 ||
        event.target.closest("[data-carousel-pager]")
      )
        return;
      gesture.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        dragging: false,
      };
    },
    onPointerMove: (event) => {
      const start = gesture.current;
      if (!start || start.id !== event.pointerId) return;
      const dx = event.clientX - start.x,
        dy = event.clientY - start.y;
      if (!start.dragging && Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
        gesture.current = null;
        return;
      }
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        start.dragging = true;
        suppressClick.current = true;
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.setPointerCapture(event.pointerId);
        }
        if (event.cancelable) event.preventDefault();
      }
    },
    onPointerUp: (event) => {
      const start = gesture.current;
      if (!start || start.id !== event.pointerId) return;
      gesture.current = null;
      const dx = event.clientX - start.x,
        dy = event.clientY - start.y;
      if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        suppressClick.current = true;
        select(index + (dx < 0 ? 1 : -1));
      }
    },
    onWheel: (event) => {
      // Horizontal trackpad gestures advance once; never hijack vertical scrolling.
      if (count < 2 || event.ctrlKey || event.target.closest("[data-carousel-pager]")) return;
      const dx =
        event.shiftKey && Math.abs(event.deltaX) < Math.abs(event.deltaY)
          ? event.deltaY
          : event.deltaX;
      if (!event.shiftKey && Math.abs(dx) <= Math.abs(event.deltaY)) return;
      const now = Date.now();
      if (now - wheel.current.last > 180)
        wheel.current = { last: now, distance: 0, advanced: false };
      wheel.current.last = now;
      if (wheel.current.advanced) return;
      wheel.current.distance +=
        dx *
        (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? event.currentTarget.clientWidth : 1);
      if (Math.abs(wheel.current.distance) >= 45) {
        wheel.current.advanced = true;
        select(index + (wheel.current.distance > 0 ? 1 : -1));
      }
    },
    onPointerCancel: () => {
      gesture.current = null;
    },
    onLostPointerCapture: (event) => {
      // Touch initially captures the child element; only clear when the
      // carousel itself loses capture, not when capture transfers from that child.
      if (event.target === event.currentTarget) gesture.current = null;
    },
    onDragStart: (event) => {
      if (count > 1) event.preventDefault();
    },
    onClickCapture: (event) => {
      if (event.detail > 0 && suppressClick.current) {
        suppressClick.current = false;
        event.preventDefault();
        event.stopPropagation();
      }
    },
  };
  return { index, select, surface, track };
}

function Pager({ count, active, onChange, label, dotsOnly = false }) {
  if (count === 0) return null;
  const className = [styles.pager, dotsOnly && styles.figmaPager].filter(Boolean).join(" ");
  // A single record still gets its Figma indicator, but no pretend navigation.
  if (count === 1)
    return (
      <div className={className} aria-label={label} data-carousel-pager="">
        <span
          role="img"
          aria-label="Slide 1 of 1"
          className={`${styles.dot} ${styles.activeDot} ${styles.singleDot}`}
        />
      </div>
    );
  return (
    <div
      className={className}
      role="group"
      aria-label={label}
      data-carousel-pager=""
      onKeyDown={(event) =>
        carouselKey(event, active, count, (next, direction) => {
          onChange(next, direction);
          event.currentTarget.querySelector(`[data-slide-dot="${next}"]`)?.focus();
        })
      }
    >
      {!dotsOnly && (
        <button type="button" onClick={() => onChange(active - 1, -1)} aria-label="Previous">
          <ChevronLeft size={18} />
        </button>
      )}
      {Array.from({ length: count }, (_, i) => (
        <button
          type="button"
          key={i}
          data-slide-dot={i}
          onClick={() => onChange(i)}
          aria-label={`Go to slide ${i + 1}`}
          aria-current={i === active ? "true" : undefined}
          className={[styles.dot, i === active && styles.activeDot].filter(Boolean).join(" ")}
        />
      ))}
      {!dotsOnly && (
        <button type="button" onClick={() => onChange(active + 1, 1)} aria-label="Next">
          <ChevronRight size={18} />
        </button>
      )}
    </div>
  );
}

function Header({ data }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className={styles.header}>
      <div className={`${styles.container} ${styles.headerInner}`}>
        <Logo data={data} />
        <button
          className={styles.menuToggle}
          type="button"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="homepage-nav"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X /> : <Menu />}
        </button>
        <nav
          className={`${styles.nav} ${menuOpen ? styles.navOpen : ""}`}
          id="homepage-nav"
          aria-label="Main navigation"
        >
          {data.links.map((link, i) => (
            <a key={i} href={link.href || undefined} onClick={() => setMenuOpen(false)}>
              {link.label}
            </a>
          ))}
        </nav>
        <div className={styles.headerAction}>
          <Action action={data.action} />
        </div>
      </div>
    </header>
  );
}

function Hero({ data }) {
  return (
    <section className={styles.hero} aria-labelledby="homepage-title">
      <div className={`${styles.container} ${styles.heroInner}`}>
        <div className={styles.heroText}>
          <div className={styles.heroEyebrow}>
            <span className={styles.heroSparkle} aria-hidden="true">
              ✦
            </span>
            {data.eyebrow}
          </div>
          <h1 id="homepage-title">{data.title}</h1>
          <h2>
            <em>{data.accent}</em> {data.subtitle}
          </h2>
          <p>{data.description}</p>
          <div className={styles.heroActions}>
            <Action action={data.primaryAction} />
            <Action action={data.secondaryAction} variant={styles.textButton} />
          </div>
        </div>
        <Media
          src={data.imageUrl || heroPhone}
          alt={data.imageAlt}
          phone
          eager
          className={styles.heroMedia}
        />
      </div>
      <div className={styles.benefitBar}>
        <div className={`${styles.container} ${styles.benefits}`}>
          {data.benefits.map((item, i) => {
            const Icon = icons[item.icon] || Check;
            return (
              <div key={i}>
                {benefitArtwork[item.icon] ? (
                  <img
                    className={styles.benefitIcon}
                    src={benefitArtwork[item.icon]}
                    alt=""
                    aria-hidden="true"
                  />
                ) : (
                  <Icon aria-hidden="true" />
                )}
                <span>{item.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function About({ data }) {
  return (
    <section id="about" className={`${styles.container} ${styles.about} ${styles.split}`}>
      <Media
        src={data.imageUrl || aboutRitual}
        alt={data.imageAlt}
        reveal="up"
        className={[styles.aboutMedia, !data.imageUrl && styles.aboutArtwork]
          .filter(Boolean)
          .join(" ")}
      />
      <Heading section={data} />
    </section>
  );
}

function StepsAndDownload({ steps, stats, download }) {
  return (
    <>
      <section id="how-it-works" className={`${styles.container} ${styles.steps}`}>
        <Heading section={steps} inline />
        <div className={styles.stepsGrid}>
          {steps.items.map((item, i) => (
            <article
              key={i}
              className={styles.step}
              data-reveal="up"
              style={{ "--reveal-delay": Math.min(i % 3, 2) * 65 + "ms" }}
            >
              <span className={styles.stepNumber}>{String(i + 1).padStart(2, "0")}</span>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </section>
      <section className={styles.blueBlock} id="download">
        <div className={styles.container}>
          <div className={styles.stats}>
            {stats.map((item, i) => {
              const Icon = icons[item.icon] || Check;
              return (
                <article
                  key={i}
                  className={styles.stat}
                  data-reveal="up"
                  style={{ "--reveal-delay": Math.min(i, 3) * 65 + "ms" }}
                >
                  {statArtwork[item.icon] ? (
                    <img
                      className={styles.statIcon}
                      src={statArtwork[item.icon]}
                      alt=""
                      aria-hidden="true"
                    />
                  ) : (
                    <Icon aria-hidden="true" />
                  )}
                  <strong>{item.value}</strong>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </article>
              );
            })}
          </div>
          <div className={`${styles.download} ${styles.split}`}>
            <Media
              src={download.imageUrl || downloadPhone}
              alt={download.imageAlt}
              phone
              reveal="up"
              className={styles.downloadMedia}
            />
            <div>
              <Heading section={download} light />
              <div className={styles.stores}>
                {download.stores.map((store, i) => {
                  const storeArt =
                    normalize(store.label) === "google play" &&
                    normalize(store.caption) === "get it on"
                      ? googlePlay
                      : normalize(store.label) === "app store" &&
                          normalize(store.caption) === "download on the"
                        ? appStore
                        : null;
                  const contents = storeArt ? (
                    <img src={storeArt} alt={store.label} />
                  ) : (
                    <>
                      <Smartphone aria-hidden="true" />
                      <span>
                        <small>{store.caption}</small>
                        <strong>{store.label}</strong>
                      </span>
                    </>
                  );
                  const storeClass = [styles.store, storeArt && styles.storeArtwork]
                    .filter(Boolean)
                    .join(" ");
                  return store.href ? (
                    <a key={i} href={store.href} className={storeClass}>
                      {contents}
                    </a>
                  ) : (
                    <span key={i} className={storeClass} aria-disabled="true">
                      {contents}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function Services({ data, featured }) {
  const serviceCount = data.items.length;
  const service = useCarousel(serviceCount, "Services carousel");
  const packages = useCarousel(featured.items.length, "Featured packages carousel");
  const serviceTrack = service.track;
  // Rotate actual items to keep the next card visible at the right edge, just as
  // in Figma. No duplicated records, blank slides or non-working desktop dots.
  const visibleServices = Array.from({ length: Math.min(serviceCount, 4) }, (_, i) => {
    const index = (service.index + i) % serviceCount;
    return { item: data.items[index], index };
  });
  const item = featured.items[packages.index];
  return (
    <section id="services" className={`${styles.container} ${styles.services}`}>
      <Heading section={data} centered />
      {data.subheading && <h3 className={styles.subheading}>{data.subheading}</h3>}
      {serviceCount > 0 && (
        <div
          className={styles.serviceGrid}
          data-reveal="up"
          {...service.surface}
          onFocusCapture={(event) => {
            // If a partially visible card's action is reached by keyboard, make
            // that card the leading slide instead of focusing a clipped link.
            const card = event.target.closest("[data-service-index]");
            if (!card || !serviceTrack.current) return;
            const trackBounds = serviceTrack.current.getBoundingClientRect();
            const targetBounds = event.target.getBoundingClientRect();
            if (
              targetBounds.right > trackBounds.right + 1 ||
              targetBounds.left < trackBounds.left - 1
            ) {
              const index = Number(card.dataset.serviceIndex);
              service.select(index);
              requestAnimationFrame(() =>
                serviceTrack.current
                  ?.querySelector(`[data-service-index="${index}"] a`)
                  ?.focus({ preventScroll: true }),
              );
            }
          }}
        >
          {visibleServices.map(({ item: entry, index }) => (
            <article
              key={entry.id || index}
              data-service-index={index}
              data-slide-motion=""
              className={styles.serviceCard}
            >
              <Media
                src={entry.imageUrl || serviceArtwork[normalize(entry.title)]}
                alt={entry.imageAlt}
                className={[
                  styles.serviceMedia,
                  !entry.imageUrl && normalize(entry.title) === "pandit ji" && styles.panditArtwork,
                ]
                  .filter(Boolean)
                  .join(" ")}
              />
              <div className={styles.serviceBody}>
                <h3>{entry.title}</h3>
                <p>{entry.description}</p>
                <Action action={entry.action} />
              </div>
            </article>
          ))}
        </div>
      )}
      <Pager
        count={serviceCount}
        active={service.index}
        onChange={service.select}
        label="Service pages"
        dotsOnly
      />
      {item && (
        <div className={styles.featured} id="featured-packages">
          <div className={styles.featuredLabel}>{featured.eyebrow}</div>
          <article className={styles.featuredCard} data-reveal="up" {...packages.surface}>
            <Media
              key={`package-image-${packages.index}`}
              src={item.imageUrl || packageArtwork[normalize(item.title)]}
              alt={item.imageAlt}
              className={styles.featuredMedia}
              slideMotion
            />
            <div className={styles.featuredBody}>
              <div key={packages.index} className={styles.slideContent} data-slide-motion="">
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <ul>
                  {item.highlights.map((highlight, i) => (
                    <li key={i}>
                      <img
                        className={styles.packageCheck}
                        src={packageCheck}
                        alt=""
                        aria-hidden="true"
                      />
                      {highlight}
                    </li>
                  ))}
                </ul>
                <Action action={item.action} variant={styles.whiteButton} />
              </div>
              <Pager
                count={featured.items.length}
                active={packages.index}
                onChange={packages.select}
                label="Featured package slides"
                dotsOnly
              />
            </div>
          </article>
        </div>
      )}
    </section>
  );
}

function Locations({ data }) {
  const pageCount = Math.ceil(data.items.length / 4);
  const { index, select, surface } = useCarousel(pageCount, "Sacred cities carousel");
  return (
    <section id="locations" className={`${styles.container} ${styles.locations}`}>
      <Heading section={data} centered />
      <div className={styles.locationGrid}>
        <Media
          src={data.mapImageUrl || sacredCitiesMap}
          alt={data.mapImageAlt}
          reveal="up"
          className={[styles.mapMedia, !data.mapImageUrl && styles.mapArtwork]
            .filter(Boolean)
            .join(" ")}
        />
        <div className={styles.locationList}>
          <div className={styles.locationCards} data-reveal="up" {...surface}>
            {data.items.slice(index * 4, index * 4 + 4).map((item, i) => (
              <article key={`${index}-${i}`} data-slide-motion="">
                <div className={styles.cityContent}>
                  <div className={styles.cityTitle}>
                    <img className={styles.cityPin} src={cityPin} alt="" aria-hidden="true" />
                    <h3>{item.title}</h3>
                  </div>
                  <p>{item.description}</p>
                  <div className={styles.tags}>
                    {item.tags.map((tag, j) => (
                      <span key={j}>{tag}</span>
                    ))}
                  </div>
                </div>
                {item.imageUrl ? (
                  <Media src={item.imageUrl} alt={item.imageAlt} className={styles.cityMedia} />
                ) : (
                  <img className={styles.cityMarker} src={cityMarker} alt="" aria-hidden="true" />
                )}
                <Action action={item.action} />
              </article>
            ))}
          </div>
          <Pager
            count={pageCount}
            active={index}
            onChange={select}
            label="Location pages"
            dotsOnly
          />
        </div>
      </div>
    </section>
  );
}

function PackageEnquiry({ data }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState(null);
  const update = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));
  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setNotice(null);
    try {
      await submitHomepageEnquiry(
        Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()])),
      );
      setForm(EMPTY_FORM);
      setNotice({ success: true, text: data.successMessage });
    } catch (error) {
      setNotice({
        success: false,
        text: error.response?.data?.message || "Unable to submit right now. Please try again.",
      });
    } finally {
      setPending(false);
    }
  }
  return (
    <section id="package" className={styles.packageSection}>
      <div className={`${styles.container} ${styles.packageInner}`}>
        <div className={styles.packageCopy}>
          <Heading section={data} light />
          {data.benefit && (
            <p className={styles.packageBenefit}>
              <img className={styles.packageCheck} src={packageCheck} alt="" aria-hidden="true" />
              {data.benefit}
            </p>
          )}
        </div>
        <form onSubmit={submit} className={styles.enquiryForm} data-reveal="up">
          {data.contactEyebrow && (
            <div className={styles.contactEyebrow}>{data.contactEyebrow}</div>
          )}
          <h3>{data.formTitle}</h3>
          <div className={styles.formRow}>
            <label>
              <span className={styles.fieldLabel}>{data.fields.firstName || "First Name"}</span>
              <input
                aria-label={data.fields.firstName || "First Name"}
                placeholder={data.fields.firstName || "First Name"}
                autoComplete="given-name"
                required
                minLength={1}
                maxLength={50}
                value={form.firstName}
                onChange={update("firstName")}
              />
            </label>
            <label>
              <span className={styles.fieldLabel}>{data.fields.lastName || "Last Name"}</span>
              <input
                aria-label={data.fields.lastName || "Last Name"}
                placeholder={data.fields.lastName || "Last Name"}
                autoComplete="family-name"
                required
                minLength={1}
                maxLength={49}
                value={form.lastName}
                onChange={update("lastName")}
              />
            </label>
          </div>
          <label>
            <span className={styles.fieldLabel}>{data.fields.email}</span>
            <input
              aria-label={data.fields.email}
              placeholder={data.fields.email}
              autoComplete="email"
              type="email"
              required
              maxLength={254}
              value={form.email}
              onChange={update("email")}
            />
          </label>
          <label>
            <span className={styles.fieldLabel}>{data.fields.details}</span>
            <textarea
              aria-label={data.fields.details}
              placeholder={data.fields.details}
              required
              minLength={5}
              maxLength={2000}
              rows={3}
              value={form.message}
              onChange={update("message")}
            />
          </label>
          <button className={styles.button} disabled={pending} type="submit">
            {pending ? data.submittingLabel : data.submitLabel}
          </button>
          {notice && (
            <p
              className={notice.success ? styles.success : styles.error}
              role={notice.success ? "status" : "alert"}
            >
              {notice.text}
            </p>
          )}
        </form>
      </div>
    </section>
  );
}

function FamilyTree({ data }) {
  return (
    <section
      id="family-tree"
      className={`${styles.container} ${styles.familyTree} ${styles.split}`}
    >
      <div>
        <Heading section={data} />
        <Action action={data.action} />
      </div>
      <Media
        src={data.imageUrl || familyTreeArtwork}
        alt={data.imageAlt}
        phone
        reveal="up"
        className={styles.familyMedia}
      />
    </section>
  );
}

function ReviewCard({ item }) {
  const rating = Math.max(0, Math.min(5, Math.floor(Number(item.rating) || 0)));
  return (
    <article className={styles.reviewCard}>
      <div className={styles.reviewTop}>
        <img className={styles.quoteArtwork} src={testimonialQuote} alt="" aria-hidden="true" />
        {rating > 0 && (
          <div role="img" aria-label={`${rating} out of 5 stars`}>
            {Array.from({ length: rating }, (_, i) => (
              <Star key={i} size={16} fill="currentColor" aria-hidden="true" />
            ))}
          </div>
        )}
      </div>
      <p>{item.quote}</p>
      <div className={styles.reviewer}>
        <Media src={item.imageUrl} alt={item.imageAlt} className={styles.avatar} />
        <div>
          <strong>{item.name}</strong>
          <small>{item.detail}</small>
        </div>
      </div>
    </article>
  );
}

function Testimonials({ data }) {
  const { index, select, surface } = useCarousel(data.items.length, "Testimonials carousel");
  const item = data.items[index];
  const previous =
    data.items.length > 1 ? data.items[(index + data.items.length - 1) % data.items.length] : null;
  return (
    <section id="testimonials" className={styles.testimonialSection}>
      <div className={styles.testimonialBackdrop} aria-hidden="true" />
      {item && (
        <div className={styles.reviewPeek} aria-hidden="true">
          {previous && <ReviewCard item={previous} />}
        </div>
      )}
      <div className={`${styles.container} ${styles.testimonials} ${styles.split}`}>
        {item && (
          <div className={styles.testimonialCarousel} data-reveal="up">
            <div {...surface}>
              <div data-slide-motion="">
                <ReviewCard key={index} item={item} />
              </div>
            </div>
            <Pager
              count={data.items.length}
              active={index}
              onChange={select}
              label="Testimonial slides"
              dotsOnly
            />
          </div>
        )}
        <Heading section={data} />
      </div>
    </section>
  );
}

function FAQ({ data }) {
  const [openIndex, setOpenIndex] = useState(null);
  return (
    <section id="faq" className={`${styles.container} ${styles.faq} ${styles.split}`}>
      <div>
        <Heading section={data} />
        <div className={styles.accordion} data-reveal="up">
          {data.items.map((item, i) => (
            <div key={i} className={styles.faqItem}>
              <button
                type="button"
                onClick={() => setOpenIndex(openIndex === i ? null : i)}
                aria-expanded={openIndex === i}
                aria-controls={`homepage-faq-${i}`}
              >
                <span>{item.question}</span>
                {openIndex === i ? (
                  <Minus size={18} aria-hidden="true" />
                ) : (
                  <img className={styles.faqPlus} src={faqPlus} alt="" aria-hidden="true" />
                )}
              </button>
              <div
                id={`homepage-faq-${i}`}
                className={styles.faqAnswer}
                aria-hidden={openIndex !== i}
                data-open={openIndex === i}
              >
                <div className={styles.faqAnswerInner}>
                  <p>{item.answer}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <Media
        src={data.imageUrl || faqArtwork}
        alt={data.imageAlt}
        phone
        reveal="up"
        className={styles.faqMedia}
      />
    </section>
  );
}

function Footer({ data }) {
  return (
    <footer id="footer" className={styles.footer}>
      <div className={`${styles.container} ${styles.footerInner}`}>
        <div>
          <Logo data={data} fallback={footerLogo} />
          <p>{data.tagline}</p>
        </div>
        <nav aria-label="Footer navigation">
          {data.links.map((link, i) => (
            <a key={i} href={link.href || undefined}>
              {link.label}
            </a>
          ))}
        </nav>
        <div className={styles.footerBottom}>
          <span>{data.copyright}</span>
          <nav aria-label="Legal links">
            {data.legalLinks.map((link, i) => (
              <a key={i} href={link.href || undefined}>
                {link.label}
              </a>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}

function useHomepageMotion(root, data) {
  useEffect(() => {
    if (!data || !root.current || !("IntersectionObserver" in window)) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (preference.matches) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.setAttribute("data-revealed", "");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.08 },
    );
    root.current
      .querySelectorAll("[data-reveal]:not([data-revealed])")
      .forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [root, data]);

  // Direct hash links must work even though the public API loads asynchronously.
  const ready = Boolean(data);
  useEffect(() => {
    if (!ready || !window.location.hash) return;
    let id;
    try {
      id = decodeURIComponent(window.location.hash.slice(1));
    } catch {
      return;
    }
    const target = document.getElementById(id);
    if (!target || !root.current?.contains(target)) return;
    const frame = requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
    return () => cancelAnimationFrame(frame);
  }, [ready, root]);
}

// Preserve local defaults for any unavailable or incomplete API section.
// API arrays replace defaults only when they contain records.
function mergeHomepageContent(fallback, incoming) {
  // Use bundled content for missing/unavailable data, not for explicit admin edits.
  if (incoming === null || incoming === undefined) return fallback;
  if (Array.isArray(fallback)) {
    return Array.isArray(incoming) ? incoming : fallback;
  }
  if (fallback && typeof fallback === "object" && !Array.isArray(fallback)) {
    if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) return fallback;
    return Object.fromEntries(
      Object.entries(fallback).map(([key, value]) => [
        key,
        mergeHomepageContent(value, incoming[key]),
      ]),
    );
  }
  return incoming;
}

export default function Homepage() {
  const query = useQuery({
    queryKey: ["public-homepage"],
    queryFn: ({ signal }) => getHomepage(signal),
    staleTime: 5 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const citiesQuery = useQuery({
    queryKey: ["public-homepage-cities"],
    queryFn: ({ signal }) => getHomepageCities(signal),
    staleTime: 5 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const socialQuery = useQuery({
    queryKey: ["public-homepage-social"],
    queryFn: ({ signal }) => getHomepageSocial(signal),
    staleTime: 5 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const featuredQuery = useQuery({
    queryKey: ["public-homepage-featured"],
    queryFn: ({ signal }) => getHomepageFeatured(signal),
    staleTime: 5 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const baseData = mergeHomepageContent(defaultHomepageContent, query.data?.content ?? query.data);
  const featuredData = featuredQuery.data;
  const serviceItems = featuredData?.services?.map((item) => ({
    title: item.name,
    description: item.shortDescription,
    imageUrl: item.thumbnailImage || item.bannerImage || "",
    imageAlt: item.name,
    action: { label: "Book Now", href: "#package" },
  }));
  const packageItems = featuredData?.packages?.map((item) => ({
    title: item.name,
    description: item.shortDescription,
    imageUrl: item.bannerImage || item.thumbnailImage || "",
    imageAlt: item.name,
    highlights: [],
    action: { label: "Book Now", href: "#package" },
  }));
  const data = {
    ...baseData,
    services: {
      ...baseData.services,
      items: serviceItems?.length ? serviceItems : baseData.services.items,
    },
    featured: {
      ...baseData.featured,
      items: packageItems?.length ? packageItems : baseData.featured.items,
    },
  };
  const testimonials = socialQuery.data?.testimonials?.length
    ? { ...data.testimonials, items: socialQuery.data.testimonials }
    : data.testimonials;
  const faq = socialQuery.data?.faq?.length
    ? { ...data.faq, items: socialQuery.data.faq }
    : data.faq;
  const locations = citiesQuery.data?.length
    ? { ...data.locations, items: citiesQuery.data }
    : data.locations;
  const pageRef = useRef(null);
  useHomepageMotion(pageRef, data);
  return (
    <div className={styles.page} id="home" ref={pageRef}>
      <Header data={data.header} />
      <main>
        <Hero data={data.hero} />
        <About data={data.about} />
        <StepsAndDownload steps={data.steps} stats={data.stats} download={data.download} />
        <Services data={data.services} featured={data.featured} />
        <Locations data={locations} />
        <PackageEnquiry data={data.package} />
        <FamilyTree data={data.familyTree} />
        <Testimonials data={testimonials} />
        <FAQ data={faq} />
      </main>
      <Footer data={data.footer} />
    </div>
  );
}
