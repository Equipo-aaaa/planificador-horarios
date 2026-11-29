// DA-10 · Copiar NRC y exportar imagen
//
// Dos acciones para cuando el estudiante ya tiene su horario:
//   copiarNRC      → texto para pegar en el registro de SIIAU
//   exportarImagen → descarga la cuadrícula como .png
// La página (Diego) pone los botones y llama a estas funciones.

// Copia un NRC por línea, en el orden de las materias de la opción, seguido del
// nombre de la materia. Por ejemplo:
//   100001  ANALISIS DE ALGORITMOS
//   100012  BASES DE DATOS
// Devuelve el texto copiado, para que la página pueda mostrar "Copiado".
export async function copiarNRC(opcion, materias) {
  // Un dict clave → nombre, para no recorrer la lista de materias en cada renglón.
  const nombrePorClave = new Map(materias.map((materia) => [materia.clave, materia.nombre]));

  // opcion.secciones ya viene en el orden de las materias (modelo-datos.md).
  const texto = opcion.secciones
    .map(({ clave, nrc }) => `${nrc}  ${nombrePorClave.get(clave) ?? clave}`)
    .join("\n");

  await escribirPortapapeles(texto);
  return texto;
}

// Descarga el elemento (la cuadrícula) como imagen PNG con html2canvas, que se
// carga por CDN en el HTML y queda como variable global (contrato-modulos.md).
export async function exportarImagen(elemento, nombreArchivo = "horario") {
  if (typeof html2canvas !== "function") {
    throw new Error("Falta cargar html2canvas en la página");
  }

  // Tamaño completo de la cuadrícula, aunque en pantalla tenga scroll horizontal.
  const ancho = elemento.scrollWidth;
  const alto = elemento.scrollHeight;
  const canvas = await html2canvas(elemento, {
    width: ancho,
    height: alto,
    windowWidth: Math.max(document.documentElement.clientWidth, ancho),
    // Doble resolución: el texto de las fichas es chico y sin esto sale borroso.
    scale: 2,
    // El fondo del tema actual (claro u oscuro); si no, html2canvas lo deja transparente.
    backgroundColor: colorDeFondo(elemento),
    // html2canvas toma la foto de una copia de la página. Aquí se ajusta esa copia
    // (la página real no cambia) para evitar tres fallas suyas.
    onclone: (copia) => prepararCopia(copia, elemento.id, ancho),
  });

  // toBlob usa un callback; lo envolvemos en una Promise para poder usar await.
  const blob = await new Promise((resolver) => canvas.toBlob(resolver, "image/png"));
  if (!blob) throw new Error("No se pudo generar la imagen");

  // Para descargar desde el navegador se crea un enlace temporal y se le da clic.
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombreArchivo.endsWith(".png") ? nombreArchivo : `${nombreArchivo}.png`;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  // Liberamos la memoria de la imagen cuando el navegador ya empezó la descarga.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// navigator.clipboard solo existe en páginas seguras (https o localhost), que
// es nuestro caso en Netlify y con Live Server. Si el navegador lo niega
// (permiso, navegador viejo), usamos el método antiguo con un <textarea>.
async function escribirPortapapeles(texto) {
  try {
    await navigator.clipboard.writeText(texto);
  } catch {
    const area = document.createElement("textarea");
    area.value = texto;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const copiado = document.execCommand("copy");
    area.remove();
    if (!copiado) throw new Error("El navegador no dejó copiar al portapapeles");
  }
}

function prepararCopia(copia, id, ancho) {
  const cuadricula = copia.getElementById(id);
  if (!cuadricula) return;

  // 1. Recortes: la columna que contiene la cuadrícula tiene overflow, y html2canvas
  //    corta lo que no se ve en pantalla (en el celular se perdía el sábado). En la
  //    copia se quitan esos límites y la cuadrícula toma su ancho completo.
  for (let actual = cuadricula.parentElement; actual; actual = actual.parentElement) {
    actual.style.overflow = "visible";
    actual.style.maxHeight = "none";
  }
  cuadricula.style.width = `${ancho}px`;
  cuadricula.style.minWidth = `${ancho}px`;

  // 4. html2canvas no entiende color-mix() ni color(srgb …), que usan los colores de
  //    materia, y deja de exportar. Se pasan a rgb() con un canvas: el navegador sí
  //    los entiende, se pinta un pixel y se lee su color.
  const vista = copia.defaultView;
  for (const nodo of [cuadricula, ...cuadricula.querySelectorAll("*")]) {
    const calculado = vista.getComputedStyle(nodo);
    for (const propiedad of PROPIEDADES_COLOR) {
      const valor = calculado[propiedad];
      if (valor && /color\(|color-mix\(/.test(valor)) nodo.style[propiedad] = aRgb(valor);
    }
  }

  const estilo = copia.createElement("style");
  estilo.textContent = `
    /* 2. Con números tabulares, html2canvas mide mal el texto y escribe "11 :00". */
    #${id}, #${id} * { font-variant-numeric: normal !important; }
    /* 3. html2canvas no dibuja repeating-linear-gradient: los empalmes salían sin
          relleno. Se usa un rojo translúcido liso. */
    #${id} .cuadricula__empalme { background: rgba(225, 29, 72, 0.35) !important; }
  `;
  copia.head.append(estilo);
}

const PROPIEDADES_COLOR = [
  "color",
  "backgroundColor",
  "borderTopColor",
  "borderRightColor",
  "borderBottomColor",
  "borderLeftColor",
];

let pincel = null;
function aRgb(valor) {
  if (!pincel) {
    const lienzo = document.createElement("canvas");
    lienzo.width = lienzo.height = 1;
    pincel = lienzo.getContext("2d", { willReadFrequently: true });
  }
  pincel.clearRect(0, 0, 1, 1);
  pincel.fillStyle = valor;
  pincel.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = pincel.getImageData(0, 0, 1, 1).data;
  return `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`;
}

// Busca el primer fondo que no sea transparente, subiendo desde el elemento.
function colorDeFondo(elemento) {
  for (let actual = elemento; actual; actual = actual.parentElement) {
    const color = getComputedStyle(actual).backgroundColor;
    if (color && color !== "transparent" && color !== "rgba(0, 0, 0, 0)") return color;
  }
  return "#ffffff";
}
