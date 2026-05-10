async function handleLogin(event) {
  event.preventDefault();
  const formData = new FormData(event.target);

  try {
    const response = await fetch('/login', {
      method: 'POST',
      body: formData
    });

    if (response.ok) {
      const user = await response.json();
      // Guardamos la sesión localmente
      localStorage.setItem('user', JSON.stringify(user));
      location.reload(); // Recarga para mostrar la app
    } else {
      alert("Error al iniciar sesión");
    }
  } catch (error) {
    console.error("Login failed", error);
  }
}

// Verificar si hay usuario al cargar la página
function checkAuth() {
  const user = localStorage.getItem('user');
  if (!user) {
    document.getElementById('view-login').classList.remove('hidden');
    document.getElementById('view-list').classList.add('hidden');
  }
}