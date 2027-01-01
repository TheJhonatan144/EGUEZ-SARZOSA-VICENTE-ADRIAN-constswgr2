const path = require('node:path');
const {
  DATA_DIR,
  DEFAULT_POSTER,
  ROOM_PRICES,
} = require('../config/constants');
const { JsonFileRepository } = require('./json-file.repository');

const DEFAULT_MOVIES_FILE = path.join(DATA_DIR, 'movies.json');

function createMoviesRepository(filePath = DEFAULT_MOVIES_FILE) {
  const storage = new JsonFileRepository(filePath);

  function listMovies(search = '') {
    const movies = storage.readAll();
    const query = search.trim().toLowerCase();
    if (!query) return movies;

    return movies.filter((movie) =>
      [movie.title, movie.genre, movie.actors, movie.room, movie.seat].some(
        (field) => String(field).toLowerCase().includes(query),
      ),
    );
  }

  function getMovieById(id) {
    const movies = storage.readAll();
    return movies.find((movie) => movie.id === Number(id)) || null;
  }

  function resolvePrice(inputPrice, room, fallbackPrice) {
    if (inputPrice !== undefined && inputPrice !== '') {
      return Number(inputPrice);
    }
    return ROOM_PRICES[room] || fallbackPrice;
  }

  function createMovie(input) {
    const movies = storage.readAll();
    const nextId =
      movies.length > 0 ? Math.max(...movies.map((m) => m.id)) + 1 : 1;
    const room = String(input.room || 'Sala 4 - General').trim();
    const price = resolvePrice(input.price, room, 5.5);

    const movie = {
      id: nextId,
      title: String(input.title || '').trim(),
      genre: String(input.genre || 'Drama / Estreno').trim(),
      duration: String(input.duration || '120 min').trim(),
      director: String(input.director || 'Por confirmar').trim(),
      actors: String(input.actors || 'Elenco principal').trim(),
      synopsis: String(
        input.synopsis || 'Función especial en cartelera de hoy.',
      ).trim(),
      room,
      showtime: String(input.showtime || '19:30').trim(),
      seat: String(input.seat || 'A-01').trim().toUpperCase(),
      price: Number(price.toFixed(2)),
      imageUrl:
        String(input.imageUrl || DEFAULT_POSTER).trim() || DEFAULT_POSTER,
      createdAt: new Date().toISOString(),
    };

    movies.push(movie);
    storage.writeAll(movies);
    return movie;
  }

  function updateMovie(id, patch) {
    const movies = storage.readAll();
    const idx = movies.findIndex((movie) => movie.id === Number(id));
    if (idx === -1) return null;

    const current = movies[idx];
    const room =
      patch.room !== undefined ? String(patch.room).trim() : current.room;
    const price = resolvePrice(
      patch.price,
      patch.room !== undefined ? room : undefined,
      current.price,
    );

    const updated = {
      ...current,
      ...(patch.title !== undefined
        ? { title: String(patch.title).trim() }
        : {}),
      ...(patch.genre !== undefined
        ? { genre: String(patch.genre).trim() }
        : {}),
      ...(patch.duration !== undefined
        ? { duration: String(patch.duration).trim() }
        : {}),
      ...(patch.director !== undefined
        ? { director: String(patch.director).trim() }
        : {}),
      ...(patch.actors !== undefined
        ? { actors: String(patch.actors).trim() }
        : {}),
      ...(patch.synopsis !== undefined
        ? { synopsis: String(patch.synopsis).trim() }
        : {}),
      ...(patch.showtime !== undefined
        ? { showtime: String(patch.showtime).trim() }
        : {}),
      ...(patch.seat !== undefined
        ? { seat: String(patch.seat).trim().toUpperCase() }
        : {}),
      ...(patch.imageUrl !== undefined
        ? { imageUrl: String(patch.imageUrl).trim() || DEFAULT_POSTER }
        : {}),
      room,
      price: Number(price.toFixed(2)),
      updatedAt: new Date().toISOString(),
    };

    movies[idx] = updated;
    storage.writeAll(movies);
    return updated;
  }

  function deleteMovie(id) {
    const movies = storage.readAll();
    const idx = movies.findIndex((movie) => movie.id === Number(id));
    if (idx === -1) return null;

    const [removed] = movies.splice(idx, 1);
    storage.writeAll(movies);
    return removed;
  }

  return {
    listMovies,
    getMovieById,
    createMovie,
    updateMovie,
    deleteMovie,
  };
}

module.exports = {
  createMoviesRepository,
};
