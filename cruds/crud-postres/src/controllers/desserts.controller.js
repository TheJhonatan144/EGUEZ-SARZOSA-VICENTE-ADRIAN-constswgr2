const { HTTP_STATUS } = require('../config/constants');
const { readJsonBody, sendJson } = require('../utils/http');

class DessertsController {
  constructor(dessertsService) {
    this.dessertsService = dessertsService;
  }

  async getAll(req, res, url) {
    const search = url.searchParams.get('search') || '';
    const category = url.searchParams.get('category') || 'ALL';
    const emitQuery = url.searchParams.get('emitQuery') === 'true';

    const result = await this.dessertsService.listDesserts({ search, category, emitQuery });
    sendJson(res, HTTP_STATUS.OK, result);
  }

  async create(req, res) {
    const body = await readJsonBody(req);
    const result = await this.dessertsService.createDessert(body);
    sendJson(res, HTTP_STATUS.CREATED, result);
  }

  async update(req, res, id) {
    const body = await readJsonBody(req);
    const result = await this.dessertsService.updateDessert(id, body);
    sendJson(res, HTTP_STATUS.OK, result);
  }

  async remove(req, res, id) {
    const result = await this.dessertsService.deleteDessert(id);
    sendJson(res, HTTP_STATUS.OK, result);
  }

  async getHubHealth(req, res) {
    const health = await this.dessertsService.checkHubHealth();
    sendJson(res, HTTP_STATUS.OK, health);
  }
}

module.exports = { DessertsController };
