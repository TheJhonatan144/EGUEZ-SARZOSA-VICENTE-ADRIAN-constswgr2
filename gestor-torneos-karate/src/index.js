const app = require('./app');
const db = require('./db');
const { port, eventManagerUrl, dbPath } = require('./config');

const server = app.listen(port, () => {
  console.log(`Gestor de Torneos de Karate escuchando en http://localhost:${port}`);
  console.log(`Event Manager: ${eventManagerUrl}`);
  console.log(`SQLite: ${dbPath}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
