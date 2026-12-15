/**
 * ZAYPON - Catálogo y Ventas de Postres Artesanales (Capa UI)
 * Consume la API REST local (/api/desserts) y muestra feedback visual del Hub
 */

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=600&q=80';

let desserts = [];
let pendingDeleteId = null;

const dessertGrid = document.getElementById('dessertGrid');
const emptyState = document.getElementById('emptyState');
const metricTotal = document.getElementById('metricTotal');
const metricPortions = document.getElementById('metricPortions');
const metricAvgPrice = document.getElementById('metricAvgPrice');
const loadingIndicator = document.getElementById('loadingIndicator');
const hubAlertBanner = document.getElementById('hubAlertBanner');
const hubAlertText = document.getElementById('hubAlertText');

const searchInput = document.getElementById('searchInput');
const categoryFilter = document.getElementById('categoryFilter');
const btnSearch = document.getElementById('btnSearch');
const btnClearFilter = document.getElementById('btnClearFilter');

const dessertModal = document.getElementById('dessertModal');
const dessertForm = document.getElementById('dessertForm');
const modalTitle = document.getElementById('modalTitle');
const dessertIdInput = document.getElementById('dessertId');
const dessertNameInput = document.getElementById('dessertName');
const dessertCategoryInput = document.getElementById('dessertCategory');
const dessertPriceInput = document.getElementById('dessertPrice');
const dessertPortionsInput = document.getElementById('dessertPortions');
const dessertDescriptionInput = document.getElementById('dessertDescription');
const dessertImageInput = document.getElementById('dessertImage');
const btnSubmitForm = document.getElementById('btnSubmitForm');
const btnOpenCreateModal = document.getElementById('btnOpenCreateModal');
const btnCloseModal = document.getElementById('btnCloseModal');
const btnCancelModal = document.getElementById('btnCancelModal');
const btnEmptyCreate = document.getElementById('btnEmptyCreate');

const deleteModal = document.getElementById('deleteModal');
const deleteDessertName = document.getElementById('deleteDessertName');
const btnConfirmDelete = document.getElementById('btnConfirmDelete');
const btnAbortDelete = document.getElementById('btnAbortDelete');
const btnCancelDeleteModal = document.getElementById('btnCancelDeleteModal');

const statusDot = document.getElementById('statusDot');
const statusLabel = document.getElementById('statusLabel');
const lastEventTime = document.getElementById('lastEventTime');
const lastEventAction = document.getElementById('lastEventAction');
const lastEventDescription = document.getElementById('lastEventDescription');
const lastEventPayload = document.getElementById('lastEventPayload');
const toastContainer = document.getElementById('toastContainer');

function setLoading(isLoading) {
  loadingIndicator.classList.toggle('hidden', !isLoading);
  btnSearch.disabled = isLoading;
  btnSubmitForm.disabled = isLoading;
  btnConfirmDelete.disabled = isLoading;
}

function showHubAlert(message) {
  if (!message) {
    hubAlertBanner.classList.add('hidden');
    hubAlertText.textContent = '';
    return;
  }
  hubAlertText.textContent = message;
  hubAlertBanner.classList.remove('hidden');
}

function setHubStatus(isOnline, label = null) {
  statusDot.className = `status-dot ${isOnline ? 'status-online' : 'status-offline'}`;
  statusLabel.textContent = isOnline
    ? 'Hub Conectado (3000)'
    : label || 'Hub Desconectado';
}

function updateMonitorFromHubResult(hubResult) {
  if (!hubResult || !hubResult.eventDto) return;

  const { eventDto, delivered, error } = hubResult;
  lastEventTime.textContent = new Date().toLocaleTimeString();
  lastEventAction.textContent = eventDto.action;
  lastEventAction.className = `meta-badge ${getBadgeClass(eventDto.action)}`;
  lastEventDescription.textContent = delivered
    ? eventDto.description
    : `${eventDto.description} (No entregado al Hub: ${error || 'Error de red'})`;
  lastEventPayload.textContent = JSON.stringify(eventDto.payload, null, 2);

  if (delivered) {
    setHubStatus(true);
    showHubAlert(null);
  } else {
    setHubStatus(false, 'Hub Sin Respuesta');
    showHubAlert(
      `La operacion se guardo localmente, pero epn-event-manager no respondio (${error || 'desconectado'}).`
    );
    showToast('Operacion guardada localmente; el Hub de eventos no respondio', 'error');
  }
}

