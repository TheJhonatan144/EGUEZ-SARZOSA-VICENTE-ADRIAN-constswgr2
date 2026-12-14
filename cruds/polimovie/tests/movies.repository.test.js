const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createMoviesRepository } = require('../src/repositories/movies.repository');

function createTempRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'polimovie-repo-'));
  const filePath = path.join(dir, 'nested', 'movies.json');
  return { dir, repo: createMoviesRepository(filePath) };
}

test('moviesRepository performs full CRUD and search filtering', () => {
  const { dir, repo } = createTempRepo();
  try {
    assert.deepEqual(repo.listMovies(), []);

    const m1 = repo.createMovie({
      title: 'Interstellar',
      genre: 'Sci-Fi',
      room: 'Sala 1 - IMAX',
      seat: 'b-04',
    });
    const m2 = repo.createMovie({
      title: 'Dune',
      price: 9.5,
      room: 'Sala 2 - VIP',
    });

    assert.equal(m1.id, 1);
    assert.equal(m1.price, 8.5);
    assert.equal(m1.seat, 'B-04');
    assert.equal(m2.id, 2);
    assert.equal(m2.price, 9.5);

    assert.equal(repo.listMovies('interstellar').length, 1);
    assert.equal(repo.getMovieById(2).title, 'Dune');
    assert.equal(repo.getMovieById(999), null);

    const updated = repo.updateMovie(1, {
      title: 'Interstellar IMAX',
      room: 'Sala 2 - VIP',
      seat: 'a-09',
    });
    assert.equal(updated.title, 'Interstellar IMAX');
    assert.equal(updated.price, 11);
    assert.equal(updated.seat, 'A-09');
    assert.equal(repo.updateMovie(999, { title: 'Nope' }), null);

    const removed = repo.deleteMovie(1);
    assert.equal(removed.id, 1);
    assert.equal(repo.deleteMovie(1), null);
    assert.equal(repo.listMovies().length, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
