const http = require('node:http');
const { PORT } = require('./src/config/constants');
const { createApp } = require('./src/app');
const { createLogger } = require('./src/utils/logger');

const logger = createLogger('PoliMovieServer');
const { requestHandler, eventManagerClient } = createApp();
const server = http.createServer(requestHandler);

server.listen(PORT, () => {
  logger.info(`PoliMovie Portal corriendo en http://localhost:${PORT}`);
  logger.info(
    `Conectado de forma desacoplada a EPN Event Manager en ${eventManagerClient.EVENT_MANAGER_URL}`,
  );
});
