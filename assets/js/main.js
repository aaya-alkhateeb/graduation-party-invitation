import { initCalendarDownload } from "./calendar.js";
import { INVITATION_CONFIG } from "./config.js";
import { initCountdown } from "./countdown.js";
import { initMediaFallbacks } from "./media.js";
import { initMotion } from "./motion.js";
import { initRsvp } from "./rsvp.js";
import { initInvitationShare } from "./share.js";

function initConfiguredContent() {
  const { event } = INVITATION_CONFIG;
  const date = new Date(event.startDateTime);
  const dateFormatter = new Intl.DateTimeFormat("ar-JO", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: event.timeZone,
  });
  const dayFormatter = new Intl.DateTimeFormat("ar-JO", {
    weekday: "long",
    timeZone: event.timeZone,
  });
  const timeFormatter = new Intl.DateTimeFormat("ar-JO", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: event.timeZone,
  });
  const dateLabel = dateFormatter.format(date);
  const dayLabel = dayFormatter.format(date);
  const timeLabel = timeFormatter.format(date);
  document.querySelectorAll("[data-event-date-label]").forEach((element) => {
    element.textContent = dateLabel;
  });
  document.querySelectorAll("[data-event-day-label]").forEach((element) => { element.textContent = dayLabel; });
  document.querySelectorAll("[data-event-time-label]").forEach((element) => {
    element.textContent = `الساعة ${timeLabel}`;
    element.dateTime = event.startDateTime.slice(11, 16);
  });
  document.querySelectorAll("[data-event-location]").forEach((element) => { element.textContent = event.locationName; });
}

function initLocationMap() {
  const section = document.querySelector("[data-map-section]");
  if (!section) return;

  const button = section.querySelector("[data-map-toggle]");
  const mapHost = section.querySelector("[data-map-frame-host]");
  if (!button || !mapHost) return;

  const getSafeUrl = (value) => {
    if (!value) return null;

    try {
      const url = new URL(value, window.location.href);
      return url.protocol === "https:" ? url.href : null;
    } catch {
      return null;
    }
  };

  const mapEmbedUrl = getSafeUrl(INVITATION_CONFIG.event.mapEmbedUrl?.trim());
  if (!mapEmbedUrl) {
    button.disabled = true;
    return;
  }

  button.disabled = false;
  button.addEventListener("click", () => {
    const willOpen = mapHost.hidden;

    if (willOpen && !mapHost.querySelector("iframe")) {
      const frame = document.createElement("iframe");
      frame.src = mapEmbedUrl;
      frame.title = `خريطة ${INVITATION_CONFIG.event.locationName.trim()}`;
      frame.loading = "lazy";
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.allowFullscreen = true;
      mapHost.append(frame);
    }

    mapHost.hidden = !willOpen;
    button.setAttribute("aria-expanded", String(willOpen));
    button.textContent = willOpen ? "إخفاء الخريطة" : "عرض الموقع على الخريطة";

    if (willOpen) {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      mapHost.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
    }
  });
}

function initPage() {
  initMediaFallbacks();
  initConfiguredContent();
  initCountdown();
  initRsvp();
  initLocationMap();
  initCalendarDownload();
  initInvitationShare();
  initMotion();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initPage, { once: true });
} else {
  initPage();
}
