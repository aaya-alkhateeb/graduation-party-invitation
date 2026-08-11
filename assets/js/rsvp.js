import { INVITATION_CONFIG } from "./config.js";
import { announceMotionFeedback } from "./motion.js";

const arabicDigits = "٠١٢٣٤٥٦٧٨٩";
const successStoragePrefix = "graduation-rsvp-success:";

function toLatinDigits(value) {
  return String(value).replace(/[٠-٩]/g, (digit) => String(arabicDigits.indexOf(digit)));
}

export function validateRsvpValues(values, maxGuests = INVITATION_CONFIG.rsvp.maxGuests) {
  const errors = {};
  const name = String(values.name || "").trim().replace(/\s+/g, " ");
  const status = String(values.status || values.attendance || "");
  const rawGuestCount = String(values.guestCount ?? "");
  const guestCount = Number(toLatinDigits(rawGuestCount));
  const note = String(values.note || "").trim();

  if (!name) errors.name = "يرجى كتابة الاسم.";
  else if (name.length < 2) errors.name = "يرجى كتابة اسم مكوّن من حرفين على الأقل.";
  else if (name.length > 80) errors.name = "الاسم طويل جدًا؛ الحد الأقصى 80 حرفًا.";

  if (!["attending", "declined"].includes(status)) {
    errors.attendance = "يرجى اختيار الحضور أو الاعتذار.";
  }

  if (status === "attending") {
    if (!rawGuestCount) errors.guestCount = "يرجى تحديد عدد الحضور.";
    else if (!Number.isInteger(guestCount)) errors.guestCount = "يجب أن يكون عدد الحضور رقمًا صحيحًا.";
    else if (guestCount < 1) errors.guestCount = "يجب أن يكون عدد الحضور شخصًا واحدًا على الأقل.";
    else if (guestCount > maxGuests) errors.guestCount = `الحد الأقصى المسموح به هو ${maxGuests} أشخاص.`;
  }

  if (note.length > 500) errors.note = "الملاحظة طويلة جدًا؛ الحد الأقصى 500 حرف.";

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: { name, status, guestCount: status === "attending" ? guestCount : 0, note },
  };
}

export function buildWhatsappMessage(data, config = INVITATION_CONFIG) {
  const graduates = config.event.names.join(" و");
  const note = data.note ? `\nملاحظة: ${data.note}` : "";

  if (data.status === "declined") {
    return `مرحبًا، أنا ${data.name}. أعتذر بكل احترام عن عدم التمكن من حضور حفل تخرج ${graduates}. أتمنى لكما فرحة جميلة ومباركة.${note}`;
  }

  return `مرحبًا، أنا ${data.name}. أؤكد حضوري لحفل تخرج ${graduates}، وعدد الحضور ${data.guestCount}.${note}`;
}

export function buildWhatsappUrl(message, config = INVITATION_CONFIG) {
  const rawNumber = config.rsvp.whatsappNumber.replace(/\D/g, "");
  return `https://wa.me/${rawNumber}?text=${encodeURIComponent(message)}`;
}

export function hasEventFinished(now = Date.now(), config = INVITATION_CONFIG) {
  return now >= Date.parse(config.event.startDateTime);
}

