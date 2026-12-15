'use strict';

/* Dashboard vanilla: consume /api/competidores y registra cada petición CRUD. */

const API_BASE = '/api/competidores';
const HEALTH_URL = '/health';

const BELT_LABELS = {
  blanco: 'Blanco', amarillo: 'Amarillo', naranja: 'Naranja', verde: 'Verde',
  azul: 'Azul', marron: 'Marrón', negro: 'Negro',
};
const STATE_LABELS = {
  inscrito: 'Inscrito', confirmado: 'Confirmado', en_combate: 'En combate',
  eliminado: 'Eliminado', retirado: 'Retirado',
};
const CATEGORY_LABELS = { ligero: 'Ligero', medio: 'Medio', pesado: 'Pesado' };
const MEDAL_LABELS = { ninguna: 'Sin medalla', oro: '🥇 Oro', plata: '🥈 Plata', bronce: '🥉 Bronce' };

const $ = (id) => document.getElementById(id);
const els = {
  connection: $('connection'), connectionLabel: $('connection-label'),
  createForm: $('create-form'), belt: $('cinturon'), beltPreview: $('belt-preview'),
  createResult: $('create-result'), btnSample: $('btn-sample'),
  body: $('competidores-body'), empty: $('empty-state'), footer: $('table-footer'), stats: $('stats'),
  filters: {
    modalidad: $('f-modalidad'), cinturon: $('f-cinturon'),
    estado: $('f-estado'), torneoId: $('f-torneo'),
  },
  btnReload: $('btn-reload'),
  logList: $('log-list'), logCount: $('log-count'), btnClearLog: $('btn-clear-log'),
  editDialog: $('edit-dialog'), editForm: $('edit-form'),
  confirmDialog: $('confirm-dialog'), confirmText: $('confirm-text'), btnConfirmDelete: $('btn-confirm-delete'),
  toast: $('toast'),
};

const state = { competidores: [], total: 0, editingId: null, deletingId: null, logs: 0 };

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[ch]);
}

function clockTime(date = new Date()) {
  return date.toLocaleTimeString('es-ES', { hour12: false });
}

function extractError(payload) {
  const error = payload && payload.error;
  if (!error) return payload?.message || 'Respuesta inesperada del servidor';
  if (Array.isArray(error.details) && error.details.length > 0) {
    return `${error.message}: ${error.details.join('; ')}`;
  }
  return error.message || error.code || 'Error desconocido';
}

/* ---------- Bitácora ---------- */

function appendLog(entry) {
  const { action, method, path, status, ok, detail, elapsed } = entry;
  if (state.logs === 0) els.logList.replaceChildren();

  const item = document.createElement('div');
  item.className = `log-item action-${action}`;

  const top = document.createElement('div');
  top.className = 'log-top';
  const time = document.createElement('span');
  time.className = 'log-time';
  time.textContent = clockTime();
  const badge = document.createElement('span');
  badge.className = 'log-action';
  badge.textContent = action;
  const statusBadge = document.createElement('span');
  statusBadge.className = `log-status${ok ? '' : ' is-error'}`;
  statusBadge.textContent = status ? `${status} ${ok ? 'OK' : 'ERR'}` : 'SIN RESPUESTA';
  top.append(time, badge, statusBadge);

  const endpoint = document.createElement('div');
  endpoint.className = 'log-endpoint';
  const methodSpan = document.createElement('span');
  methodSpan.className = 'method';
  methodSpan.textContent = `${method} `;
  endpoint.append(methodSpan, document.createTextNode(path));

  const detailEl = document.createElement('div');
  detailEl.className = `log-detail${ok ? '' : ' is-error'}`;
  detailEl.textContent = `${detail || 'Sin detalles'} · ${elapsed} ms`;

  item.append(top, endpoint, detailEl);
  els.logList.prepend(item);
  while (els.logList.children.length > 40) els.logList.lastElementChild.remove();

  state.logs += 1;
  els.logCount.textContent = `${state.logs} evento${state.logs === 1 ? '' : 's'}`;
}

/**
 * Ejecuta una petición y deja constancia en la bitácora (incluso si falla).
 * describe(result) genera el texto descriptivo usando la respuesta HTTP.
 */
