let videoStream;

// 1. Iniciar la cámara
async function startCamera() {
    console.log("Intentando iniciar la cámara...");
    const videoElement = document.getElementById('camera-stream');

    // Configuración flexible
    const constraints = {
        video: {
            // "ideal" intenta buscar la trasera, pero si no hay (como en PC),
            // acepta la que esté disponible.
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 }
        },
        audio: false
    };

    try {
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        videoElement.srcObject = stream;
        videoStream = stream;
    } catch (err) {
        console.error("Error detallado:", err.name);
        alert("No se pudo activar la cámara. Revisa los permisos del navegador.");
    }
}

async function stopCamera() {
    if (videoStream) {
        videoStream.getTracks().forEach(track => track.stop());
    }
}

// 2. Capturar la foto
function takeSnapshot() {
    const video = document.getElementById('camera-stream');
    const canvas = document.createElement('canvas'); // Canvas invisible

    // Ajustamos el canvas al tamaño del video
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    // "Dibujamos" el frame actual del video en el canvas
    const context = canvas.getContext('2d');
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Convertimos el dibujo a un Blob (archivo binario)
    return new Promise((resolve) => {
        canvas.toBlob((blob) => {
            resolve(blob);
        }, 'image/webp', 0.8); // Lo enviamos como WebP para ahorrar datos
    });
}

// 3. Detener la cámara (para ahorrar batería)
function stopCamera() {
    if (videoStream) {
        videoStream.getTracks().forEach(track => track.stop());
    }
}