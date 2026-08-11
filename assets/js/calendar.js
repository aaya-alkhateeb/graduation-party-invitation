import { INVITATION_CONFIG } from "./config.js";
import { announceMotionFeedback } from "./motion.js";

const pad = (value) => String(value).padStart(2, "0");

function escapeIcsText(value) {
  return String(value)
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function foldIcsLine(line) {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;

  const chunks = [];
  let chunk = "";
  let byteLimit = 75;

  for (const character of line) {
    if (encoder.encode(chunk + character).length > byteLimit) {
      chunks.push(chunk);
      chunk = character;
      byteLimit = 74;
    } else {
      chunk += character;
    }
  }

  chunks.push(chunk);
  return chunks.join("\r\n ");
}

function toUtcIcsTimestamp(date) {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

function toLocalIcsTimestamp(dateTime) {
  const localPart = dateTime.slice(0, 19);
  return localPart.replace(/[-:]/g, "");
}

export function buildIcsContent(config = INVITATION_CONFIG) {
  const { event } = config;
  const endLocal = new Date(
    Date.UTC(
      Number(event.startDateTime.slice(0, 4)),
      Number(event.startDateTime.slice(5, 7)) - 1,
      Number(event.startDateTime.slice(8, 10)),
      Number(event.startDateTime.slice(11, 13)),
      Number(event.startDateTime.slice(14, 16)) + event.durationMinutes,
    ),
  );
  const localEndText = `${endLocal.getUTCFullYear()}${pad(endLocal.getUTCMonth() + 1)}${pad(endLocal.getUTCDate())}T${pad(endLocal.getUTCHours())}${pad(endLocal.getUTCMinutes())}${pad(endLocal.getUTCSeconds())}`;
  const uid = `graduation-${event.startDateTime.slice(0, 10)}@aya-naama-invitation`;

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Aya and Naama Graduation Invitation//AR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VTIMEZONE",
    `TZID:${event.timeZone}`,
    `X-LIC-LOCATION:${event.timeZone}`,
    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0300",
    "TZOFFSETTO:+0300",
    "TZNAME:+03",
    "DTSTART:19700101T000000",
    "END:STANDARD",
    "END:VTIMEZONE",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${toUtcIcsTimestamp(new Date())}`,
    `DTSTART;TZID=${event.timeZone}:${toLocalIcsTimestamp(event.startDateTime)}`,
    `DTEND;TZID=${event.timeZone}:${localEndText}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `LOCATION:${escapeIcsText(event.locationName)}`,
    `DESCRIPTION:${escapeIcsText(`ندعوكم لمشاركتنا فرحة تخرج ${event.names.join(" و")}.`)}`,
    "STATUS:CONFIRMED",
    "TRANSP:OPAQUE",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].map(foldIcsLine).join("\r\n");
}

export function initCalendarDownload() {
  const button = document.querySelector("[data-calendar-download]");
  const status = document.querySelector("[data-invitation-action-status]");
  if (!button) return;

  button.addEventListener("click", () => {
    const blob = new Blob([buildIcsContent()], { type: "text/calendar;charset=utf-8" });
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = "aya-naama-graduation.ics";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1_000);
    if (status) {
      status.textContent = "تم إنشاء ملف التقويم وتنزيله.";
      announceMotionFeedback(status);
    }
  });
}
