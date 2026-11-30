// DI-11 · Gráficas y tabla de la página del reporte.
//
// Los datos son las mediciones finales de BR-06 (docs/mediciones.md): oferta real
// del ciclo 202620, 100 problemas por tamaño. Se copian aquí en lugar de medir en
// el navegador para que el reporte muestre siempre los mismos números que el
// documento; para medir en vivo está la página de análisis.
//
// Las gráficas siguen el estilo de la página de análisis (mismos colores de la
// paleta, mismos puntos y trazos) y se redibujan al cambiar de tema.

const MEDICIONES = [
  // materias, horarios posibles, exhaustiva { nodos, ms, medidos }, backtracking { nodos, ms }, voraz { nodos, ms, optimas }
  { materias: 2, posibles: 190, exhaustiva: { nodos: 202, ms: 0.59, medidos: 100 }, backtracking: { nodos: 36, ms: 0.020 }, voraz: { nodos: 2, ms: 0.002, optimas: 60 } },
  { materias: 3, posibles: 2659, exhaustiva: { nodos: 2861, ms: 3.05, medidos: 100 }, backtracking: { nodos: 73, ms: 0.023 }, voraz: { nodos: 3, ms: 0.002, optimas: 47 } },
  { materias: 4, posibles: 29819, exhaustiva: { nodos: 32680, ms: 47.90, medidos: 100 }, backtracking: { nodos: 126, ms: 0.030 }, voraz: { nodos: 4, ms: 0.001, optimas: 32 } },
  { materias: 5, posibles: 366767, exhaustiva: { nodos: 399447, ms: 333, medidos: 91 }, backtracking: { nodos: 216, ms: 0.036 }, voraz: { nodos: 6, ms: 0.002, optimas: 29 } },
  { materias: 6, posibles: 4009514, exhaustiva: { nodos: 4408961, ms: 830, medidos: 53 }, backtracking: { nodos: 408, ms: 0.076 }, voraz: { nodos: 7, ms: 0.003, optimas: 21 } },
  { materias: 7, posibles: 32949438, exhaustiva: { nodos: 37358399, ms: 1198, medidos: 22 }, backtracking: { nodos: 858, ms: 0.15 }, voraz: { nodos: 9, ms: 0.004, optimas: 16 } },
  { materias: 8, posibles: 292756617, exhaustiva: { nodos: 330115016, ms: 2810, medidos: 7 }, backtracking: { nodos: 1723, ms: 0.32 }, voraz: { nodos: 11, ms: 0.007, optimas: 9 } },
];

const ESTRATEGIAS = {
  exhaustiva: { nombre: "Búsqueda exhaustiva", variable: "--materia-7", punto: "rectRot", trazo: [6, 4] },
  backtracking: { nombre: "Backtracking con poda", variable: "--materia-1", punto: "circle", trazo: [] },
  voraz: { nombre: "Estrategia voraz", variable: "--materia-3", punto: "triangle", trazo: [2, 3] },
};

const miles = (n) => n.toLocaleString("es-MX");
const tresCifras = (n) => n.toLocaleString("es-MX", { maximumSignificantDigits: 3 });
const formatoMs = (n) => (n < 1 ? `${tresCifras(n * 1000)} µs` : `${tresCifras(n)} ms`);
const formatoNodos = (n) => (n >= 1e6 ? `${tresCifras(n / 1e6)} M` : n >= 1e3 ? `${tresCifras(n / 1e3)} mil` : miles(n));

// ---------- Tabla ----------
function llenarTabla() {
  const cuerpo = document.querySelector("#tabla-mediciones tbody");
  cuerpo.replaceChildren(...MEDICIONES.map((m) => {
    const fila = document.createElement("tr");
    const exhaustivaMs = m.exhaustiva.medidos < 100
      ? `${miles(m.exhaustiva.ms)} (${m.exhaustiva.medidos} de 100)`
      : miles(m.exhaustiva.ms);
    const celdas = [
      [m.materias, ""],
      [miles(m.posibles), "num"],
      [miles(m.exhaustiva.nodos), "num"],
      [exhaustivaMs, "num"],
      [miles(m.backtracking.nodos), "num"],
      [m.backtracking.ms.toLocaleString("es-MX", { minimumFractionDigits: 2 }), "num"],
      [miles(m.voraz.nodos), "num"],
      [m.voraz.ms.toLocaleString("es-MX", { minimumFractionDigits: 3 }), "num"],
      [`${m.voraz.optimas} de 100`, "num"],
    ];
    for (const [texto, clase] of celdas) {
      const celda = document.createElement("td");
      celda.className = clase;
      celda.textContent = String(texto);
      fila.append(celda);
    }
    return fila;
  }));
}