async function request({ method, path, body, action, describe }) {
  const started = performance.now();
  let status = 0;
  let ok = false;
  let payload = null;
  let networkError = null;

  try {
    const response = await fetch(path, {
      method,
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    status = response.status;
    ok = response.ok;
    if (status !== 204) {
      const text = await response.text();
      try { payload = text ? JSON.parse(text) : null; }
      catch { payload = { message: text }; }
    }
  } catch (error) {
    networkError = error?.message || 'Error de red';
  }

  const elapsed = Math.round(performance.now() - started);
  const detail = networkError || (ok ? (describe?.(payload) || 'Operación completada') : extractError(payload));
  appendLog({ action, method, path, status, ok, detail, elapsed });

  return { ok, status, payload, data: payload?.data ?? null, error: ok ? null : detail };
}

/* ---------- Conexión en vivo ---------- */

function setConnection(mode, label) {
  els.connection.className = `connection is-${mode}`;
  els.connectionLabel.textContent = label;
}

async function checkConnection() {
  try {
    const response = await fetch(HEALTH_URL, { cache: 'no-store' });
    const payload = await response.json().catch(() => ({}));
    if (response.ok && payload.status === 'ok') {
      setConnection('online', `En vivo · ${clockTime()}`);
    } else {
      setConnection('offline', 'Backend no disponible');
    }
  } catch {
    setConnection('offline', 'Sin conexión con :3001');
  }
}

/* ---------- Notificaciones ---------- */

let toastTimer;
function toast(message, isError = false) {
  clearTimeout(toastTimer);
  els.toast.textContent = message;
  els.toast.className = `toast${isError ? ' is-error' : ''}`;
  els.toast.hidden = false;
  toastTimer = setTimeout(() => { els.toast.hidden = true; }, 3800);
}

/* ---------- Listado y render ---------- */

function activeFilters() {
  return Object.entries(els.filters)
    .filter(([, input]) => input.value.trim() !== '')
    .map(([key, input]) => [key, input.value.trim()]);
}

async function loadCompetidores() {
  const params = new URLSearchParams({ limit: '100' });
  for (const [key, value] of activeFilters()) params.set(key, value);
  const path = `${API_BASE}?${params.toString()}`;

  const result = await request({
    method: 'GET', path, action: 'QUERY',
    describe: (payload) => {
      const filterText = activeFilters().map(([k, v]) => `${k}=${v}`).join(', ') || 'sin filtros';
      return `${payload?.total ?? 0} resultado(s) · ${filterText}`;
    },
  });

  if (result.ok && result.payload) {
    state.competidores = Array.isArray(result.payload.data) ? result.payload.data : [];
    state.total = Number(result.payload.total ?? state.competidores.length);
    renderTable();
  } else if (!result.ok) {
    toast(result.error, true);
  }
}

function renderStats() {
  const list = state.competidores;
  const enCombate = list.filter((c) => c.estado === 'en_combate').length;
  const medallistas = list.filter((c) => c.medalla).length;
  els.stats.innerHTML = `
    <span class="stat-chip"><strong>${list.length}</strong> visibles</span>
    <span class="stat-chip"><strong>${enCombate}</strong> en combate</span>
    <span class="stat-chip is-gold"><strong>${medallistas}</strong> medallistas</span>
  `;
}

function options(values, labels, selected) {
  return values.map((value) =>
    `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(labels[value] ?? value)}</option>`,
  ).join('');
}

function renderTable() {
  const list = state.competidores;
  renderStats();

  if (list.length === 0) {
    els.body.replaceChildren();
    els.empty.hidden = false;
  } else {
    els.empty.hidden = true;
    els.body.innerHTML = list.map((c) => {
      const id = esc(c.id);
      const initials = esc(`${c.nombre?.[0] || ''}${c.apellido?.[0] || ''}`.toUpperCase());
      const fullName = `${esc(c.nombre)} ${esc(c.apellido)}`;
      const belt = c.cinturon in BELT_LABELS ? c.cinturon : 'blanco';
      const medal = c.medalla || 'ninguna';
      const estado = c.estado in STATE_LABELS ? c.estado : 'inscrito';
      return `
        <tr>
          <td>
            <div class="who">
              <span class="avatar">${initials}</span>
              <div>
                <div class="who-name">${fullName}</div>
                <div class="who-meta">${c.sexo === 'F' ? 'Femenino' : 'Masculino'} · ${esc(c.torneoId)}</div>
              </div>
            </div>
          </td>
          <td><span class="belt belt-${belt}">${BELT_LABELS[belt]}</span></td>
          <td>${c.modalidad === 'kata' ? 'Kata' : 'Kumite'}</td>
          <td>
            <span class="peso-value">${esc(c.pesoKg)} kg</span>
            <span class="cat-pill">${CATEGORY_LABELS[c.categoriaPeso] || esc(c.categoriaPeso)}</span>
          </td>
          <td>
            <select class="cell-select is-${estado}" data-id="${id}" data-field="estado" aria-label="Estado de ${fullName}">
              ${options(Object.keys(STATE_LABELS), STATE_LABELS, estado)}
            </select>
          </td>
          <td>
            <select class="cell-select is-${medal}" data-id="${id}" data-field="medalla" aria-label="Medalla de ${fullName}">
              ${options(Object.keys(MEDAL_LABELS), MEDAL_LABELS, medal)}
            </select>
          </td>
          <td>
            <div class="row-actions">
              <button class="action-icon" type="button" data-action="edit" data-id="${id}" title="Editar datos" aria-label="Editar a ${fullName}">
                <svg viewBox="0 0 20 20" fill="none"><path d="m4 13 8.7-8.7a2 2 0 0 1 2.8 2.8L6.8 16H4v-3Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" /></svg>
              </button>
              <button class="action-icon is-delete" type="button" data-action="delete" data-id="${id}" title="Eliminar inscripción" aria-label="Eliminar a ${fullName}">
                <svg viewBox="0 0 20 20" fill="none"><path d="M4 6h12M8 6V4h4v2m-7 0 1 10h8l1-10M8.5 9v4m3-4v4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
              </button>
            </div>
          </td>
        </tr>`;
    }).join('');
  }

  els.footer.textContent = `Mostrando ${list.length} de ${state.total} inscripciones · actualizado ${clockTime()}`;
}

function replaceLocal(updated) {
  if (!updated) return;
  const index = state.competidores.findIndex((c) => c.id === updated.id);
  if (index !== -1) state.competidores[index] = updated;
  renderTable();
}

function findCompetidor(id) {
  return state.competidores.find((c) => c.id === id);
}

/* ---------- Acciones CRUD ---------- */

function updateBeltPreview() {
  const value = els.belt.value;
  els.beltPreview.className = `belt belt-${value}`;
  els.beltPreview.textContent = BELT_LABELS[value] || value;
}

function formBody(form, prefix = '') {
  const field = (name) => form.querySelector(`[name="${name}"]`);
  const sexo = form.querySelector('input[name="sexo"]:checked');
  return {
    nombre: field('nombre').value.trim(),
    apellido: field('apellido').value.trim(),
    edad: Number(field('edad').value),
    pesoKg: Number(field('pesoKg').value),
    cinturon: field('cinturon').value,
    modalidad: field('modalidad').value,
    sexo: sexo ? sexo.value : 'M',
    torneoId: field('torneoId').value.trim(),
  };
}

els.createForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const body = formBody(els.createForm);
  const result = await request({
    method: 'POST', path: API_BASE, body, action: 'CREATE',
    describe: (payload) => {
      const c = payload?.data || {};
      return `${c.nombre || body.nombre} ${c.apellido || body.apellido} · categoría ${c.categoriaPeso || '—'}`;
    },
  });

  if (result.ok && result.data) {
    const c = result.data;
    els.createResult.hidden = false;
    els.createResult.innerHTML = `Inscripción guardada · <strong>Categoría de peso: ${esc(CATEGORY_LABELS[c.categoriaPeso] || c.categoriaPeso)}</strong> (${esc(c.pesoKg)} kg)`;
    toast(`${c.nombre} ${c.apellido} inscrito · categoría ${CATEGORY_LABELS[c.categoriaPeso] || c.categoriaPeso}`);
    els.createForm.reset();
    updateBeltPreview();
    await loadCompetidores();
  } else {
    toast(result.error, true);
  }
});

