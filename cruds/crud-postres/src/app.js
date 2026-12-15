const { HTTP_STATUS, PUBLIC_DIR_PATH } = require('./config/constants');
const { DessertsRepository } = require('./repositories/desserts.repository');
const { EventManagerClient } = require('./clients/event-manager.client');
const { DessertsService } = require('./services/desserts.service');
const { DessertsController } = require('./controllers/desserts.controller');
const { sendJson, serveStaticFile } = require('./utils/http');
const { createLogger } = require('./utils/logger');

function createApp({
  dataFilePath,
  publicDirPath = PUBLIC_DIR_PATH,
  eventClient,
  logger = createLogger('App'),
} = {}) {
  const repository = new DessertsRepository(dataFilePath);
  const client = eventClient || new EventManagerClient();
  const service = new DessertsService({ repository, eventClient: client });
  const controller = new DessertsController(service);

  const handleApiRoute = async (req, res, url) => {
    const { pathname } = url;

    if (req.method === 'GET' && pathname === '/api/hub/health') {
      await controller.getHubHealth(req, res);
      return true;
    }
    if (req.method === 'GET' && pathname === '/api/desserts') {
      await controller.getAll(req, res, url);
      return true;
    }
    if (req.method === 'POST' && pathname === '/api/desserts') {
      await controller.create(req, res);
      return true;
    }

    const idMatch = pathname.match(/^\/api\/desserts\/(\d+)$/);
    if (idMatch) {
      const id = Number(idMatch[1]);
      if (req.method === 'PUT') {
        await controller.update(req, res, id);
        return true;
      }
      if (req.method === 'DELETE') {
        await controller.remove(req, res, id);
        return true;
      }
    }

    return false;
  };

  return async (req, res) => {
    if (req.method === 'OPTIONS') {
      sendJson(res, HTTP_STATUS.OK, { ok: true });
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    logger.debug('Solicitud HTTP recibida', { method: req.method, path: url.pathname });

    try {
      if (url.pathname.startsWith('/api/')) {
        const handled = await handleApiRoute(req, res, url);
        if (!handled) {
          sendJson(res, HTTP_STATUS.NOT_FOUND, { error: 'Endpoint no encontrado' });
        }
        return;
      }

      const served = serveStaticFile(res, publicDirPath, url.pathname);
      if (!served) {
        sendJson(res, HTTP_STATUS.NOT_FOUND, { error: 'Recurso no encontrado' });
      }
    } catch (error) {
      const status = error.statusCode || HTTP_STATUS.INTERNAL_ERROR;
      if (status >= HTTP_STATUS.INTERNAL_ERROR) {
        logger.error('Error interno en el servidor', { message: error.message, stack: error.stack });
      } else {
        logger.warn('Solicitud rechazada por validacion o recurso faltante', { status, message: error.message });
      }
      sendJson(res, status, { error: error.message });
    }
  };
}

module.exports = { createApp };
