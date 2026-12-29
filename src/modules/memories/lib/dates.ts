export function formatDate(date: string) {
  return new Intl.DateTimeFormat("es-PE", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(date.slice(0, 10) + "T12:00:00Z"),
  );
}
export function monthLabel(date: string) {
  const text = new Intl.DateTimeFormat("es-PE", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date.slice(0, 7) + "-01T12:00:00Z"));
  return text.charAt(0).toUpperCase() + text.slice(1);
}
export function localDay(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  return ["year", "month", "day"].map((k) => parts.find((p) => p.type === k)?.value).join("-");
}
