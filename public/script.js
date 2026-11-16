const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
document.documentElement.classList.add("motion-ready");

let introEndCallbacks = [];
const onIntroEnd = (callback) => {
  if (introEndCallbacks) introEndCallbacks.push(callback);
  else callback();
};
const finishIntroCallbacks = () => {
  const callbacks = introEndCallbacks;
  introEndCallbacks = null;
  callbacks.forEach((callback) => callback());
};

const intro = document.querySelector(".intro");
if (intro && document.documentElement.classList.contains("intro-pending")) {
  const pageParts = [...document.body.children].filter((element) => element !== intro && element.tagName !== "SCRIPT");
  pageParts.forEach((element) => { element.inert = true; });
  try { sessionStorage.setItem("intro-seen", "1"); } catch (error) {}

  let autoLeaveTimer;
  const leaveIntro = () => {
    if (intro.classList.contains("is-leaving")) return;
    window.clearTimeout(autoLeaveTimer);
    document.removeEventListener("keydown", onIntroKeydown);
    intro.classList.add("is-leaving");
    document.documentElement.classList.remove("intro-pending");
    pageParts.forEach((element) => { element.inert = false; });
    finishIntroCallbacks();
  };
  const onIntroKeydown = (event) => {
    if (event.key === "Escape") leaveIntro();
  };

  autoLeaveTimer = window.setTimeout(leaveIntro, 2800);
  intro.querySelector(".intro-skip").addEventListener("click", leaveIntro);
  document.addEventListener("keydown", onIntroKeydown);
  intro.addEventListener("animationend", (event) => {
    if (event.target === intro && event.animationName === "intro-leave") intro.remove();
  });
} else {
  if (intro) intro.remove();
  finishIntroCallbacks();
}

const header = document.querySelector(".site-header");
if (header) {
  let lastScrollY = Math.max(window.scrollY, 0);
  let scrollFrame;
  const directionThreshold = 4;

  const updateHeader = () => {
    const currentScrollY = Math.max(window.scrollY, 0);
    const scrollDelta = currentScrollY - lastScrollY;

    if (currentScrollY <= directionThreshold) {
      header.classList.remove("is-hidden");
      lastScrollY = currentScrollY;
    } else if (scrollDelta >= directionThreshold) {
      header.classList.add("is-hidden");
      lastScrollY = currentScrollY;
    } else if (scrollDelta <= -directionThreshold) {
      header.classList.remove("is-hidden");
      lastScrollY = currentScrollY;
    }

    scrollFrame = undefined;
  };

  window.addEventListener("scroll", () => {
    if (scrollFrame) return;
    scrollFrame = window.requestAnimationFrame(updateHeader);
  }, { passive: true });
}

const menuToggle = document.querySelector(".menu-toggle");
const menuShell = document.querySelector(".mobile-menu-shell");
const menuClose = document.querySelector(".menu-close");
const menuBackdrop = document.querySelector(".menu-backdrop");

if (menuToggle && menuShell && menuClose && menuBackdrop) {
  const mobileQuery = window.matchMedia("(max-width: 900px)");

  const closeMenu = (restoreFocus = true) => {
    menuShell.classList.remove("is-open");
    menuShell.setAttribute("aria-hidden", "true");
    menuToggle.setAttribute("aria-expanded", "false");
    document.body.classList.remove("menu-open");
    if (restoreFocus) menuToggle.focus();
  };

  const openMenu = () => {
    menuShell.classList.add("is-open");
    menuShell.setAttribute("aria-hidden", "false");
    menuToggle.setAttribute("aria-expanded", "true");
    document.body.classList.add("menu-open");
    menuClose.focus();
  };

  menuToggle.addEventListener("click", openMenu);
  menuClose.addEventListener("click", () => closeMenu());
  menuBackdrop.addEventListener("click", () => closeMenu());
  menuShell.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => closeMenu(false));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menuShell.classList.contains("is-open")) closeMenu();
  });

  mobileQuery.addEventListener("change", (event) => {
    if (!event.matches) closeMenu(false);
  });
}

