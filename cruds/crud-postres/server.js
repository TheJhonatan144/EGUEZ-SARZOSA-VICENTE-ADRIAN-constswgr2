const http = require('node:http');
const { SERVER_PORT, HUB_BASE_URL } = require('./src/config/constants');
const { createApp } = require('./src/app');
const { createLogger } = require('./src/utils/logger');

const logger = createLogger('Server');
const requestHandler = createApp();
const server = http.createServer(requestHandler);

server.listen(SERVER_PORT, () => {
  logger.info('Servidor Zaypon iniciado', {
    port: SERVER_PORT,
    url: `http://localhost:${SERVER_PORT}`,
    hubUrl: HUB_BASE_URL,
  });
});
