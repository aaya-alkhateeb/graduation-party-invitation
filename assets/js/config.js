/*
 * القيم التفاعلية تُقرأ من هنا. عند تغيير بيانات المناسبة، حدّثي أيضًا
 * بيانات SEO وJSON-LD والنص الاحتياطي الظاهر دون JavaScript داخل index.html.
 * لا تضعي مفاتيح سرية في هذا الملف لأنه يُحمّل داخل المتصفح.
 */
export const INVITATION_CONFIG = Object.freeze({
  event: Object.freeze({
    names: Object.freeze(["آية الخطيب", "نعمة الخطيب"]),
    title: "حفل تخرج آية الخطيب ونعمة الخطيب",
    startDateTime: "2026-08-13T17:00:00+03:00",
    durationMinutes: 180,
    timeZone: "Asia/Amman",
    locationName: "جبل الأميرة رحمة - الزرقاء",
    mapEmbedUrl: "https://www.openstreetmap.org/export/embed.html?bbox=36.0732%2C32.0352%2C36.0932%2C32.0552&layer=mapnik&marker=32.0451955%2C36.0832031",
  }),
  rsvp: Object.freeze({
    rsvpEndpoint: "https://script.google.com/macros/s/AKfycbzvr4kJjzp97TBSHoZlXBUOYNpJwYMhnBR_3Bdc6C42SVbFj48sz5od0bTUzie44YBDtA/exec",
    eventCode: "GRADUATION-SISTER-2026", // يجب أن يطابق EVENT_CODE في Script Properties؛ ليس مفتاحًا سريًا.
    maxGuests: 10,
    requestTimeout: 12000,
    whatsappNumber: "", // بديل اختياري عند فشل الاتصال، بصيغة دولية من دون +.
  }),
  sharing: Object.freeze({
    text: "يسعدنا أن تشاركونا فرحة تخرج آية و نعمة الخطيب.",
  }),
});
