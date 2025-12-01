let currentLogo = null;
let logoAspectRatio = 1;

// Vista previa del logo subido
document.getElementById("logoFile").addEventListener("change", function (e) {
  // Guardar el archivo subido
  const file = e.target.files[0];
  if (!file) return;

  const fileType = file.type.toLowerCase();
  // Verificar si es un archivo TIFF
  const isTiff =
    fileType === "image/tiff" ||
    fileType === "image/tif" ||
    file.name.toLowerCase().endsWith(".tiff") ||
    file.name.toLowerCase().endsWith(".tif");

  // Si es un archivo TIFF, usar la librería UTIF para decodificarlo
  if (isTiff) {
    const reader = new FileReader();
    reader.onload = function (e) {
      const buffer = e.target.result;
      const ifds = UTIF.decode(buffer);
      // Verificar si se decodificó correctamente
      if (ifds && ifds.length > 0) {
        UTIF.decodeImage(buffer, ifds[0]);
        const rgba = UTIF.toRGBA8(ifds[0]);
        const width = ifds[0].width;
        const height = ifds[0].height;
        // Crear un canvas con las dimensiones del archivo TIFF
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        const imgData = ctx.createImageData(width, height);

        // Copiar los datos del archivo TIFF a la imagen
        for (let i = 0; i < rgba.length; i++) {
          imgData.data[i] = rgba[i];
        }
        // Dibujar la imagen en el canvas
        ctx.putImageData(imgData, 0, 0);
        const dataUrl = canvas.toDataURL("image/png");
        updatePreviewAndLogo(dataUrl);
      }
    };
    reader.readAsArrayBuffer(file);
  }
  // Si no es un archivo TIFF, usar FileReader para decodificarlo
  else {
    const reader = new FileReader();
    reader.onload = function (e) {
      updatePreviewAndLogo(e.target.result);
    };
    reader.readAsDataURL(file);
  }
});

// Actualizar la vista previa y el logo
function updatePreviewAndLogo(src) {
  const preview = document.getElementById("logoPreview");
  preview.src = src;
  preview.style.display = "block";

  // Cargar la imagen para procesamiento
  currentLogo = new Image();
  currentLogo.onload = function () {
    logoAspectRatio = currentLogo.width / currentLogo.height;
  };
  currentLogo.src = src;
}

function calculateLayout() {
  // Convertir de cm a mm multiplicando por 10
  const logoWidth = parseFloat(document.getElementById("logoWidth").value) * 10;
  const logoHeight =
    parseFloat(document.getElementById("logoHeight").value) * 10;
  const paperWidth =
    parseFloat(document.getElementById("paperWidth").value) * 10;
  const paperHeight =
    parseFloat(document.getElementById("paperHeight").value) * 10;
  const margin = parseFloat(document.getElementById("margin").value) * 10;

  // Calcular dimensiones manteniendo relación de aspecto
  let finalLogoWidth, finalLogoHeight;
  const inputAspectRatio = logoWidth / logoHeight;

  if (Math.abs(inputAspectRatio - logoAspectRatio) > 0.01) {
    // Ajustar para mantener relación de aspecto original
    if (inputAspectRatio > logoAspectRatio) {
      finalLogoWidth = logoHeight * logoAspectRatio;
      finalLogoHeight = logoHeight;
    } else {
      finalLogoWidth = logoWidth;
      finalLogoHeight = logoWidth / logoAspectRatio;
    }
  } else {
    finalLogoWidth = logoWidth;
    finalLogoHeight = logoHeight;
  }

  // Calcular cuántos logos caben
  const logosPerRow = Math.floor(paperWidth / (finalLogoWidth + margin));
  const logosPerColumn = Math.floor(paperHeight / (finalLogoHeight + margin));
  const totalLogos = logosPerRow * logosPerColumn;

  // Devolver los resultados
  return {
    logoWidth: finalLogoWidth,
    logoHeight: finalLogoHeight,
    paperWidth,
    paperHeight,
    margin,
    logosPerRow,
    logosPerColumn,
    totalLogos,
    inputAspectRatio,
    originalAspectRatio: logoAspectRatio,
  };
}

// Mostrar la vista previa del diseño
function previewLayout() {
  if (!currentLogo) {
    alert("Por favor sube un logo primero");
    return;
  }

  const layout = calculateLayout();
  const canvas = document.getElementById("printPreview");
  const ctx = canvas.getContext("2d");

  // Configurar canvas para vista previa (escala reducida)
  const scale = 2; // Para mejor visualización
  canvas.width = layout.paperWidth * scale;
  canvas.height = layout.paperHeight * scale;

  // Fondo blanco
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Dibujar logos
  for (let row = 0; row < layout.logosPerColumn; row++) {
    for (let col = 0; col < layout.logosPerRow; col++) {
      const x = col * (layout.logoWidth + layout.margin) * scale;
      const y = row * (layout.logoHeight + layout.margin) * scale;

      ctx.drawImage(
        currentLogo,
        x,
        y,
        layout.logoWidth * scale,
        layout.logoHeight * scale
      );
    }
  }

  // Mostrar información
  const infoDiv = document.getElementById("layoutInfo");
  let aspectRatioInfo = "";
  if (Math.abs(layout.inputAspectRatio - layout.originalAspectRatio) > 0.01) {
    aspectRatioInfo = `<br><strong>Nota:</strong> El logo se ajustó para mantener su relación de aspecto original (${layout.originalAspectRatio.toFixed(
      2
    )}).`;
  }

  infoDiv.innerHTML = `
                <strong>Configuración:</strong><br>
                - Cartulina: ${(layout.paperWidth / 10).toFixed(2)} × ${(
    layout.paperHeight / 10
  ).toFixed(2)} cm<br>
                - Logo: ${(layout.logoWidth / 10).toFixed(2)} × ${(
    layout.logoHeight / 10
  ).toFixed(2)} cm<br>
                - Margen: ${(layout.margin / 10).toFixed(2)} cm<br>
                - Disposición: ${layout.logosPerRow} × ${
    layout.logosPerColumn
  } logos<br>
                - Total: ${layout.totalLogos} logos por cartulina
                ${aspectRatioInfo}
            `;
}

// Generar el PDF
function generatePDF() {
  if (!currentLogo) {
    alert("Por favor sube un logo primero");
    return;
  }

  // Calcular el diseño
  const layout = calculateLayout();
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({
    orientation:
      layout.paperWidth > layout.paperHeight ? "landscape" : "portrait",
    unit: "mm",
    format: [layout.paperWidth, layout.paperHeight],
  });

  // Convertir imagen a Data URL si es necesario
  const imgData = currentLogo.src;

  // Dibujar logos en el PDF
  for (let row = 0; row < layout.logosPerColumn; row++) {
    for (let col = 0; col < layout.logosPerRow; col++) {
      const x = col * (layout.logoWidth + layout.margin);
      const y = row * (layout.logoHeight + layout.margin);

      doc.addImage(imgData, "PNG", x, y, layout.logoWidth, layout.logoHeight);
    }
  }

  // Descargar PDF
  doc.save("logos-impresion.pdf");
}

// Precargar valores por defecto (A4 en cm)
document.getElementById("paperWidth").value = 21;
document.getElementById("paperHeight").value = 29.7;
