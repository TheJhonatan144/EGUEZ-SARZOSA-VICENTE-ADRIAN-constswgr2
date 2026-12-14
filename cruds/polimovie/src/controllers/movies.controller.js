const { readBody, sendJson } = require('../utils/http');

function createMoviesController({ moviesService, eventManagerClient }) {
  async function handleLogs(url, res) {
    const source = url.searchParams.get('source') || '';
    const result = await eventManagerClient.fetchLogsAndStats(source);
    sendJson(res, result.online ? 200 : 503, result);
  }

  async function handleRequest(req, res, url) {
    const { pathname } = url;

    if (req.method === 'GET' && pathname === '/api/event-manager/logs') {
      await handleLogs(url, res);
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/movies') {
      const search = url.searchParams.get('search') || '';
      sendJson(res, 200, await moviesService.listMovies(search));
      return true;
    }

    const match = pathname.match(/^\/api\/movies\/(\d+)$/);
    if (!match && req.method === 'POST' && pathname === '/api/movies') {
      const body = await readBody(req);
      sendJson(res, 201, await moviesService.createMovie(body));
      return true;
    }

    if (!match) return false;
    const id = match[1];

    if (req.method === 'GET') {
      const result = await moviesService.getMovieById(id);
      sendJson(res, result ? 200 : 404, result || { error: 'Película no encontrada' });
      return true;
    }

    if (req.method === 'PATCH' || req.method === 'PUT') {
      const body = await readBody(req);
      const result = await moviesService.updateMovie(id, body);
      sendJson(res, result ? 200 : 404, result || { error: 'Película no encontrada' });
      return true;
    }

    if (req.method === 'DELETE') {
      const result = await moviesService.deleteMovie(id);
      sendJson(res, result ? 200 : 404, result || { error: 'Película no encontrada' });
      return true;
    }

    return false;
  }

  return { handleRequest };
}

module.exports = { createMoviesController };
