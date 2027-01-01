const test = require('node:test');
const assert = require('node:assert/strict');
const { createMoviesService, ValidationError } = require('../src/services/movies.service');

const silentLogger = {
  debug: () => {},
  info: () => {},
  warn: () => {},
  error: () => {},
};

function makeDeps() {
  const emitted = [];
  const movies = [{ id: 1, title: 'Matrix', room: 'Sala 1', showtime: '20:00', seat: 'A-01' }];
  const moviesRepository = {
    listMovies: (q) => (q ? movies.filter((m) => m.title.includes(q)) : movies),
    getMovieById: (id) => movies.find((m) => m.id === Number(id)) || null,
    createMovie: (input) => ({ id: 2, ...input, room: 'Sala 4', showtime: '19:30', seat: 'A-01' }),
    updateMovie: (id, patch) => (Number(id) === 1 ? { ...movies[0], ...patch } : null),
    deleteMovie: (id) => (Number(id) === 1 ? movies[0] : null),
  };
  const eventManagerClient = {
    emitEvent: async (ev) => {
      emitted.push(ev);
      return { synced: true };
    },
  };
  return {
    emitted,
    service: createMoviesService({ moviesRepository, eventManagerClient, logger: silentLogger }),
  };
}

test('moviesService handles list, get, create, update, delete and validation errors', async () => {
  const { emitted, service } = makeDeps();

  const listed = await service.listMovies('Matrix');
  assert.equal(listed.movies.length, 1);

  assert.equal((await service.getMovieById(1)).movie.title, 'Matrix');
  assert.equal(await service.getMovieById(99), null);

  await assert.rejects(() => service.createMovie({}), ValidationError);
  const created = await service.createMovie({ title: 'Inception' });
  assert.equal(created.movie.id, 2);

  assert.equal((await service.updateMovie(1, { title: 'Matrix Reloaded' })).movie.title, 'Matrix Reloaded');
  assert.equal(await service.updateMovie(99, { title: 'X' }), null);

  assert.equal((await service.deleteMovie(1)).deleted.id, 1);
  assert.equal(await service.deleteMovie(99), null);

  assert.deepEqual(emitted.map((e) => e.action), ['QUERY', 'QUERY', 'CREATE', 'UPDATE', 'DELETE']);
});
