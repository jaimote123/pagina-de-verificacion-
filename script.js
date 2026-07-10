document.addEventListener('DOMContentLoaded', () => {
    const fileInput = document.getElementById('file-input');
    const fileNameSpan = document.getElementById('file-name');
    const previewContainer = document.getElementById('preview-container');
    const textEditor = document.getElementById('text-editor');
    const btnEdit = document.getElementById('btn-edit');
    const btnConfirm = document.getElementById('btn-confirm');
    const btnRetry = document.getElementById('btn-retry');

    // 🔑 PON TU CLAVE REAL DE GEMINI AQUÍ (Debe empezar con AIzaSy... y llevar comillas)
    const GEMINI_API_KEY = "AQ.Ab8RN6Jw6Q3GC_ajwMNnciLxkhs96hn7q7Gf2JHgGM70gIRJaA"; 

    let isEditing = false;
    let currentFile = null; // guarda el último archivo cargado para poder reintentar

    fileInput.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        currentFile = file;
        fileNameSpan.textContent = file.name;

        // Mostrar la foto o PDF en el panel derecho
        renderPreview(file);

        await procesarArchivo(file);
    });

    btnRetry.addEventListener('click', async () => {
        if (!currentFile) return;
        await procesarArchivo(currentFile);
    });

    async function procesarArchivo(file) {
        // Bloquear controles mientras la IA procesa
        btnRetry.style.display = 'none';
        textEditor.value = "Analizando el contenido de la imagen/PDF con la IA... Por favor, espera.";
        textEditor.setAttribute('readonly', true);
        btnEdit.disabled = true;
        btnConfirm.disabled = true;

        try {
            // 1. Convertir el archivo a Base64
            const base64Data = await fileToBase64(file);
            const mimeType = file.type;

            // 2. Llamar a la función de la API
            const textoExtraido = await procesarContenidoConIA(base64Data, mimeType, GEMINI_API_KEY);

            // 3. Volcar el texto extraído
            textEditor.value = textoExtraido;

            // Activar botones de acción
            btnEdit.disabled = false;
            btnConfirm.disabled = false;
            btnRetry.style.display = 'none';
        } catch (error) {
            textEditor.value = "Error al analizar el documento: " + error.message;
            console.error(error);
            // Mostrar botón de reintentar
            btnRetry.style.display = 'inline-block';
        }
    }

    // Función para convertir archivos a Base64
    function fileToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => {
                const base64String = reader.result.split(',')[1];
                resolve(base64String);
            };
            reader.onerror = error => reject(error);
        });
    }

    // Renderizado de la vista previa en el panel derecho
    function renderPreview(file) {
        previewContainer.innerHTML = ''; 
        const fileURL = URL.createObjectURL(file);

        if (file.type.startsWith('image/')) {
            const img = document.createElement('img');
            img.src = fileURL;
            previewContainer.appendChild(img);
        } else if (file.type === 'application/pdf') {
            const iframe = document.createElement('iframe');
            iframe.src = fileURL;
            previewContainer.appendChild(iframe);
        } else {
            previewContainer.innerHTML = '<p class="placeholder-text">Formato no soportado en vista previa</p>';
        }
    }

    // Botón de Editar / Guardar
    btnEdit.addEventListener('click', () => {
        if (!isEditing) {
            textEditor.removeAttribute('readonly');
            textEditor.focus();
            btnEdit.textContent = "Guardar Texto";
            btnEdit.style.backgroundColor = "#10b981"; 
            btnEdit.style.color = "#fff";
            isEditing = true;
        } else {
            textEditor.setAttribute('readonly', true);
            btnEdit.textContent = "Modificar Texto";
            btnEdit.style.backgroundColor = "var(--edit-color)";
            btnEdit.style.color = "#000";
            isEditing = false;
        }
    });

    // Botón de Confirmar
    btnConfirm.addEventListener('click', () => {
        alert("¡Contenido validado y guardado correctamente!");
    });
});

// PETICIÓN A LA IA CORREGIDA (Ubicada fuera para evitar duplicados)
async function procesarContenidoConIA(base64String, mimeType, apiKey) {
   const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${apiKey}`;
    let cleanMimeType = mimeType;
    if (mimeType.includes('pdf')) {
        cleanMimeType = 'application/pdf';
    } else if (mimeType.startsWith('image/')) {
        if (!mimeType.includes('jpeg') && !mimeType.includes('png') && !mimeType.includes('webp')) {
            cleanMimeType = 'image/jpeg'; 
        }
    }

    const payload = {
        contents: [
            {
                parts: [
                    {
                        text: "Transcribe exactamente todo el texto contenido en esta imagen. Devuelve únicamente el texto extraído estructurado de forma limpia, sin comentarios tuyos adicionales."
                    },
                    {
                        inlineData: {
                            mimeType: cleanMimeType,
                            data: base64String
                        }
                    }
                ]
            }
        ]
    };

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const mensajeDetallado = errorData.error?.message || response.statusText;
        throw new Error(`(${response.status}): ${mensajeDetallado}`);
    }

    const data = await response.json();
    
    if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
        return data.candidates[0].content.parts[0].text;
    } else {
        return "La IA completó la solicitud pero no logró extraer texto legible de este archivo.";
    }
}