// ---------- Gráficas ----------
let graficas = [];

function colores() {
  const css = getComputedStyle(document.documentElement);
  const leer = (variable) => css.getPropertyValue(variable).trim();
  const porEstrategia = {};
  for (const [clave, e] of Object.entries(ESTRATEGIAS)) porEstrategia[clave] = leer(e.variable);
  return { porEstrategia, texto: leer("--texto-2"), guia: leer("--linea"), fuente: leer("--sans") };
}

function opcionesBase({ texto, guia, fuente }, ejeY, formato, logaritmica = true) {
  const letra = { family: fuente };
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: {
        position: "bottom",
        labels: { color: texto, font: letra, usePointStyle: true, boxWidth: 8, boxHeight: 8 },
      },
      tooltip: {
        titleFont: letra,
        bodyFont: letra,
        callbacks: {
          title: (items) => `${items[0].label} materias`,
          label: (item) => ` ${item.dataset.label}: ${formato(item.parsed.y)}`,
        },
      },
    },
    scales: {
      x: {
        title: { display: true, text: "Número de materias", color: texto, font: letra },
        ticks: { color: texto, font: letra },
        grid: { color: guia },
      },
      y: {
        type: logaritmica ? "logarithmic" : "linear",
        title: { display: true, text: ejeY, color: texto, font: letra },
        ticks: { color: texto, font: letra, callback: (valor) => formato(Number(valor)) },
        grid: { color: guia },
      },
    },
  };
}

function lineas(paleta, campo) {
  return Object.entries(ESTRATEGIAS).map(([clave, e]) => ({
    label: e.nombre,
    data: MEDICIONES.map((m) => m[clave][campo]),
    borderColor: paleta.porEstrategia[clave],
    backgroundColor: paleta.porEstrategia[clave],
    pointStyle: e.punto,
    pointRadius: 4,
    pointHoverRadius: 6,
    borderWidth: 2,
    borderDash: e.trazo,
    tension: 0.15,
  }));
}

function dibujar() {
  for (const grafica of graficas) grafica.destroy();
  const paleta = colores();
  const etiquetas = MEDICIONES.map((m) => m.materias);

  graficas = [
    new Chart(document.getElementById("grafica-nodos"), {
      type: "line",
      data: { labels: etiquetas, datasets: lineas(paleta, "nodos") },
      options: opcionesBase(paleta, "Nodos visitados", formatoNodos),
    }),
    new Chart(document.getElementById("grafica-tiempo"), {
      type: "line",
      data: { labels: etiquetas, datasets: lineas(paleta, "ms") },
      options: opcionesBase(paleta, "Tiempo por problema", formatoMs),
    }),
    new Chart(document.getElementById("grafica-voraz"), {
      type: "bar",
      data: {
        labels: etiquetas,
        datasets: [{
          label: "Voraz dio el óptimo",
          data: MEDICIONES.map((m) => m.voraz.optimas),
          backgroundColor: paleta.porEstrategia.voraz,
          borderRadius: 4,
          maxBarThickness: 48,
        }],
      },
      options: (() => {
        const opciones = opcionesBase(paleta, "Problemas (de 100)", (n) => `${Math.round(n)}%`, false);
        opciones.plugins.legend.display = false;
        opciones.scales.y.min = 0;
        opciones.scales.y.max = 100;
        opciones.scales.x.grid.display = false;
        return opciones;
      })(),
    }),
  ];
}

// Al cambiar de tema cambian los colores de la paleta.
new MutationObserver(dibujar).observe(document.documentElement, { attributes: true, attributeFilter: ["data-bs-theme"] });

llenarTabla();
if (typeof Chart !== "undefined") dibujar();

// Índice: marca la sección que se está leyendo.
const enlacesIndice = new Map([...document.querySelectorAll(".reporte__indice a")].map((a) => [a.hash.slice(1), a]));
const observador = new IntersectionObserver((entradas) => {
  for (const entrada of entradas) {
    if (!entrada.isIntersecting) continue;
    for (const enlace of enlacesIndice.values()) enlace.classList.remove("activo");
    enlacesIndice.get(entrada.target.id)?.classList.add("activo");
  }
}, { rootMargin: "-20% 0px -70% 0px" });
for (const id of enlacesIndice.keys()) {
  const seccion = document.getElementById(id);
  if (seccion) observador.observe(seccion);
}
