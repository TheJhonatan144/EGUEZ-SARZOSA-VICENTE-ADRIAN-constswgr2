/**
 * ZAYPON - Catálogo y Ventas de Postres Artesanales
 * CRUD autocontenido con persistencia en localStorage y conexión obligatoria con el Hub de eventos
 * Hub endpoint: http://localhost:3000/events
 */

const HUB_BASE_URL = 'http://localhost:3000';
const STORAGE_KEY = 'zaypon_postres';

// Respaldo de imagen elegante en caso de fallo de red en Unsplash
const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=600&q=80';

// 4 Postres artesanales precargados por defecto
const INITIAL_DESSERTS = [
  {
    id: 1,
    nombre: 'Pie de Vainilla y Gelatina',
    categoria: 'Pies y Tartaletas',
    precio: 3.75,
    porciones: 12,
    descripcion: 'Base crocante de galleta con suave crema de vainilla artesanal y cubierta brillante de gelatina de frutos rojos.',
    imagen: 'https://images.unsplash.com/photo-1519869325930-281384150729?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 2,
    nombre: 'Cheesecake de Maracuyá',
    categoria: 'Cheesecakes',
    precio: 4.50,
    porciones: 10,
    descripcion: 'Cremoso queso horneado al estilo New York bañado con coulis concentrado de maracuyá silvestre y semillas crujientes.',
    imagen: 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 3,
    nombre: 'Torta Húmeda de Chocolate',
    categoria: 'Tortas',
    precio: 4.25,
    porciones: 14,
    descripcion: 'Bizcocho denso impregnado con licor de cacao orgánico al 70%, relleno y cubierto con ganache sedoso.',
    imagen: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 4,
    nombre: 'Tiramisú Clásico',
    categoria: 'Postres Fríos',
    precio: 4.75,
    porciones: 8,
    descripcion: 'Capas de soletillas artesanales humedecidas en espresso recién tostado y suave crema de queso mascarpone.',
    imagen: 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=600&q=80'
  }
];

// Estado global de la aplicación en memoria
let desserts = [];
let pendingDeleteId = null;

// Elementos del DOM
const dessertGrid = document.getElementById('dessertGrid');
const emptyState = document.getElementById('emptyState');
const metricTotal = document.getElementById('metricTotal');
const metricPortions = document.getElementById('metricPortions');
const metricAvgPrice = document.getElementById('metricAvgPrice');

// Controles de búsqueda y filtros
const searchInput = document.getElementById('searchInput');
const categoryFilter = document.getElementById('categoryFilter');
const btnSearch = document.getElementById('btnSearch');
const btnClearFilter = document.getElementById('btnClearFilter');

// Modal Formulario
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
const btnOpenCreateModal = document.getElementById('btnOpenCreateModal');
const btnCloseModal = document.getElementById('btnCloseModal');
const btnCancelModal = document.getElementById('btnCancelModal');
const btnEmptyCreate = document.getElementById('btnEmptyCreate');

// Modal Eliminación
const deleteModal = document.getElementById('deleteModal');
const deleteDessertName = document.getElementById('deleteDessertName');
const btnConfirmDelete = document.getElementById('btnConfirmDelete');
const btnAbortDelete = document.getElementById('btnAbortDelete');
const btnCancelDeleteModal = document.getElementById('btnCancelDeleteModal');

// Monitor del Hub
const statusDot = document.getElementById('statusDot');
const statusLabel = document.getElementById('statusLabel');
const lastEventTime = document.getElementById('lastEventTime');
const lastEventAction = document.getElementById('lastEventAction');
const lastEventDescription = document.getElementById('lastEventDescription');
const lastEventPayload = document.getElementById('lastEventPayload');
const toastContainer = document.getElementById('toastContainer');

// ==========================================================================
// 1. Inicialización y Gestión de LocalStorage
// ==========================================================================

function initApp() {
  loadDesserts();
  setupEventListeners();
  renderCatalog();
  checkHubHealth();
}

function loadDesserts() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) {
    desserts = [...INITIAL_DESSERTS];
    saveDesserts(false); // Guardar sin disparar evento inicial
  } else {
    try {
      desserts = JSON.parse(stored);
    } catch (e) {
      console.error('Error parseando localStorage, restableciendo datos:', e);
      desserts = [...INITIAL_DESSERTS];
      saveDesserts(false);
    }
  }
}

function saveDesserts(triggerRender = true) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(desserts));
  if (triggerRender) {
    renderCatalog();
  }
}

// ==========================================================================
// 2. Conexión Obligatoria con el Hub de Eventos (localhost:3000)
// ==========================================================================

/**
 * Emite un evento al backend de eventos cumpliendo el contrato de CreateEventDto:
 * { source, entity, action, title, description, payload }
 */