const sectionIndicator = document.querySelector(".section-indicator");
const sectionIndicatorLinks = [...document.querySelectorAll(".section-indicator a")];
const indicatorSections = sectionIndicatorLinks
  .map((link) => document.getElementById(link.dataset.section))
  .filter(Boolean);

if (sectionIndicatorLinks.length && indicatorSections.length) {
  let indicatorFrame;

  const updateSectionIndicator = () => {
    const marker = window.scrollY + window.innerHeight * 0.45;
    let activeSection = indicatorSections[0];

    indicatorSections.forEach((section) => {
      if (section.offsetTop <= marker) activeSection = section;
    });

    sectionIndicatorLinks.forEach((link) => {
      const isActive = link.dataset.section === activeSection.id;
      link.classList.toggle("is-active", isActive);
      if (isActive) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
    sectionIndicator.classList.toggle("is-on-dark", activeSection.id === "contact");

    indicatorFrame = undefined;
  };

  const requestIndicatorUpdate = () => {
    if (indicatorFrame) return;
    indicatorFrame = window.requestAnimationFrame(updateSectionIndicator);
  };

  window.addEventListener("scroll", requestIndicatorUpdate, { passive: true });
  window.addEventListener("resize", requestIndicatorUpdate);
  updateSectionIndicator();
}

const analyticsSectionNames = {
  top: "HERO",
  about: "ABOUT",
  projects: "PROJECTS",
  additional: "ADDITIONAL",
  contact: "CONTACT"
};

const trackEvent = (name, params) => {
  if (typeof window.gtag === "function") window.gtag("event", name, params);
};

sectionIndicatorLinks.forEach((link) => {
  link.addEventListener("click", () => {
    const sectionName = analyticsSectionNames[link.dataset.section];
    if (sectionName) trackEvent("section_select", { section_name: sectionName });
  });
});

if ("IntersectionObserver" in window) {
  const viewedSections = new Set();
  const viewObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const sectionName = analyticsSectionNames[entry.target.id];
        if (!sectionName || viewedSections.has(sectionName)) return;
        // 섹션 높이의 절반, 또는 섹션이 화면보다 클 때는 화면 높이의 절반 이상 보일 때
        const visibleHeight = entry.intersectionRect.height;
        const requiredHeight = Math.min(entry.boundingClientRect.height, entry.rootBounds.height) * 0.5;
        if (visibleHeight < requiredHeight - 1) return;
        viewedSections.add(sectionName);
        viewObserver.unobserve(entry.target);
        trackEvent("section_view", { section_name: sectionName });
      });
    },
    { threshold: Array.from({ length: 101 }, (_, index) => index / 100) }
  );
  indicatorSections.forEach((section) => viewObserver.observe(section));
}

const revealItems = document.querySelectorAll(".reveal");
if (reducedMotion || !("IntersectionObserver" in window)) {
  revealItems.forEach((item) => item.classList.add("is-visible"));
} else {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -6%" }
  );
  revealItems.forEach((item, index) => {
    item.style.transitionDelay = `${Math.min(index % 4, 3) * 70}ms`;
    observer.observe(item);
  });
}

const typed = document.querySelector(".typed");
if (typed) {
  const phrase = typed.dataset.text || "";
  if (reducedMotion) {
    typed.textContent = phrase;
  } else {
    typed.textContent = "";
    let index = 0;
    const typeNext = () => {
      typed.textContent = phrase.slice(0, index);
      index += 1;
      if (index <= phrase.length) window.setTimeout(typeNext, 54);
    };
    onIntroEnd(() => window.setTimeout(typeNext, 360));
  }
}

document.querySelectorAll("details").forEach((detail) => {
  detail.addEventListener("toggle", () => {
    if (!detail.open) return;
    document.querySelectorAll("details[open]").forEach((other) => {
      if (other !== detail) other.removeAttribute("open");
    });
  });
});
