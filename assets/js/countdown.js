import { INVITATION_CONFIG } from "./config.js";
import { animateCountChange, announceMotionFeedback } from "./motion.js";

const selectors = {
  days: "[data-countdown-days]",
  hours: "[data-countdown-hours]",
  minutes: "[data-countdown-minutes]",
  seconds: "[data-countdown-seconds]",
};

export function getCountdownState(eventTimestamp, now = Date.now()) {
  const remainingMilliseconds = eventTimestamp - now;
  if (remainingMilliseconds <= 0) return { finished: true };

  const remainingSeconds = Math.floor(remainingMilliseconds / 1000);
  return {
    finished: false,
    remainingSeconds,
    values: {
      days: Math.floor(remainingSeconds / 86400),
      hours: Math.floor((remainingSeconds % 86400) / 3600),
      minutes: Math.floor((remainingSeconds % 3600) / 60),
      seconds: remainingSeconds % 60,
    },
  };
}

export function initCountdown() {
  const root = document.querySelector("[data-event-date]");
  if (!root) return;

  const eventTimestamp = Date.parse(INVITATION_CONFIG.event.startDateTime);
  if (Number.isNaN(eventTimestamp)) return;

  const fields = Object.fromEntries(
    Object.entries(selectors).map(([key, selector]) => [key, root.querySelector(selector)]),
  );
  const grid = root.querySelector("[data-countdown-grid]");
  const finishedMessage = root.querySelector("[data-countdown-finished]");
  const accessibleStatus = root.querySelector("[data-countdown-accessible]");
  let lastAccessibleHour = null;
  let timerId = null;
  let hasFinished = false;

  const stopTimer = () => {
    if (timerId !== null) window.clearInterval(timerId);
    timerId = null;
  };

  const finishCountdown = () => {
    if (hasFinished) return;
    hasFinished = true;
    if (grid) grid.hidden = true;
    if (finishedMessage) {
      finishedMessage.hidden = false;
      announceMotionFeedback(finishedMessage);
    }
    if (accessibleStatus) accessibleStatus.textContent = "حلّ موعد فرحتنا، حيّاكم الله.";
    stopTimer();
  };

  const renderCountdown = () => {
    const state = getCountdownState(eventTimestamp);
    if (state.finished) {
      finishCountdown();
      return false;
    }

    const { remainingSeconds, values } = state;

    Object.entries(values).forEach(([key, value]) => {
      const field = fields[key];
      if (!field) return;
      const nextText = String(value).padStart(2, "0");
      if (field.textContent === nextText) return;
      field.textContent = nextText;
      animateCountChange(field);
    });

    const accessibleHour = Math.floor(remainingSeconds / 3600);
    if (accessibleStatus && (lastAccessibleHour === null || accessibleHour !== lastAccessibleHour)) {
      accessibleStatus.textContent = `متبقٍ ${values.days} يوم و${values.hours} ساعة و${values.minutes} دقيقة على الحفل.`;
      lastAccessibleHour = accessibleHour;
    }

    return true;
  };

  const startTimer = () => {
    stopTimer();
    if (!document.hidden && renderCountdown()) {
      timerId = window.setInterval(renderCountdown, 1000);
    }
  };

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopTimer();
    else if (!hasFinished) startTimer();
  });

  startTimer();
}
