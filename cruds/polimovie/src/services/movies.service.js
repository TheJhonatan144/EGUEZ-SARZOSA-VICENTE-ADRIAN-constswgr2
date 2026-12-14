const { createLogger } = require('../utils/logger');

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = 400;
  }
}

function createMoviesService({
  moviesRepository,
  eventManagerClient,
  logger = createLogger('MoviesService'),
}) {
  async function listMovies(search = '') {
    logger.debug('Listando cartelera', { search });
    const movies = moviesRepository.listMovies(search);
    const eventManager = await eventManagerClient.emitEvent({
      action: 'QUERY',
      title: 'Consulta de cartelera PoliMovie',
      description: search
        ? `Se consultaron películas con el filtro "${search}"`
        : 'Se consultó la cartelera completa de películas',
      payload: { search: search || null, count: movies.length },
    });
    return { movies, eventManager };
  }

  async function getMovieById(id) {
    const movie = moviesRepository.getMovieById(id);
    if (!movie) {
      logger.warn('Pelicula no encontrada', { id });
      return null;
    }

    const eventManager = await eventManagerClient.emitEvent({
      action: 'QUERY',
      title: 'Detalle de película consultado',
      description: `Se consultó "${movie.title}" (${movie.room}, ${movie.showtime})`,
      payload: {
        id: movie.id,
        title: movie.title,
        room: movie.room,
        seat: movie.seat,
      },
    });
    return { movie, eventManager };
  }

  async function createMovie(input) {
    if (!input || !String(input.title || '').trim()) {
      logger.warn('Intento de crear pelicula sin titulo');
      throw new ValidationError('El campo title es obligatorio');
    }

    const movie = moviesRepository.createMovie(input);
    logger.info('Pelicula creada', { id: movie.id, title: movie.title });
    const eventManager = await eventManagerClient.emitEvent({
      action: 'CREATE',
      title: 'Película agregada a cartelera PoliMovie',
      description: `Se agregó "${movie.title}" en ${movie.room} (${movie.showtime}, asiento ${movie.seat})`,
      payload: movie,
    });
    return { movie, eventManager };
  }

  async function updateMovie(id, patch) {
    const updated = moviesRepository.updateMovie(id, patch || {});
    if (!updated) {
      logger.warn('Intento de actualizar pelicula inexistente', { id });
      return null;
    }

    logger.info('Pelicula actualizada', { id: updated.id, title: updated.title });
    const eventManager = await eventManagerClient.emitEvent({
      action: 'UPDATE',
      title: 'Película actualizada en PoliMovie',
      description: `Se actualizó "${updated.title}" (${updated.room}, ${updated.showtime}, asiento ${updated.seat})`,
      payload: updated,
    });
    return { movie: updated, eventManager };
  }

  async function deleteMovie(id) {
    const removed = moviesRepository.deleteMovie(id);
    if (!removed) {
      logger.warn('Intento de eliminar pelicula inexistente', { id });
      return null;
    }

    logger.info('Pelicula eliminada', { id: removed.id, title: removed.title });
    const eventManager = await eventManagerClient.emitEvent({
      action: 'DELETE',
      title: 'Película eliminada de cartelera PoliMovie',
      description: `Se eliminó "${removed.title}" (${removed.room}) de la cartelera`,
      payload: { id: removed.id, title: removed.title, room: removed.room },
    });
    return { deleted: removed, eventManager };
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
  ValidationError,
  createMoviesService,
};
