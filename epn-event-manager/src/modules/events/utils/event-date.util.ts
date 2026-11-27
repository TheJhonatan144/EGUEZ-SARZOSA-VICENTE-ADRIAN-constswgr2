/**
 * MANTENIMIENTO PERFECTIVO
 * Convierte las fechas heterogeneas que guardan las 4 tablas a milisegundos
 * desde epoch, para poder ordenar cronologicamente de verdad.
 *
 * Formatos soportados (todos existen hoy en la base):
 *  - ISO 8601:          "2026-11-27T15:56:09.000Z"
 *  - Locale en-US:      "11/27/2026, 10:56:09 AM"      (M/D/AAAA)
 *  - Locale es (EC/ES): "5/5/2026, 2:21:04 p. m."      (D/M/AAAA)
 *
 * Devuelve null si el valor no se puede interpretar.
 */
export function parseEventDate(value: unknown): number | null {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const raw = value.trim();

  // 1) ISO 8601 (formato que se espera tras el mantenimiento adaptativo)
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
    const iso = Date.parse(raw);
    return Number.isNaN(iso) ? null : iso;
  }

  // 2) Formatos locales "dd/mm/aaaa, hh:mm:ss [AM|PM|a. m.|p. m.]"
  const match = raw
    .replace(/\s+/g, ' ') // incluye espacios especiales de Intl
    .match(
      /^(\d{1,2})\/(\d{1,2})\/(\d{4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap])?\.?\s*m?\.?$/i,
    );
  if (!match) {
    const fallback = Date.parse(raw);
    return Number.isNaN(fallback) ? null : fallback;
  }

  const [, a, b, year, h, min, sec, meridiem] = match;
  // "a. m." / "p. m." => locale espanol (D/M). "AM" / "PM" => en-US (M/D).
  const isSpanish = /[ap]\.\s*m\./i.test(raw);
  let day = Number(isSpanish ? a : b);
  let month = Number(isSpanish ? b : a);
  // Si el "mes" es imposible, el formato era el otro: se invierte.
  if (month > 12 && day <= 12) [day, month] = [month, day];

  let hours = Number(h);
  if (meridiem) {
    const pm = meridiem.toLowerCase() === 'p';
    if (pm && hours < 12) hours += 12;
    if (!pm && hours === 12) hours = 0;
  }

  // Las fechas locales no traen zona horaria: se interpretan en la hora local
  // del servidor, que es donde fueron generadas con toLocaleString().
  const ts = new Date(
    Number(year),
    month - 1,
    day,
    hours,
    Number(min),
    Number(sec ?? 0),
  ).getTime();
  return Number.isNaN(ts) ? null : ts;
}