els.btnSample.addEventListener('click', () => {
  els.createForm.nombre.value = 'Juan';
  els.createForm.apellido.value = 'Pérez';
  els.createForm.edad.value = '16';
  els.createForm.pesoKg.value = '62.5';
  els.belt.value = 'azul';
  els.createForm.modalidad.value = 'kumite';
  els.createForm.querySelector('input[name="sexo"][value="M"]').checked = true;
  els.createForm.torneoId.value = 'torneo-2026-01';
  updateBeltPreview();
});

els.belt.addEventListener('change', updateBeltPreview);

for (const input of Object.values(els.filters)) {
  input.addEventListener('change', loadCompetidores);
  if (input.tagName === 'INPUT') {
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); loadCompetidores(); }
    });
  }
}
els.btnReload.addEventListener('click', loadCompetidores);

els.body.addEventListener('change', async (event) => {
  const select = event.target;
  if (!(select instanceof HTMLSelectElement) || !select.dataset.field) return;
  const { id, field } = select.dataset;
  const competidor = findCompetidor(id);
  const raw = select.value;
  const value = field === 'medalla' && raw === 'ninguna' ? null : raw;
  const label = field === 'estado' ? STATE_LABELS[raw] : MEDAL_LABELS[raw];

  const result = await request({
    method: 'PATCH', path: `${API_BASE}/${encodeURIComponent(id)}`,
    body: { [field]: value }, action: 'UPDATE',
    describe: (payload) => {
      const c = payload?.data || competidor || {};
      return `${c.nombre || ''} ${c.apellido || ''} · ${field}: ${label}`.trim();
    },
  });

  if (result.ok) {
    replaceLocal(result.data);
    toast(`${label} actualizado correctamente`);
  } else {
    toast(result.error, true);
    renderTable();
  }
});

