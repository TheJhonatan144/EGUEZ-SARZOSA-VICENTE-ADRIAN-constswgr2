// Persistencia simple en un archivo JSON (data/canciones.json).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const FILE = new URL('../data/canciones.json', import.meta.url);

const SEED = [
  { id: 1, titulo: 'Vasija de barro', artista: 'Dúo Benítez y Valencia', genero: 'Danzante', anio: 1950 },
  { id: 2, titulo: 'Nuestro juramento', artista: 'Julio Jaramillo', genero: 'Bolero', anio: 1957 },
  { id: 3, titulo: 'El aguacate', artista: 'Julio Jaramillo', genero: 'Pasillo', anio: 1960 },
  { id: 4, titulo: 'Pobre corazón', artista: 'Guillermo Garzón', genero: 'Sanjuanito', anio: 1950 },
];

async function load() {
  try {
    return JSON.parse(await readFile(FILE, 'utf8'));
  } catch {
    await save(SEED);
    return structuredClone(SEED);
  }
}

async function save(list) {
  await mkdir(dirname(fileURLToPath(FILE)), { recursive: true });
  await writeFile(FILE, JSON.stringify(list, null, 2));
}

export async function findAll(term) {
  const list = await load();
  if (!term) return list;
  const t = term.toLowerCase();
  return list.filter((c) =>
    [c.titulo, c.artista, c.genero].some((v) => v.toLowerCase().includes(t)),
  );
}

export async function findById(id) {
  return (await load()).find((c) => c.id === id) ?? null;
}

export async function create(data) {
  const list = await load();
  const cancion = { id: Math.max(0, ...list.map((c) => c.id)) + 1, ...data };
  list.push(cancion);
  await save(list);
  return cancion;
}

export async function update(id, data) {
  const list = await load();
  const i = list.findIndex((c) => c.id === id);
  if (i === -1) return null;
  const anterior = list[i];
  list[i] = { ...anterior, ...data, id };
  await save(list);
  return { anterior, actual: list[i] };
}

export async function remove(id) {
  const list = await load();
  const i = list.findIndex((c) => c.id === id);
  if (i === -1) return null;
  const [eliminada] = list.splice(i, 1);
  await save(list);
  return eliminada;
}