export function createResponseId(cryptoObject = globalThis.crypto) {
  if (cryptoObject?.randomUUID) return cryptoObject.randomUUID();

  const bytes = new Uint8Array(16);
  if (cryptoObject?.getRandomValues) {
    cryptoObject.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0"));
  return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10).join("")}`;
}

function isValidWebAppUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:"
      && url.hostname === "script.google.com"
      && url.pathname.endsWith("/exec");
  } catch {
    return false;
  }
}

export function buildRsvpRequestBody(data, config = INVITATION_CONFIG) {
  return new URLSearchParams({
    responseId: data.responseId,
    name: data.name,
    status: data.status,
    guestCount: String(data.guestCount),
    note: data.note,
    submittedAt: data.submittedAt,
    eventCode: config.rsvp.eventCode.trim(),
    website: data.website || "",
  });
}

export async function sendToGoogleSheets(data, options = {}) {
  const config = options.config || INVITATION_CONFIG;
  const fetchImplementation = options.fetchImplementation || globalThis.fetch;
  const AbortControllerImplementation = options.AbortControllerImplementation || globalThis.AbortController;
  const setTimeoutImplementation = options.setTimeoutImplementation || globalThis.setTimeout;
  const clearTimeoutImplementation = options.clearTimeoutImplementation || globalThis.clearTimeout;
  const endpoint = String(config.rsvp.rsvpEndpoint || "").trim();
  const eventCode = String(config.rsvp.eventCode || "").trim();
  const timeoutMs = Number(config.rsvp.requestTimeout);

  if (!isValidWebAppUrl(endpoint)) throw new Error("missing-google-sheets-endpoint");
  if (!eventCode) throw new Error("missing-event-code");
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1) throw new Error("invalid-request-timeout");
  if (typeof fetchImplementation !== "function") throw new Error("fetch-unavailable");

  const controller = typeof AbortControllerImplementation === "function"
    ? new AbortControllerImplementation()
    : null;
  let timeoutId;
  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeoutImplementation(() => {
      controller?.abort();
      reject(new Error("rsvp-request-timeout"));
    }, timeoutMs);
  });

  try {
    const fetchPromise = fetchImplementation(endpoint, {
      method: "POST",
      mode: "no-cors",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      body: buildRsvpRequestBody(data, config),
      ...(controller ? { signal: controller.signal } : {}),
    });
    await Promise.race([fetchPromise, timeoutPromise]);
    // الاستجابة opaque مع no-cors؛ اكتمال fetch يثبت تسليم الطلب للوجهة فقط.
    return { dispatched: true };
  } finally {
    clearTimeoutImplementation(timeoutId);
  }
}

function setFieldError(form, name, message = "") {
  const field = form.elements.namedItem(name);
  const error = form.querySelector(`[data-error-for="${name}"]`);
  if (error) error.textContent = message;
  if (field && typeof field.setAttribute === "function") {
    field.setAttribute("aria-invalid", message ? "true" : "false");
  } else if (field && typeof field.length === "number") {
    [...field].forEach((item) => item.setAttribute("aria-invalid", message ? "true" : "false"));
  }
}

function collectValues(form) {
  const formData = new FormData(form);
  return {
    name: String(formData.get("guestName") || ""),
    guestCount: String(formData.get("guestCount") || ""),
    status: String(formData.get("attendance") || ""),
    note: String(formData.get("note") || ""),
    website: String(formData.get("website") || ""),
  };
}

function getStorageKey(config = INVITATION_CONFIG) {
  return `${successStoragePrefix}${config.rsvp.eventCode}`;
}

function readSuccessState(storage, config = INVITATION_CONFIG) {
  try {
    const value = storage?.getItem(getStorageKey(config));
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

function writeSuccessState(storage, responseId, config = INVITATION_CONFIG) {
  try {
    storage?.setItem(getStorageKey(config), JSON.stringify({ responseId, sentAt: new Date().toISOString() }));
  } catch {
    // تعطل sessionStorage لا يمنع إرسال الرد.
  }
}

function clearSuccessState(storage, config = INVITATION_CONFIG) {
  try {
    storage?.removeItem(getStorageKey(config));
  } catch {
    // لا يحتاج فتح النموذج إلى التخزين كي يعمل.
  }
}

export function initRsvp() {
  const form = document.querySelector("[data-rsvp-form]");
  if (!form) return;

  const statusMessage = form.querySelector("[data-rsvp-status]");
  const submitButton = form.querySelector("[data-rsvp-submit]");
  const submitLabel = form.querySelector("[data-rsvp-submit-label]");
  const successPanel = document.querySelector("[data-rsvp-success]");
  const editButton = successPanel?.querySelector("[data-rsvp-edit]");
  const whatsappFallback = form.querySelector("[data-rsvp-whatsapp-fallback]");
  const countField = form.elements.namedItem("guestCount");
  const countContainer = form.querySelector("[data-rsvp-guest-count]");
  const countHint = form.querySelector("[data-max-guests-hint]");
  const attendanceFields = [...form.querySelectorAll('input[name="attendance"]')];
  const nameField = form.elements.namedItem("guestName");
  const noteField = form.elements.namedItem("note");
  const websiteField = form.elements.namedItem("website");

  if (
    !submitButton
    || !successPanel
    || !countField
    || !countContainer
    || !nameField
    || !noteField
    || !websiteField
    || attendanceFields.length === 0
  ) return;

  let sessionStorageObject;
  try {
    sessionStorageObject = globalThis.sessionStorage;
  } catch {
    sessionStorageObject = null;
  }
  let inFlight = false;
  let pendingAttempt = null;

  countField.max = String(INVITATION_CONFIG.rsvp.maxGuests);
  if (countHint) {
    countHint.textContent = `بين شخص واحد و${INVITATION_CONFIG.rsvp.maxGuests} أشخاص.`;
  }

  const updateStatus = (message, type = "success") => {
    if (!statusMessage) return;
    statusMessage.textContent = message;
    announceMotionFeedback(statusMessage, type);
  };

  const setLoading = (loading) => {
    inFlight = loading;
    form.setAttribute("aria-busy", String(loading));
    submitButton.disabled = loading;
    submitButton.classList.toggle("is-loading", loading);
    submitButton.setAttribute("aria-busy", String(loading));
    if (submitLabel) submitLabel.textContent = loading ? "جارٍ الإرسال…" : "إرسال التأكيد";
    [...form.querySelectorAll("input, textarea")].forEach((field) => {
      field.disabled = loading || (field === countField && countContainer.hidden);
    });
    if (!loading) {
      attendanceFields.forEach((field) => { field.disabled = false; });
      nameField.disabled = false;
      noteField.disabled = false;
      websiteField.disabled = false;
    }
  };

  const syncGuestCount = () => {
    const selectedStatus = form.querySelector('input[name="attendance"]:checked')?.value;
    const attending = selectedStatus === "attending";
    countContainer.hidden = !attending;
    countField.disabled = !attending || inFlight;
    countField.required = attending;
    if (!attending) {
      countField.value = "";
      setFieldError(form, "guestCount");
    }
  };

  const showSuccess = ({ focus = true } = {}) => {
    form.hidden = true;
    successPanel.hidden = false;
    announceMotionFeedback(successPanel);
    if (focus) {
      requestAnimationFrame(() => successPanel.focus());
    }
  };

  const reopenForm = () => {
    clearSuccessState(sessionStorageObject);
    pendingAttempt = null;
    successPanel.hidden = true;
    form.hidden = false;
    updateStatus("يمكنك تعديل البيانات وإرسال رد جديد. سيظهر الرد الجديد كسجل منفصل لصاحبة الدعوة.");
    syncGuestCount();
    nameField.focus();
  };

  if (hasEventFinished()) {
    [...form.elements].forEach((field) => { field.disabled = true; });
    updateStatus("انتهى موعد الحفل، شكرًا لمحبتكم ومشاركتكم فرحتنا.");
    return;
  }

  submitButton.disabled = false;
  attendanceFields.forEach((field) => field.addEventListener("change", syncGuestCount));
  syncGuestCount();

  if (readSuccessState(sessionStorageObject)) showSuccess({ focus: false });
  editButton?.addEventListener("click", reopenForm);

  form.addEventListener("input", (event) => {
    if (inFlight) return;
    const name = event.target.name;
    if (name) setFieldError(form, name);
    pendingAttempt = null;
    whatsappFallback.hidden = true;
  });

  whatsappFallback?.addEventListener("click", () => {
    if (!pendingAttempt) return;
    const url = buildWhatsappUrl(buildWhatsappMessage(pendingAttempt.data));
    window.location.assign(url);
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (inFlight) return;
    ["guestName", "guestCount", "attendance", "note"].forEach((name) => setFieldError(form, name));

    const values = collectValues(form);
    const result = validateRsvpValues(values);
    Object.entries(result.errors).forEach(([name, message]) => {
      setFieldError(form, name === "name" ? "guestName" : name, message);
    });

    if (!result.valid) {
      updateStatus("يرجى مراجعة الحقول المحددة ثم المحاولة مرة أخرى.", "error");
      form.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }

    if (!pendingAttempt) {
      pendingAttempt = {
        data: {
          ...result.data,
          responseId: createResponseId(),
          submittedAt: new Date().toISOString(),
          website: values.website,
        },
      };
    }

    whatsappFallback.hidden = true;
    setLoading(true);
    updateStatus("جارٍ إرسال تأكيدك…");

    try {
      await sendToGoogleSheets(pendingAttempt.data);
      writeSuccessState(sessionStorageObject, pendingAttempt.data.responseId);
      showSuccess();
    } catch {
      updateStatus("تعذّر إرسال التأكيد حاليًا. تحقّق من الاتصال ثم حاولي مرة أخرى.", "error");
      const hasWhatsappFallback = Boolean(INVITATION_CONFIG.rsvp.whatsappNumber.replace(/\D/g, ""));
      whatsappFallback.hidden = !hasWhatsappFallback;
    } finally {
      setLoading(false);
      syncGuestCount();
    }
  });
}