function getBadgeClass(action) {
  switch (action) {
    case 'CREATE':
      return 'badge-create';
    case 'UPDATE':
      return 'badge-update';
    case 'DELETE':
      return 'badge-delete';
    case 'QUERY':
      return 'badge-query';
    default:
      return 'badge-neutral';
  }
}

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Error HTTP ${response.status}`);
  }
  return data;
}

async function checkHubHealth() {
  try {
    const data = await apiRequest('/api/hub/health');
    setHubStatus(Boolean(data.online));
    if (!data.online) {
      showHubAlert('El servicio epn-event-manager (puerto 3000) no esta disponible en este momento.');
    } else {
      showHubAlert(null);
    }
  } catch (error) {
    setHubStatus(false, 'Error de servidor');
    showHubAlert(`No se pudo verificar el estado del Hub: ${error.message}`);
  }
}

async function fetchCatalog(emitQuery = false) {
  setLoading(true);
  try {
    const params = new URLSearchParams({
      search: (searchInput.value || '').trim(),
      category: categoryFilter.value || 'ALL',
      emitQuery: String(emitQuery),
    });

    const data = await apiRequest(`/api/desserts?${params.toString()}`);
    desserts = data.items || [];
    renderCatalog(desserts, data.metrics);
    if (emitQuery && data.hubResult) {
      updateMonitorFromHubResult(data.hubResult);
    }
  } catch (error) {
    showToast(`No se pudo cargar el catalogo: ${error.message}`, 'error');
  } finally {
    setLoading(false);
  }
}

function renderCatalog(items, metrics) {
  dessertGrid.innerHTML = '';

  if (items.length === 0) {
    emptyState.classList.remove('hidden');
    dessertGrid.classList.add('hidden');
  } else {
    emptyState.classList.add('hidden');
    dessertGrid.classList.remove('hidden');
    items.forEach((dessert) => {
      dessertGrid.appendChild(createDessertCard(dessert));
    });
  }

  metricTotal.textContent = metrics ? metrics.total : items.length;
  metricPortions.textContent = metrics ? metrics.totalPortions : 0;
  metricAvgPrice.textContent = metrics ? `$${Number(metrics.averagePrice).toFixed(2)}` : '$0.00';
}

function createDessertCard(dessert) {
  const card = document.createElement('article');
  card.className = 'dessert-card';
  card.dataset.id = dessert.id;

  const imgSrc = dessert.imagen || FALLBACK_IMAGE;

  card.innerHTML = `
    <div class="card-media">
      <img
        src="${escapeHtml(imgSrc)}"
        alt="${escapeHtml(dessert.nombre)}"
        loading="lazy"
        onerror="this.onerror=null;this.src='${FALLBACK_IMAGE}';"
      >
      <span class="card-category-badge">${escapeHtml(dessert.categoria)}</span>
    </div>
    <div class="card-content">
      <h3 class="card-title">${escapeHtml(dessert.nombre)}</h3>
      <p class="card-description">${escapeHtml(dessert.descripcion)}</p>
      <div class="card-data-row">
        <span class="price-tag">$${Number(dessert.precio).toFixed(2)}</span>
        <span class="stock-tag">${dessert.porciones} porciones disp.</span>
      </div>
      <div class="card-actions">
        <button type="button" class="btn btn-outline btn-edit" data-id="${dessert.id}">Editar</button>
        <button type="button" class="btn btn-subtle btn-delete" data-id="${dessert.id}">Eliminar</button>
      </div>
    </div>
  `;

  card.querySelector('.btn-edit').addEventListener('click', () => openEditModal(dessert.id));
  card.querySelector('.btn-delete').addEventListener('click', () => openDeleteModal(dessert.id));
  return card;
}

function openCreateModal() {
  dessertForm.reset();
  dessertIdInput.value = '';
  modalTitle.textContent = 'Nuevo Postre Artesanal';
  dessertModal.classList.remove('hidden');
  dessertNameInput.focus();
}

function openEditModal(id) {
  const dessert = desserts.find((d) => d.id === Number(id));
  if (!dessert) return;

  dessertIdInput.value = dessert.id;
  dessertNameInput.value = dessert.nombre;
  dessertCategoryInput.value = dessert.categoria;
  dessertPriceInput.value = dessert.precio;
  dessertPortionsInput.value = dessert.porciones;
  dessertDescriptionInput.value = dessert.descripcion;
  dessertImageInput.value = dessert.imagen || '';

  modalTitle.textContent = 'Editar Postre Artesanal';
  dessertModal.classList.remove('hidden');
}

function closeModal() {
  dessertModal.classList.add('hidden');
  dessertForm.reset();
}

function openDeleteModal(id) {
  const dessert = desserts.find((d) => d.id === Number(id));
  if (!dessert) return;

  pendingDeleteId = dessert.id;
  deleteDessertName.textContent = dessert.nombre;
  deleteModal.classList.remove('hidden');
}

function closeDeleteModal() {
  pendingDeleteId = null;
  deleteModal.classList.add('hidden');
}

dessertForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const idVal = dessertIdInput.value;
  const isEditing = Boolean(idVal);

  const payload = {
    nombre: dessertNameInput.value.trim(),
    categoria: dessertCategoryInput.value,
    precio: parseFloat(dessertPriceInput.value),
    porciones: parseInt(dessertPortionsInput.value, 10),
    descripcion: dessertDescriptionInput.value.trim(),
    imagen: dessertImageInput.value.trim() || FALLBACK_IMAGE,
  };

  setLoading(true);
  try {
    const endpoint = isEditing ? `/api/desserts/${Number(idVal)}` : '/api/desserts';
    const method = isEditing ? 'PUT' : 'POST';
    const result = await apiRequest(endpoint, {
      method,
      body: JSON.stringify(payload),
    });

    closeModal();
    showToast(
      isEditing
        ? `Postre '${result.dessert.nombre}' actualizado con exito`
        : `Nuevo postre '${result.dessert.nombre}' agregado al catalogo`,
      'success'
    );
    updateMonitorFromHubResult(result.hubResult);
    await fetchCatalog(false);
  } catch (error) {
    showToast(`Error al guardar: ${error.message}`, 'error');
  } finally {
    setLoading(false);
  }
});

btnConfirmDelete.addEventListener('click', async () => {
  if (pendingDeleteId === null) return;

  setLoading(true);
  try {
    const result = await apiRequest(`/api/desserts/${pendingDeleteId}`, {
      method: 'DELETE',
    });
    closeDeleteModal();
    showToast(`Postre '${result.dessert.nombre}' eliminado del catalogo`, 'info');
    updateMonitorFromHubResult(result.hubResult);
    await fetchCatalog(false);
  } catch (error) {
    showToast(`Error al eliminar: ${error.message}`, 'error');
  } finally {
    setLoading(false);
  }
});

function setupEventListeners() {
  btnOpenCreateModal.addEventListener('click', openCreateModal);
  btnEmptyCreate.addEventListener('click', openCreateModal);
  btnCloseModal.addEventListener('click', closeModal);
  btnCancelModal.addEventListener('click', closeModal);

  btnAbortDelete.addEventListener('click', closeDeleteModal);
  btnCancelDeleteModal.addEventListener('click', closeDeleteModal);

  btnSearch.addEventListener('click', () => fetchCatalog(true));
  categoryFilter.addEventListener('change', () => fetchCatalog(true));
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      fetchCatalog(true);
    }
  });

  btnClearFilter.addEventListener('click', () => {
    searchInput.value = '';
    categoryFilter.value = 'ALL';
    fetchCatalog(true);
  });

  window.addEventListener('click', (e) => {
    if (e.target === dessertModal) closeModal();
    if (e.target === deleteModal) closeDeleteModal();
  });
}

function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    setTimeout(() => toast.remove(), 250);
  }, 3200);
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

document.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  fetchCatalog(false);
  checkHubHealth();
});
