async function handleReview(productId, isLiked) {
  const reviewData = {
    sync_id: crypto.randomUUID(), // Generate UUID on the phone
    product_id: productId,
    user_id: CURRENT_USER_ID,
    is_liked: isLiked,
    updated_at: new Date().toISOString(),
    synced: 0 // Local flag: 0 = pending, 1 = saved on server
  };

  // 1. Always save to local IndexedDB first (Instant UI feedback)
  await db.reviews.put(reviewData);
  console.log("Review saved locally.");

  // 2. Try to sync immediately if online
  if (await isServerReachable()) {
    syncWithServer();
  } else {
    console.log("Offline: Review queued for later sync.");
  }
}

async function uploadProduct(formData) {
  // formData contains 'name', 'category', and 'image' (File)

  if (!await isServerReachable()) {
    alert("Adding new products requires an internet connection (for image processing).");
    return;
  }

  try {
    const response = await fetch('/products', {
      method: 'POST',
      body: formData // FastAPI handles the Multi-part form
    });
    const newProduct = await response.json();

    // Save a copy of the new product locally so we can see it offline
    await db.products.put(newProduct);
    return newProduct;
  } catch (error) {
    console.error("Upload failed", error);
  }
}

async function saveProductWithPhoto(name, category) {
  const photoBlob = await takeSnapshot();

  // Creamos el "Formulario" virtual para enviarlo
  const formData = new FormData();
  formData.append('name', name);
  formData.append('category', category);
  formData.append('image', photoBlob, 'product_photo.webp');

  try {
    const response = await fetch('/products', {
      method: 'POST',
      body: formData
    });

    if (response.ok) {
      const result = await response.json();
      console.log("Product saved on Raspberry Pi:", result);
      renderNewProductAtTop(result);
      stopCamera();
    }
  } catch (error) {
    console.error("Failed to upload. Are you at home?", error);
    // Aquí podrías guardar el blob en IndexedDB si fuera necesario, 
    // aunque subir fotos offline es complejo por el tamaño.
  }
}

function renderNewProductAtTop(product) {
  const grid = document.getElementById('product-grid');

  // Reutilizamos la lógica de creación de tarjetas
  const cardHTML = createProductCard(product);

  // 'afterbegin' lo pone al principio del contenedor
  grid.insertAdjacentHTML('afterbegin', cardHTML);

  // Opcional: Scroll suave hacia arriba para mostrar el nuevo item
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function syncWithServer() {
  console.log("Attempting to sync with server...");
  // 1. Get all reviews where synced == 0
  const pending = await db.reviews.where("synced").equals(0).toArray();

  if (pending.length === 0) return;

  try {
    const response = await fetch('/sync/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pending)
    });

    if (response.ok) {
      // 2. Mark them as synced in IndexedDB so we don't send them again
      const ids = pending.map(r => r.sync_id);
      await db.reviews.where("sync_id").anyOf(ids).modify({ synced: 1 });
      console.log("Sync complete!");
    }
  } catch (err) {
    console.log("Sync failed (server unreachable). Will retry later.");
  }
}

async function isServerReachable() {
  console.log("Checking server connectivity...");
  // 1. Check simple: ¿Tengo al menos una antena encendida?
  if (!navigator.onLine) return false;

  // 2. Check real: ¿Puedo tocar a mi Raspberry Pi?
  try {
    console.log("Pinging server...");
    // Intentamos llamar al endpoint de salud con un timeout corto
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000); // 3 segundos max

    const response = await fetch('/health', {
      signal: controller.signal
    });

    return response.ok;
  } catch (error) {
    // Si hay error de red o timeout, el servidor no es alcanzable
    return false;
  }
}

async function showCreateProductForm() {
  console.log("Mostrando formulario para nuevo producto...");
  const form = document.getElementById('view-add');
  if (!form) {
    console.error("No se encontró el formulario de creación.");
    return;
  }
  await hideElement(form);
  startCamera();
}

async function hideCreateProductForm() {
  const form = document.getElementById('view-add');
  await hideElement(form);
  document.getElementById('product-name').value = '';
  document.getElementById('product-category').value = '';
  stopCamera();
}

async function hideElement(param) {
  if (!param) return;
  param.classList.toggle('hidden');
}

async function updateSyncStatus() {
  const indicator = document.getElementById('sync-indicator');

  // Usamos la función de chequeo real que discutimos antes
  const isOnline = await isServerReachable();

  if (isOnline) {
    indicator.textContent = "● Online";
    indicator.classList.remove('offline');
    indicator.classList.add('online');

    // Aprovechamos que hay conexión para intentar sincronizar
    syncWithServer();
  } else {
    indicator.textContent = "● Local Mode";
    indicator.classList.remove('online');
    indicator.classList.add('offline');
  }
}

