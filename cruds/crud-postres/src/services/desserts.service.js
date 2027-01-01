const {
  EVENT_ACTIONS,
  FALLBACK_IMAGE_URL,
  HTTP_STATUS,
  VALID_CATEGORIES,
} = require('../config/constants');
const { createLogger } = require('../utils/logger');

function createHttpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function validateDessertInput(input) {
  const nombre = String(input?.nombre ?? '').trim();
  const categoria = String(input?.categoria ?? '').trim();
  const precio = Number(input?.precio);
  const porciones = Number(input?.porciones);
  const descripcion = String(input?.descripcion ?? '').trim();
  const imagen = String(input?.imagen ?? '').trim() || FALLBACK_IMAGE_URL;

  if (!nombre) {
    throw createHttpError('El nombre del postre es obligatorio', HTTP_STATUS.BAD_REQUEST);
  }
  if (!VALID_CATEGORIES.includes(categoria)) {
    throw createHttpError('La categoria seleccionada no es valida', HTTP_STATUS.BAD_REQUEST);
  }
  if (!Number.isFinite(precio) || precio <= 0) {
    throw createHttpError('El precio debe ser un numero mayor a cero', HTTP_STATUS.BAD_REQUEST);
  }
  if (!Number.isInteger(porciones) || porciones < 1) {
    throw createHttpError('Las porciones deben ser un entero mayor o igual a 1', HTTP_STATUS.BAD_REQUEST);
  }
  if (!descripcion) {
    throw createHttpError('La descripcion artesanal es obligatoria', HTTP_STATUS.BAD_REQUEST);
  }

  return { nombre, categoria, precio, porciones, descripcion, imagen };
}

function calculateMetrics(items) {
  const total = items.length;
  const totalPortions = items.reduce((sum, item) => sum + (Number(item.porciones) || 0), 0);
  const averagePrice =
    total > 0
      ? Number((items.reduce((sum, item) => sum + (Number(item.precio) || 0), 0) / total).toFixed(2))
      : 0;

  return { total, totalPortions, averagePrice };
}

class DessertsService {
  constructor({
    repository,
    eventClient,
    logger = createLogger('DessertsService'),
  }) {
    this.repository = repository;
    this.eventClient = eventClient;
    this.logger = logger;
  }

  filterItems(items, search = '', category = 'ALL') {
    const query = String(search || '').trim().toLowerCase();
    const cat = String(category || 'ALL').trim();

    return items.filter((item) => {
      const matchCategory = cat === 'ALL' || item.categoria === cat;
      const matchQuery =
        !query ||
        item.nombre.toLowerCase().includes(query) ||
        item.descripcion.toLowerCase().includes(query);
      return matchCategory && matchQuery;
    });
  }

  async listDesserts({ search = '', category = 'ALL', emitQuery = false } = {}) {
    this.logger.debug('Consultando catalogo de postres', { search, category, emitQuery });
    const allItems = this.repository.findAll();
    const items = this.filterItems(allItems, search, category);
    const metrics = calculateMetrics(items);

    let hubResult = null;
    if (emitQuery) {
      const normalizedQuery = String(search || '').trim();
      hubResult = await this.eventClient.emitEvent({
        action: EVENT_ACTIONS.QUERY,
        title: 'Consulta en catalogo de postres',
        description: `Filtro aplicado: texto '${normalizedQuery || 'todos'}', categoria '${category}', ${items.length} postre(s) encontrado(s)`,
        payload: {
          criterioBusqueda: normalizedQuery || null,
          categoriaSeleccionada: category,
          totalEncontrados: items.length,
        },
      });
    }

    return { items, metrics, hubResult };
  }

  async createDessert(input) {
    const validated = validateDessertInput(input);
    const created = this.repository.create(validated);
    this.logger.info('Postre creado en catalogo', { id: created.id, nombre: created.nombre });

    const hubResult = await this.eventClient.emitEvent({
      action: EVENT_ACTIONS.CREATE,
      title: 'Postre artesanal registrado',
      description: `Se agrego '${created.nombre}' ($${created.precio.toFixed(2)}) a la categoria ${created.categoria}`,
      payload: created,
    });

    return { dessert: created, hubResult };
  }

  async updateDessert(id, input) {
    const validated = validateDessertInput(input);
    const updated = this.repository.update(id, validated);
    if (!updated) {
      this.logger.warn('Intento de actualizar postre inexistente', { id });
      throw createHttpError(`Postre con id ${id} no encontrado`, HTTP_STATUS.NOT_FOUND);
    }

    this.logger.info('Postre actualizado en catalogo', { id: updated.id, nombre: updated.nombre });
    const hubResult = await this.eventClient.emitEvent({
      action: EVENT_ACTIONS.UPDATE,
      title: 'Postre artesanal actualizado',
      description: `Se modificaron los datos y stock de '${updated.nombre}' (ID: ${updated.id})`,
      payload: updated,
    });

    return { dessert: updated, hubResult };
  }

  async deleteDessert(id) {
    const removed = this.repository.delete(id);
    if (!removed) {
      this.logger.warn('Intento de eliminar postre inexistente', { id });
      throw createHttpError(`Postre con id ${id} no encontrado`, HTTP_STATUS.NOT_FOUND);
    }

    this.logger.info('Postre eliminado del catalogo', { id: removed.id, nombre: removed.nombre });
    const hubResult = await this.eventClient.emitEvent({
      action: EVENT_ACTIONS.DELETE,
      title: 'Postre artesanal eliminado',
      description: `Se retiro '${removed.nombre}' (ID: ${removed.id}) del catalogo de venta`,
      payload: {
        id: removed.id,
        nombre: removed.nombre,
        categoria: removed.categoria,
      },
    });

    return { dessert: removed, hubResult };
  }

  async checkHubHealth() {
    return this.eventClient.checkHealth();
  }
}

module.exports = {
  DessertsService,
  validateDessertInput,
  calculateMetrics,
  createHttpError,
};
