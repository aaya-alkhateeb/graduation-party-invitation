const activeAnimations = new Set();
const feedbackTimers = new WeakMap();

function prefersReducedMotion() {
  return typeof window !== "undefined"
    && typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function playMotion(element, keyframes, options) {
  if (
    !element
    || prefersReducedMotion()
    || typeof element.animate !== "function"
    || (typeof document !== "undefined" && document.hidden)
  ) return null;

  const animation = element.animate(keyframes, options);
  activeAnimations.add(animation);
  const release = () => activeAnimations.delete(animation);
  animation.addEventListener("finish", release, { once: true });
  animation.addEventListener("cancel", release, { once: true });
  return animation;
}

export function animateCountChange(element) {
  if (!element?.closest(".is-motion-active")) return;
  element.getAnimations?.().forEach((animation) => animation.cancel());
  playMotion(
    element,
    [
      { opacity: 0.55, transform: "translate3d(0, -0.18rem, 0)" },
      { opacity: 1, transform: "translate3d(0, 0, 0)" },
    ],
    { duration: 220, easing: "cubic-bezier(0.22, 0.61, 0.36, 1)" },
  );
}

export function announceMotionFeedback(element, type = "success") {
  if (!element) return;

  const previous = feedbackTimers.get(element);
  if (previous) {
    cancelAnimationFrame(previous.frameId);
    window.clearTimeout(previous.timeoutId);
  }

  element.classList.remove("motion-feedback", "motion-feedback--error");
  if (type === "error") element.classList.add("motion-feedback--error");
  const state = { frameId: 0, timeoutId: 0 };
  state.frameId = requestAnimationFrame(() => {
    element.classList.add("motion-feedback");
    state.timeoutId = window.setTimeout(() => {
      element.classList.remove("motion-feedback", "motion-feedback--error");
      feedbackTimers.delete(element);
    }, 300);
  });
  feedbackTimers.set(element, state);
}

const revealPlan = [
  [".graduates-section", ".section-heading > *, .graduate-story"],
  [".event-section", ".event-section__heading, .event-detail"],
  [".countdown-section", ".eyebrow, .section-title, .section-note, .countdown-grid, .invitation-actions"],
  [".location-section", ".location-section__copy > *, .location-card"],
  [".rsvp", ":scope > .eyebrow, :scope > .section-title, :scope > #rsvp-help, :scope > .rsvp-form"],
  [".site-footer", ":scope > *"],
];

function prepareRevealTargets() {
  const targets = [];

  revealPlan.forEach(([rootSelector, itemSelector]) => {
    const section = document.querySelector(rootSelector);
    if (!section) return;

    [...section.querySelectorAll(itemSelector)].forEach((element, index) => {
      element.classList.add("motion-reveal");
      element.style.setProperty("--motion-delay", `${Math.min(index, 3) * 60}ms`);
      targets.push(element);
    });
  });

  document.querySelectorAll("[data-motion-stroke]").forEach((element) => {
    element.classList.add("motion-reveal");
    if (element.closest(".hero")) return;
    if (!targets.includes(element)) targets.push(element);
  });

  return targets;
}

function isInitiallyVisible(element) {
  const rect = element.getBoundingClientRect();
  return rect.bottom >= 0 && rect.top <= window.innerHeight * 0.92;
}

export function initMotion() {
  const root = document.documentElement;
  const openingScreen = document.querySelector("[data-opening-screen]");
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const revealTargets = prepareRevealTargets();
  const activityTargets = [
    ...document.querySelectorAll(
      ".hero, .graduates-section, .event-section, .countdown-section, .location-section, .site-footer",
    ),
  ];
  const parallaxTargets = [
    ...document.querySelectorAll(".location-card__corner"),
  ];
  let revealObserver = null;
  let activityObserver = null;
  let parallaxFrame = null;
  let motionLocked = false;

  document.querySelectorAll(".hero__sparkles, .site-footer__sparkles")
    .forEach((element) => element.classList.add("motion-sparkle"));
  parallaxTargets.forEach((element) => element.classList.add("motion-parallax"));

  const revealEverything = () => {
    revealTargets.forEach((element) => element.classList.add("is-revealed"));
    document.querySelectorAll("[data-motion-stroke]")
      .forEach((element) => element.classList.add("is-revealed"));
  };

  const clearParallax = () => {
    if (parallaxFrame !== null) cancelAnimationFrame(parallaxFrame);
    parallaxFrame = null;
    parallaxTargets.forEach((element) => element.style.removeProperty("--parallax-y"));
  };

  const updateParallax = () => {
    parallaxFrame = null;
    if (
      motionLocked
      || document.hidden
      || window.innerWidth < 768
      || motionQuery.matches
    ) {
      clearParallax();
      return;
    }

    const viewportCenter = window.innerHeight / 2;
    parallaxTargets.forEach((element) => {
      if (!element.closest(".is-motion-active")) {
        element.style.removeProperty("--parallax-y");
        return;
      }
      const rect = element.getBoundingClientRect();
      const elementCenter = rect.top + rect.height / 2;
      const normalized = Math.max(-1, Math.min(1, (elementCenter - viewportCenter) / viewportCenter));
      element.style.setProperty("--parallax-y", `${(normalized * -6).toFixed(2)}px`);
    });
  };

  const scheduleParallax = () => {
    if (window.innerWidth < 768 || motionLocked || motionQuery.matches || document.hidden) {
      clearParallax();
      return;
    }
    if (parallaxFrame === null) parallaxFrame = requestAnimationFrame(updateParallax);
  };

  const revealHero = () => {
    document.querySelectorAll(".hero [data-motion-stroke]")
      .forEach((element) => element.classList.add("is-revealed"));
    requestAnimationFrame(() => root.classList.add("hero-ready"));
  };

  const hideOpening = () => {
    if (openingScreen) openingScreen.hidden = true;
    root.classList.remove("show-opening");
  };

  const setupObservers = () => {
    if (motionQuery.matches || motionLocked || typeof IntersectionObserver !== "function") {
      revealEverything();
      return false;
    }

    try {
      revealTargets.filter(isInitiallyVisible)
        .forEach((element) => element.classList.add("is-revealed"));

      revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-revealed");
          observer.unobserve(entry.target);
        });
      }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });

      activityObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          entry.target.classList.toggle("is-motion-active", entry.isIntersecting);
        });
        scheduleParallax();
      }, { threshold: 0.01, rootMargin: "0px" });

      root.classList.add("motion-enabled");
      revealTargets.filter((element) => !element.classList.contains("is-revealed"))
        .forEach((element) => revealObserver.observe(element));
      activityTargets.forEach((element) => activityObserver.observe(element));
      return true;
    } catch {
      revealObserver?.disconnect();
      activityObserver?.disconnect();
      revealObserver = null;
      activityObserver = null;
      root.classList.remove("motion-enabled");
      revealEverything();
      return false;
    }
  };

  const disableMotionForSession = () => {
    motionLocked = true;
    root.classList.remove("motion-enabled", "show-opening");
    revealObserver?.disconnect();
    activityObserver?.disconnect();
    revealEverything();
    clearParallax();
    activeAnimations.forEach((animation) => animation.cancel());
    hideOpening();
  };

  const shouldShowOpening = root.classList.contains("show-opening") && !motionQuery.matches;
  setupObservers();

  if (!openingScreen || !shouldShowOpening) {
    hideOpening();
    revealHero();
  } else {
    /* Reveal the Hero behind the short overlay so the intro does not delay LCP work. */
    revealHero();
    window.setTimeout(() => openingScreen.classList.add("is-leaving"), 420);
    window.setTimeout(() => {
      hideOpening();
      try {
        window.localStorage.setItem("graduation-invitation:intro-seen", "true");
      } catch {
        /* Storage is optional; the invitation remains fully usable. */
      }
    }, 600);
  }

  const onVisibilityChange = () => {
    root.classList.toggle("page-hidden", document.hidden);
    if (document.hidden) {
      if (parallaxFrame !== null) cancelAnimationFrame(parallaxFrame);
      parallaxFrame = null;
      activeAnimations.forEach((animation) => animation.cancel());
    } else {
      scheduleParallax();
    }
  };

  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("scroll", scheduleParallax, { passive: true });
  window.addEventListener("resize", scheduleParallax, { passive: true });
  motionQuery.addEventListener?.("change", (event) => {
    if (event.matches) disableMotionForSession();
  });
}