async function emitHubEvent(action, title, description, payload) {
  const eventDto = {
    source: 'crud-postres',
    entity: 'postre',
    action: action.toUpperCase(),
    title: title,
    description: description,
    payload: payload
  };

  updateMonitorUI(eventDto);

  try {
    const response = await fetch(`${HUB_BASE_URL}/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(eventDto)
    });

    if (response.ok) {
      setHubStatus(true);
    } else {
      setHubStatus(false, `Error HTTP ${response.status}`);
    }
  } catch (error) {
    console.warn('El Hub de eventos no está disponible:', error.message);
    setHubStatus(false, 'Desconectado');
  }
}

/**
 * Consulta periódica / comprobación de salud del Hub
 */
async function checkHubHealth() {
  try {
    const response = await fetch(`${HUB_BASE_URL}/health`, { method: 'GET' });
    if (response.ok) {
      setHubStatus(true);
    } else {
      setHubStatus(false);
    }
  } catch (e) {
    setHubStatus(false);
  }
}

function setHubStatus(isOnline, label = null) {
  statusDot.className = 'status-dot ' + (isOnline ? 'status-online' : 'status-offline');
  statusLabel.textContent = isOnline 
    ? 'Hub Conectado (3000)' 
    : (label || 'Hub Desconectado');
}

function updateMonitorUI(eventDto) {
  lastEventTime.textContent = new Date().toLocaleTimeString();
  lastEventAction.textContent = eventDto.action;
  lastEventAction.className = 'meta-badge ' + getBadgeClass(eventDto.action);
  lastEventDescription.textContent = eventDto.description;
  lastEventPayload.textContent = JSON.stringify(eventDto.payload, null, 2);
}

function getBadgeClass(action) {
  switch (action) {
    case 'CREATE': return 'badge-create';
    case 'UPDATE': return 'badge-update';
    case 'DELETE': return 'badge-delete';
    case 'QUERY': return 'badge-query';
    default: return 'badge-neutral';
  }
}

// ==========================================================================
// 3. Renderizado del Catálogo y Métricas
// ==========================================================================

function renderCatalog(filteredList = null) {
  const items = filteredList !== null ? filteredList : getFilteredDesserts();
  dessertGrid.innerHTML = '';

  if (items.length === 0) {
    emptyState.classList.remove('hidden');
    dessertGrid.classList.add('hidden');
  } else {
    emptyState.classList.add('hidden');
    dessertGrid.classList.remove('hidden');

    items.forEach(dessert => {
      const card = createDessertCard(dessert);
      dessertGrid.appendChild(card);
    });
  }

  updateMetrics(items);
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
        <span class="price-tag">$${dessert.precio.toFixed(2)}</span>
        <span class="stock-tag">${dessert.porciones} porciones disp.</span>
      </div>

      <div class="card-actions">
        <button type="button" class="btn btn-outline btn-edit" data-id="${dessert.id}">Editar</button>
        <button type="button" class="btn btn-subtle btn-delete" data-id="${dessert.id}">Eliminar</button>
      </div>
    </div>
  `;

  // Eventos de botones en la tarjeta
  const btnEdit = card.querySelector('.btn-edit');
  const btnDelete = card.querySelector('.btn-delete');

  btnEdit.addEventListener('click', () => openEditModal(dessert.id));
  btnDelete.addEventListener('click', () => openDeleteModal(dessert.id));

  return card;
}

function updateMetrics(items) {
  metricTotal.textContent = items.length;
  
  const totalPortions = items.reduce((sum, d) => sum + (Number(d.porciones) || 0), 0);
  metricPortions.textContent = totalPortions;

  if (items.length > 0) {
    const avgPrice = items.reduce((sum, d) => sum + (Number(d.precio) || 0), 0) / items.length;
    metricAvgPrice.textContent = `$${avgPrice.toFixed(2)}`;
  } else {
    metricAvgPrice.textContent = '$0.00';
  }
}

// ==========================================================================
// 4. Operaciones CRUD
// ==========================================================================

// --- CONSULTAR (QUERY) ---
function getFilteredDesserts() {
  const query = (searchInput.value || '').trim().toLowerCase();
  const cat = categoryFilter.value;

  return desserts.filter(d => {
    const matchCategory = (cat === 'ALL') || (d.categoria === cat);
    const matchQuery = !query || 
      d.nombre.toLowerCase().includes(query) || 
      d.descripcion.toLowerCase().includes(query);
    return matchCategory && matchQuery;
  });
}

function handleSearch(triggerEvent = true) {
  const filtered = getFilteredDesserts();
  renderCatalog(filtered);

  if (triggerEvent) {
    const query = searchInput.value.trim();
    const cat = categoryFilter.value;
    emitHubEvent(
      'QUERY',
      'Consulta en catálogo de postres',
      `Filtro aplicado: texto '${query || "todos"}', categoría '${cat}', ${filtered.length} postre(s) encontrado(s)`,
      {
        criterioBusqueda: query || null,
        categoriaSeleccionada: cat,
        totalEncontrados: filtered.length
      }
    );
  }
}

// --- CREAR (CREATE) & ACTUALIZAR (UPDATE) ---
function openCreateModal() {
  dessertForm.reset();
  dessertIdInput.value = '';
  modalTitle.textContent = 'Nuevo Postre Artesanal';
  dessertModal.classList.remove('hidden');
  dessertNameInput.focus();
}

function openEditModal(id) {
  const dessert = desserts.find(d => d.id === Number(id));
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

dessertForm.addEventListener('submit', (e) => {
  e.preventDefault();

  const idVal = dessertIdInput.value;
  const isEditing = Boolean(idVal);

  const dessertData = {
    nombre: dessertNameInput.value.trim(),
    categoria: dessertCategoryInput.value,
    precio: parseFloat(dessertPriceInput.value) || 0,
    porciones: parseInt(dessertPortionsInput.value, 10) || 1,
    descripcion: dessertDescriptionInput.value.trim(),
    imagen: dessertImageInput.value.trim() || FALLBACK_IMAGE
  };

  if (!dessertData.nombre || dessertData.precio <= 0) {
    showToast('Por favor ingresa datos válidos para el postre', 'error');
    return;
  }

  if (isEditing) {
    // Operación UPDATE
    const dessertId = Number(idVal);
    const index = desserts.findIndex(d => d.id === dessertId);
    if (index !== -1) {
      desserts[index] = { ...desserts[index], ...dessertData };
      saveDesserts();
      closeModal();
      showToast(`Postre '${dessertData.nombre}' actualizado con éxito`, 'success');

      emitHubEvent(
        'UPDATE',
        'Postre artesanal actualizado',
        `Se modificaron los datos y stock de '${dessertData.nombre}' (ID: ${dessertId})`,
        {
          id: dessertId,
          ...dessertData
        }
      );
    }
  } else {
    // Operación CREATE
    const nextId = desserts.length > 0 ? Math.max(...desserts.map(d => d.id)) + 1 : 1;
    const newDessert = {
      id: nextId,
      ...dessertData
    };

    desserts.push(newDessert);
    saveDesserts();
    closeModal();
    showToast(`Nuevo postre '${newDessert.nombre}' agregado al catálogo`, 'success');

    emitHubEvent(
      'CREATE',
      'Postre artesanal registrado',
      `Se agregó '${newDessert.nombre}' ($${newDessert.precio.toFixed(2)}) a la categoría ${newDessert.categoria}`,
      {
        id: newDessert.id,
        nombre: newDessert.nombre,
        categoria: newDessert.categoria,
        precio: newDessert.precio,
        porciones: newDessert.porciones,
        descripcion: newDessert.descripcion,
        imagen: newDessert.imagen
      }
    );
  }
});

// --- ELIMINAR (DELETE) ---
function openDeleteModal(id) {
  const dessert = desserts.find(d => d.id === Number(id));
  if (!dessert) return;

  pendingDeleteId = dessert.id;
  deleteDessertName.textContent = dessert.nombre;
  deleteModal.classList.remove('hidden');
}

function closeDeleteModal() {
  pendingDeleteId = null;
  deleteModal.classList.add('hidden');
}

btnConfirmDelete.addEventListener('click', () => {
  if (pendingDeleteId === null) return;

  const dessert = desserts.find(d => d.id === pendingDeleteId);
  if (!dessert) {
    closeDeleteModal();
    return;
  }

  const deletedItem = { ...dessert };
  desserts = desserts.filter(d => d.id !== pendingDeleteId);
  saveDesserts();
  closeDeleteModal();
  showToast(`Postre '${deletedItem.nombre}' eliminado del catálogo`, 'info');

  // Emisión obligatoria del evento DELETE al Hub
  emitHubEvent(
    'DELETE',
    'Postre artesanal eliminado',
    `Se retiró '${deletedItem.nombre}' (ID: ${deletedItem.id}) del catálogo de venta`,
    {
      id: deletedItem.id,
      nombre: deletedItem.nombre,
      categoria: deletedItem.categoria
    }
  );
});

// ==========================================================================
// 5. Utilidades y Configuración de Event Listeners
// ==========================================================================

function setupEventListeners() {
  // Modal de Crear
  btnOpenCreateModal.addEventListener('click', openCreateModal);
  btnEmptyCreate.addEventListener('click', openCreateModal);
  btnCloseModal.addEventListener('click', closeModal);
  btnCancelModal.addEventListener('click', closeModal);

  // Modal de Eliminar
  btnAbortDelete.addEventListener('click', closeDeleteModal);
  btnCancelDeleteModal.addEventListener('click', closeDeleteModal);

  // Filtros
  btnSearch.addEventListener('click', () => handleSearch(true));
  categoryFilter.addEventListener('change', () => handleSearch(true));

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSearch(true);
    }
  });

  btnClearFilter.addEventListener('click', () => {
    searchInput.value = '';
    categoryFilter.value = 'ALL';
    handleSearch(true);
  });

  // Cerrar modales con clic fuera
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

// Iniciar aplicación al cargar el DOM
document.addEventListener('DOMContentLoaded', initApp);