async function handleAddProduct(event) {
  event.preventDefault();
  const name = document.getElementById('product-name').value;
  const category = document.getElementById('product-category').value;
  console.log("Agregando producto:", { name, category });
  await saveProductWithPhoto(name, category);
  await hideCreateProductForm();
  confirm("Producto agregado. Si estás offline, la foto se guardará localmente y se subirá cuando vuelvas a estar online.");
}

let currentPage = 1;
let isFetching = false;
let hasMore = true; // El backend debería decirnos si hay más páginas

const observerOptions = {
  root: null, // usa el viewport del dispositivo
  rootMargin: '0px 0px 200px 0px', // "Pre-carga" cuando falten 200px para llegar al final
  threshold: 0.1
};

const observer = new IntersectionObserver(async (entries) => {
  const sentinel = entries[0];

  if (sentinel.isIntersecting && !isFetching && hasMore) {
    await loadMoreProducts();
  }
}, observerOptions);

// Iniciamos la observación
observer.observe(document.getElementById('infinite-scroll-sentinel'));

async function loadMoreProducts() {
  isFetching = true;
  document.getElementById('loading-spinner').classList.remove('hidden');

  try {
    // Asumiendo que tu FastAPI espera ?page=X&size=10
    const response = await fetch(`/products?page=${currentPage}&size=10`);
    const data = await response.json();

    if (data.items.length > 0) {
      renderProducts(data.items); // Función que inyecta el HTML de las tarjetas
      currentPage++;

      // Si el backend nos manda menos de los solicitados, ya no hay más
      if (data.items.length < 10) {
        hasMore = false;
        observer.unobserve(document.getElementById('infinite-scroll-sentinel'));
      }
    } else {
      hasMore = false;
    }
  } catch (error) {
    console.error("Error cargando más productos:", error);
  } finally {
    isFetching = false;
    document.getElementById('loading-spinner').classList.add('hidden');
  }
}

function renderProducts(products) {
  const grid = document.getElementById('product-grid');

  // Mapeamos cada producto a un string de HTML
  const htmlCards = products.map(product => {
    return createProductCard(product);

  }).join(''); // Unimos todo en un solo string

  // Insertamos el HTML antes del "sentinel" para no romper el Infinite Scroll
  grid.insertAdjacentHTML('beforeend', htmlCards);
}

function createProductCard(product) {
  const ratingClass = product.last_rating === 'like' ? 'status-buy' : '';
  const placeholderSVG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='200' viewBox='0 0 300 200'%3E%3Crect width='300' height='200' fill='%23eeeeee'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' font-family='sans-serif' font-size='14' fill='%23aaaaaa'%3ESin Foto%3C/text%3E%3C/svg%3E";
  return `
            <div
                id="product-${product.id}"
                class="bg-surface-container-lowest animate-pulse-once rounded-xl shadow-[0px_4px_20px_rgba(0,0,0,0.08)] overflow-hidden flex flex-col">
                <div class="relative h-64 w-full">
                    <img src="${product.image_path || placeholderSVG}"
                         alt="${product.name}"
                         loading="lazy"
                         class="w-full h-full object-cover"
                        />
                    <!--<div
                        class="absolute top-sm right-sm bg-surface/90 backdrop-blur-md px-sm py-xs rounded-lg shadow-sm">
                        <span class="text-label-lg font-label-lg text-primary">€4.25</span>
                    </div>-->
                </div>
                <div class="p-md flex flex-col gap-sm">
                    <h2 class="text-headline-md font-headline-md text-on-surface">${product.name}</h2>
                    <!-- <p class="text-body-md text-on-surface-variant">500g • Alta en fibra • Sin azúcar añadida</p> -->
                    <!-- Decisive Action Buttons -->
                    <div class="flex gap-base mt-base">
                        <button
                            class="flex-1 h-touch-target bg-error rounded-xl flex items-center justify-center gap-xs text-on-error hover:opacity-90 active:scale-95 transition-all">
                            <span class="material-symbols-outlined" data-icon="thumb_down">thumb_down</span>
                            <span class="text-label-lg font-label-lg">Pass</span>
                        </button>
                        <button
                            class="flex-1 h-touch-target bg-[#2E7D32] rounded-xl flex items-center justify-center gap-xs text-white hover:opacity-90 active:scale-95 transition-all">
                            <span class="material-symbols-outlined" data-icon="thumb_up">thumb_up</span>
                            <span class="text-label-lg font-label-lg">Buy</span>
                        </button>
                    </div>
                </div>
            </div>
            `;
}

// 1. Ejecutar inmediatamente al cargar la página
window.addEventListener('DOMContentLoaded', () => {
  updateSyncStatus();

  // 2. Revisar el estado cada 30 segundos
  setInterval(updateSyncStatus, 30000);
});

// 3. Escuchar eventos del navegador (opcional, pero ayuda)
window.addEventListener('online', updateSyncStatus);
window.addEventListener('offline', updateSyncStatus);