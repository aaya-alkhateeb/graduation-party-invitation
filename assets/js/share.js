import { INVITATION_CONFIG } from "./config.js";
import { announceMotionFeedback } from "./motion.js";

async function copyText(text, navigatorObject, documentObject) {
  if (navigatorObject.clipboard?.writeText) {
    try {
      await navigatorObject.clipboard.writeText(text);
      return true;
    } catch {
      /* Embedded and non-secure browsers may expose Clipboard API but reject it. */
    }
  }

  const field = documentObject.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  documentObject.body.append(field);
  field.select();
  const copied = documentObject.execCommand("copy");
  field.remove();
  return copied;
}

export async function shareInvitation({
  navigatorObject = navigator,
  documentObject = document,
  locationHref = window.location.href,
} = {}) {
  const shareData = {
    title: INVITATION_CONFIG.event.title,
    text: INVITATION_CONFIG.sharing.text,
    url: locationHref,
  };

  if (typeof navigatorObject.share === "function") {
    try {
      await navigatorObject.share(shareData);
      return { state: "shared" };
    } catch (error) {
      if (error?.name === "AbortError") return { state: "cancelled" };
      /* Some in-app browsers expose share() but fail at runtime; copy instead. */
    }
  }

  const copied = await copyText(locationHref, navigatorObject, documentObject);
  return { state: copied ? "copied" : "copy-failed" };
}

export function initInvitationShare() {
  const button = document.querySelector("[data-share-invitation]");
  const status = document.querySelector("[data-invitation-action-status]");
  if (!button) return;

  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      const result = await shareInvitation();
      if (!status) return;
      if (result.state === "shared") {
        status.textContent = "تم فتح خيارات المشاركة.";
        announceMotionFeedback(status);
      }
      if (result.state === "copied") {
        status.textContent = "تم نسخ رابط الدعوة.";
        announceMotionFeedback(status);
      }
      if (result.state === "copy-failed") {
        status.textContent = "تعذّر نسخ الرابط تلقائيًا. يمكنك نسخه من شريط العنوان.";
        announceMotionFeedback(status, "error");
      }
      if (result.state === "cancelled") status.textContent = "تم إلغاء المشاركة، ولم يُنسخ أو يُرسل شيء.";
    } catch {
      if (status) {
        status.textContent = "تعذّر نسخ الرابط تلقائيًا. يمكنك نسخه من شريط العنوان.";
        announceMotionFeedback(status, "error");
      }
    } finally {
      button.disabled = false;
      button.focus({ preventScroll: true });
    }
  });
}
