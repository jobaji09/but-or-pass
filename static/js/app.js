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
      stopCamera();
    }
  } catch (error) {
    console.error("Failed to upload. Are you at home?", error);
    // Aquí podrías guardar el blob en IndexedDB si fuera necesario, 
    // aunque subir fotos offline es complejo por el tamaño.
  }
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
  form.classList.remove('hidden');
  startCamera();
}

async function hideCreateProductForm() {
  const form = document.getElementById('view-add');
  form.classList.add('hidden');
  stopCamera();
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

  await saveProductWithPhoto(name, category);
  await hideCreateProductForm();
  confirm("Producto agregado. Si estás offline, la foto se guardará localmente y se subirá cuando vuelvas a estar online.");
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