els.body.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const competidor = findCompetidor(button.dataset.id);
  if (!competidor) return;
  if (button.dataset.action === 'edit') openEdit(competidor);
  if (button.dataset.action === 'delete') openConfirm(competidor);
});

function openEdit(competidor) {
  state.editingId = competidor.id;
  const values = {
    nombre: competidor.nombre, apellido: competidor.apellido,
    edad: competidor.edad, pesoKg: competidor.pesoKg,
    cinturon: competidor.cinturon, modalidad: competidor.modalidad,
    torneoId: competidor.torneoId,
  };
  for (const [name, value] of Object.entries(values)) {
    const input = els.editForm.querySelector(`[name="${name}"]`);
    if (input) input.value = value ?? '';
  }
  const sexo = els.editForm.querySelector(`input[name="sexo"][value="${competidor.sexo}"]`);
  if (sexo) sexo.checked = true;
  els.editDialog.showModal();
}

els.editForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!state.editingId) return;
  const body = formBody(els.editForm);
  const result = await request({
    method: 'PATCH', path: `${API_BASE}/${encodeURIComponent(state.editingId)}`,
    body, action: 'UPDATE',
    describe: (payload) => {
      const c = payload?.data || body;
      return `${c.nombre || ''} ${c.apellido || ''} · categoría ${c.categoriaPeso || '—'}`;
    },
  });

  if (result.ok) {
    replaceLocal(result.data);
    toast('Datos del competidor actualizados');
    els.editDialog.close();
    state.editingId = null;
  } else {
    toast(result.error, true);
  }
});

function openConfirm(competidor) {
  state.deletingId = competidor.id;
  els.confirmText.textContent = `Se eliminará la inscripción de ${competidor.nombre} ${competidor.apellido} del torneo ${competidor.torneoId}.`;
  els.confirmDialog.showModal();
}

els.btnConfirmDelete.addEventListener('click', async () => {
  if (!state.deletingId) return;
  const id = state.deletingId;
  const competidor = findCompetidor(id);
  const result = await request({
    method: 'DELETE', path: `${API_BASE}/${encodeURIComponent(id)}`, action: 'DELETE',
    describe: () => `${competidor?.nombre || ''} ${competidor?.apellido || ''} · inscripción eliminada`.trim(),
  });

  if (result.ok) {
    state.competidores = state.competidores.filter((c) => c.id !== id);
    state.total = Math.max(0, state.total - 1);
    renderTable();
    toast('Inscripción eliminada (204 No Content)');
    els.confirmDialog.close();
  } else {
    toast(result.error, true);
  }
  state.deletingId = null;
});

for (const button of document.querySelectorAll('[data-close-dialog]')) {
  button.addEventListener('click', () => button.closest('dialog').close());
}
for (const dialog of [els.editDialog, els.confirmDialog]) {
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
}

els.btnClearLog.addEventListener('click', () => {
  state.logs = 0;
  els.logList.innerHTML = '<p class="log-placeholder">Las peticiones CRUD aparecerán aquí en tiempo real.</p>';
  els.logCount.textContent = '0 eventos';
});

updateBeltPreview();
checkConnection();
loadCompetidores();
setInterval(checkConnection, 10000);
