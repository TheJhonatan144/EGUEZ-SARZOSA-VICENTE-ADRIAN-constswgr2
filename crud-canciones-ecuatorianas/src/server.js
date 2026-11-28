import express from 'express';
import { fileURLToPath } from 'node:url';
import * as repo from './repository.js';
import { publish, estado, HUB_URL } from './event-publisher.js';

const app = express();
const PORT = process.env.PORT ?? 4000;
const ENTITY = 'cancion';
const GENEROS = ['Pasillo', 'Sanjuanito', 'Albazo', 'Yaraví', 'Danzante', 'Bomba', 'Tonada', 'Bolero', 'Tecnocumbia'];

app.use(express.json({ limit: '50kb' }));
app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));

/** Valida y limpia los datos de una cancion. parcial=true para PUT. */
function validar(body, parcial = false) {
  const errores = [];
  const datos = {};
  const texto = (campo, max) => {
    const v = body?.[campo];
    if (v === undefined && parcial) return;
    if (typeof v !== 'string' || v.trim() === '') return errores.push(`${campo} es obligatorio`);
    if (v.trim().length > max) return errores.push(`${campo} admite maximo ${max} caracteres`);
    datos[campo] = v.trim();
  };
  texto('titulo', 100);
  texto('artista', 80);
  texto('genero', 30);
  if (datos.genero && !GENEROS.includes(datos.genero)) errores.push(`genero debe ser uno de: ${GENEROS.join(', ')}`);
  if (body?.anio !== undefined || !parcial) {
    const anio = Number(body?.anio);
    if (!Number.isInteger(anio) || anio < 1800 || anio > new Date().getFullYear()) {
      errores.push('anio debe ser un entero valido');
    } else datos.anio = anio;
  }
  return { errores, datos };
}

const idValido = (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'id invalido' });
    return null;
  }
  return id;
};

// ---------- CRUD (cada operacion publica un evento SIN esperar al hub) ----------

app.get('/api/generos', (_req, res) => res.json(GENEROS));

app.get('/api/canciones', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 50) : '';
  const lista = await repo.findAll(q);
  publish('QUERY', ENTITY, q ? `Busqueda de canciones: "${q}"` : 'Listado de canciones',
    `Se consultaron ${lista.length} canciones`, { termino: q || null, resultados: lista.length });
  res.json(lista);
});

app.get('/api/canciones/:id', async (req, res) => {
  const id = idValido(req, res);
  if (id === null) return;
  const cancion = await repo.findById(id);
  if (!cancion) return res.status(404).json({ error: 'cancion no encontrada' });
  publish('QUERY', ENTITY, 'Consulta de cancion', `Se consulto "${cancion.titulo}"`, cancion);
  res.json(cancion);
});

app.post('/api/canciones', async (req, res) => {
  const { errores, datos } = validar(req.body);
  if (errores.length) return res.status(400).json({ errores });
  const cancion = await repo.create(datos);
  publish('CREATE', ENTITY, 'Cancion creada', `Se agrego "${cancion.titulo}" de ${cancion.artista}`, cancion);
  res.status(201).json(cancion);
});

app.put('/api/canciones/:id', async (req, res) => {
  const id = idValido(req, res);
  if (id === null) return;
  const { errores, datos } = validar(req.body, true);
  if (errores.length) return res.status(400).json({ errores });
  const r = await repo.update(id, datos);
  if (!r) return res.status(404).json({ error: 'cancion no encontrada' });
  publish('UPDATE', ENTITY, 'Cancion actualizada', `Se actualizo "${r.actual.titulo}"`, r);
  res.json(r.actual);
});

app.delete('/api/canciones/:id', async (req, res) => {
  const id = idValido(req, res);
  if (id === null) return;
  const eliminada = await repo.remove(id);
  if (!eliminada) return res.status(404).json({ error: 'cancion no encontrada' });
  publish('DELETE', ENTITY, 'Cancion eliminada', `Se elimino "${eliminada.titulo}"`, eliminada);
  res.status(204).end();
});

// ---------- Monitoreo para la demo ----------

// Estado de la cola local de eventos (enviados, pendientes, reintentos...)
app.get('/api/eventos/estado', (_req, res) => res.json(estado()));

// Proxy de lectura al hub (el hub no tiene CORS, asi que el navegador pasa por aqui)
app.get('/api/hub/:recurso', async (req, res) => {
  const rutas = { stats: '/stats', eventos: '/events/source/crud-canciones-ecuatorianas' };
  const ruta = rutas[req.params.recurso];
  if (!ruta) return res.status(404).json({ error: 'recurso desconocido' });
  try {
    const r = await fetch(HUB_URL + ruta, { signal: AbortSignal.timeout(3000) });
    res.status(r.status).json(await r.json());
  } catch {
    res.status(503).json({ error: 'Event Manager no disponible' });
  }
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status ?? 500).json({ error: err.type === 'entity.parse.failed' ? 'JSON invalido' : 'error interno' });
});

app.listen(PORT, () => {
  console.log(`CRUD Canciones Ecuatorianas en http://localhost:${PORT}`);
  console.log(`Publicando eventos de forma asincrona a ${HUB_URL}/events`);
});
