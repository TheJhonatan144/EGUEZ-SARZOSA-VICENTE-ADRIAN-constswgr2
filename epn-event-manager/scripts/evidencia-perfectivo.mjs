// Evidencia del MANTENIMIENTO PERFECTIVO (para el video).
// Uso:  node scripts/evidencia-perfectivo.mjs [http://localhost:3000]
// Correlo contra la version ANTES (rama main) y DESPUES (rama mantenimiento-perfectivo).

const BASE = process.argv[2] ?? 'http://localhost:3000';

const dateOf = (e) =>
  e.occurredAt ?? e.recorded_at ?? e.timestamp ?? e.createdAt ?? e.event_date;

async function timed(path) {
  const t0 = performance.now();
  const res = await fetch(BASE + path);
  const text = await res.text();
  return { ms: performance.now() - t0, bytes: text.length, data: JSON.parse(text) };
}

const line = (t) => console.log(`\n=== ${t} ${'='.repeat(60 - t.length)}`);

// 1) Orden del historial
line('1. GET /events  (orden cronologico)');
const all = await timed('/events');
console.log(`Eventos devueltos: ${all.data.length}  (${all.bytes} bytes, ${all.ms.toFixed(1)} ms)`);
console.log('Primeros 3:');
all.data.slice(0, 3).forEach((e) => console.log(`  ${e._table.padEnd(14)} ${dateOf(e)}`));
console.log('Ultimos 3:');
all.data.slice(-3).forEach((e) => console.log(`  ${e._table.padEnd(14)} ${dateOf(e)}`));
const hasIso = all.data.every((e) => 'occurredAt' in e);
if (hasIso) {
  const ordered = all.data.every(
    (e, i, a) => i === 0 || (a[i - 1].occurredAt ?? '') <= (e.occurredAt ?? ''),
  );
  console.log(`Orden cronologico correcto: ${ordered ? 'SI' : 'NO'}`);
} else {
  console.log('Sin campo occurredAt: el orden se hace comparando textos de fecha (no confiable).');
}

// 2) Paginacion
line('2. GET /events?limit=5&order=desc  (paginacion)');
const page = await timed('/events?limit=5&order=desc');
console.log(`Eventos devueltos: ${page.data.length}  (${page.bytes} bytes, ${page.ms.toFixed(1)} ms)`);
console.log(
  page.data.length < all.data.length
    ? `Respuesta ${Math.round((1 - page.bytes / all.bytes) * 100)}% mas liviana que el historial completo.`
    : 'La API ignora limit/order (devuelve todo).',
);

// 3) Estadisticas
line('3. GET /stats  (metricas)');
const stats = await timed('/stats');
console.log(JSON.stringify(stats.data, null, 2));
console.log(
  `Total reportado por /stats: ${stats.data.total}  |  Eventos reales en /events: ${all.data.length}  ->  ${
    stats.data.total === all.data.length ? 'COINCIDEN' : 'NO COINCIDEN'
  }`,
);
