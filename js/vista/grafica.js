// Gráfica de la página de análisis, con el mismo diseño que el comparador de
// VisuAlgoritmos: pestañas por métrica, escala logarítmica, casillas para mostrar u
// ocultar cada estrategia, una sola gráfica de líneas y la tabla de resultados.
//
// Contrato (contrato-modulos.md): montarGrafica(contenedor) → { mostrar(mediciones) },
// con mediciones = [{ algoritmo, materias, ms, nodos, combinaciones }].
//
// Chart.js dibuja en un <canvas>, que no entiende variables CSS: los colores se leen
// de la paleta (estilos.css) al dibujar y se vuelve a dibujar al cambiar de tema.

// Cada estrategia usa un color de materia de la paleta, más un punto y un trazo
// distintos para que se distingan también sin color.
const ALGORITMOS = {
  backtracking: { nombre: "Backtracking con poda", variable: "--materia-1", punto: "circle", trazo: [], detalle: "Poda con la cota" },
  exhaustiva: { nombre: "Búsqueda exhaustiva", variable: "--materia-7", punto: "rectRot", trazo: [6, 4], detalle: "Todas las combinaciones" },
  voraz: { nombre: "Estrategia voraz", variable: "--materia-3", punto: "triangle", trazo: [2, 3], detalle: "Una pasada, sin regresar" },
};

const formatoConteo = (n) => Math.round(n).toLocaleString("es-MX");
// Menos de 1 ms se muestra en microsegundos (la voraz tarda unos cuantos): "0.0024 ms"
// se lee peor que "2.4 µs".
const tresCifras = (n) => n.toLocaleString("es-MX", { maximumSignificantDigits: 3 });
const formatoMs = (n) => (n < 1 ? `${tresCifras(n * 1000)} µs` : `${tresCifras(n)} ms`);

const METRICAS = {
  ms: {
    pestana: "Tiempo",
    titulo: "Tiempo de ejecución vs. número de materias",
    subtitulo: "Promedio por problema; cada búsqueda se repite hasta juntar 5 ms para que el reloj alcance a medirla. Depende de la computadora.",
    eje: "Tiempo (ms)",
    tabla: "Resultados (tiempo)",
    formato: formatoMs,
  },
  nodos: {
    pestana: "Nodos",
    titulo: "Nodos visitados vs. número de materias",
    subtitulo: "Conteo exacto: no depende de la computadora y muestra cuánto recorta la poda.",
    eje: "Nodos visitados",
    tabla: "Resultados (nodos)",
    formato: formatoConteo,
  },
  combinaciones: {
    pestana: "Horarios completos",
    titulo: "Horarios completos evaluados vs. número de materias",
    subtitulo: "Combinaciones que llegaron a tener una sección por materia sin ser podadas.",
    eje: "Horarios completos",
    tabla: "Resultados (horarios completos)",
    formato: formatoConteo,
  },
};

function crear(etiqueta, clase, texto) {
  const elemento = document.createElement(etiqueta);
  if (clase) elemento.className = clase;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

// Promedio de un campo por algoritmo y número de materias:
// { backtracking: [{ x: materias, y: promedio }], ... }
export function promediarPorMaterias(mediciones, campo) {
  const grupos = {};
  for (const clave of Object.keys(ALGORITMOS)) grupos[clave] = new Map();

  for (const medicion of mediciones) {
    if (!Object.hasOwn(grupos, medicion.algoritmo)) {
      throw new Error(`Algoritmo desconocido en las mediciones: "${medicion.algoritmo}"`);
    }
    const acumulado = grupos[medicion.algoritmo].get(medicion.materias) ?? { suma: 0, cuantas: 0 };
    acumulado.suma += medicion[campo] ?? 0;
    acumulado.cuantas += 1;
    grupos[medicion.algoritmo].set(medicion.materias, acumulado);
  }

  const series = {};
  for (const [clave, porMaterias] of Object.entries(grupos)) {
    series[clave] = [...porMaterias.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([materias, { suma, cuantas }]) => ({ x: materias, y: suma / cuantas }));
  }
  return series;
}

export function montarGrafica(contenedor) {
  if (typeof Chart === "undefined") {
    throw new Error("Falta cargar Chart.js antes de montar la gráfica");
  }

  contenedor.classList.add("grafica");
  contenedor.innerHTML = `
    <div class="grafica__cabecera">
      <h2 class="grafica__titulo" data-ref="titulo"></h2>
      <p class="grafica__subtitulo" data-ref="subtitulo"></p>
    </div>
    <div class="grafica__barra">
      <div class="segmentado" role="group" aria-label="Métrica" data-ref="metricas">
        ${Object.entries(METRICAS).map(([clave, m]) =>
          `<button type="button" data-metrica="${clave}" aria-pressed="${clave === "ms"}">${m.pestana}</button>`).join("")}
      </div>
      <div class="form-check form-switch grafica__log">
        <input class="form-check-input" type="checkbox" role="switch" data-ref="log" id="grafica-log">
        <label class="form-check-label" for="grafica-log">Escala logarítmica</label>
      </div>
    </div>
    <div class="grafica__lineas" data-ref="lineas" aria-label="Estrategias a mostrar"></div>
    <div class="grafica__marco">
      <p class="grafica__aviso" data-ref="aviso">Elige el rango y presiona <b>Medir</b> para ver la gráfica.</p>
      <div class="grafica__lienzo" data-ref="lienzo" hidden>
        <canvas role="img" aria-label="Gráfica de líneas de la métrica elegida contra el número de materias, una línea por estrategia"></canvas>
      </div>
    </div>
    <section class="grafica__resultados" data-ref="resultados" hidden>
      <h3 class="titulo-seccion" data-ref="titulo-tabla"></h3>
      <div class="table-responsive">
        <table class="grafica__tabla">
          <thead data-ref="cabecera"></thead>
          <tbody data-ref="cuerpo"></tbody>
        </table>
      </div>
    </section>
  `;

  const ref = (nombre) => contenedor.querySelector(`[data-ref="${nombre}"]`);
  const canvas = ref("lienzo").querySelector("canvas");

  let metrica = "ms";
  let ultimas = [];
  let grafica = null;
  const visibles = new Set(Object.keys(ALGORITMOS));

  // Colores actuales de la paleta (cambian con el tema).
  function colores() {
    const css = getComputedStyle(document.documentElement);
    const leer = (variable) => css.getPropertyValue(variable).trim();
    const porAlgoritmo = {};
    for (const [clave, algoritmo] of Object.entries(ALGORITMOS)) porAlgoritmo[clave] = leer(algoritmo.variable);
    return { porAlgoritmo, texto: leer("--texto-2"), guia: leer("--linea"), fuente: leer("--sans") };
  }

  // ---------- Casillas de líneas ----------
  function dibujarLineas() {
    const { porAlgoritmo } = colores();
    ref("lineas").replaceChildren(...Object.entries(ALGORITMOS).map(([clave, algoritmo]) => {
      const fila = crear("label", "grafica__linea");
      const casilla = crear("input", "form-check-input");
      casilla.type = "checkbox";
      casilla.checked = visibles.has(clave);
      casilla.addEventListener("change", () => {
        if (casilla.checked) visibles.add(clave);
        else visibles.delete(clave);
        if (grafica) {
          for (const dataset of grafica.data.datasets) dataset.hidden = !visibles.has(dataset.clave);
          grafica.update(); // Chart.js reescala el eje Y con lo visible
        }
      });
      const muestra = crear("span", "grafica__muestra");
      muestra.style.background = porAlgoritmo[clave];
      fila.append(casilla, muestra, crear("span", "grafica__nombre", algoritmo.nombre), crear("span", "grafica__detalle", algoritmo.detalle));
      return fila;
    }));
  }

  // ---------- Textos de la métrica ----------
  function ponerTextos() {
    const info = METRICAS[metrica];
    ref("titulo").textContent = info.titulo;
    ref("subtitulo").textContent = info.subtitulo;
    ref("titulo-tabla").textContent = info.tabla;
    for (const boton of ref("metricas").children) {
      boton.setAttribute("aria-pressed", String(boton.dataset.metrica === metrica));
    }
  }

  // ---------- Gráfica ----------
  function dibujar() {
    if (grafica) grafica.destroy();
    grafica = null;
    const hayDatos = ultimas.length > 0;
    ref("aviso").hidden = hayDatos;
    ref("lienzo").hidden = !hayDatos;
    ref("resultados").hidden = !hayDatos;
    if (!hayDatos) return;

    const info = METRICAS[metrica];
    const series = promediarPorMaterias(ultimas, metrica);
    const materias = [...new Set(ultimas.map((m) => m.materias))].sort((a, b) => a - b);
    // Un valor por número de materias; null donde no se midió (la exhaustiva se
    // omite arriba del límite), para que la línea se corte en vez de inventar.
    const alinear = (serie) => materias.map((n) => serie.find((p) => p.x === n)?.y ?? null);
    const { porAlgoritmo, texto, guia, fuente } = colores();
    const logaritmica = ref("log").checked;

    grafica = new Chart(canvas, {
      type: "line",
      data: {
        labels: materias,
        datasets: Object.entries(ALGORITMOS).map(([clave, algoritmo]) => ({
          clave,
          label: algoritmo.nombre,
          data: alinear(series[clave]),
          borderColor: porAlgoritmo[clave],
          backgroundColor: porAlgoritmo[clave],
          pointStyle: algoritmo.punto,
          pointRadius: 4,
          pointHoverRadius: 6,
          borderWidth: 2,
          borderDash: algoritmo.trazo,
          tension: 0.15,
          spanGaps: false,
          hidden: !visibles.has(clave),
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false }, // tooltip con las tres estrategias
        font: { family: fuente },
        plugins: {
          legend: { display: false }, // ya están las casillas
          tooltip: {
            titleFont: { family: fuente },
            bodyFont: { family: fuente },
            callbacks: {
              title: (items) => `${items[0].label} materias`,
              label: (item) => (item.parsed.y === null ? null : ` ${item.dataset.label}: ${info.formato(item.parsed.y)}`),
            },
          },
        },
        scales: {
          x: {
            title: { display: true, text: "Número de materias", color: texto, font: { family: fuente } },
            ticks: { color: texto, font: { family: fuente } },
            grid: { color: guia },
          },
          y: {
            type: logaritmica ? "logarithmic" : "linear",
            beginAtZero: !logaritmica,
            title: { display: true, text: info.eje, color: texto, font: { family: fuente } },
            // Mismo formato que la tabla; el de Chart.js ponía "100.000" en la escala
            // logarítmica, que parece cien mil.
            ticks: { color: texto, font: { family: fuente }, callback: (valor) => info.formato(Number(valor)) },
            grid: { color: guia },
          },
        },
      },
    });

    dibujarTabla(materias, series, info);
  }

  // ---------- Tabla ----------
  function dibujarTabla(materias, series, info) {
    const { porAlgoritmo } = colores();
    const cabecera = crear("tr");
    cabecera.append(crear("th", "", "Estrategia"), ...materias.map((n) => crear("th", "num", `${n} mat.`)));
    ref("cabecera").replaceChildren(cabecera);
    ref("cuerpo").replaceChildren(...Object.entries(ALGORITMOS).map(([clave, algoritmo]) => {
      const fila = crear("tr");
      const nombre = crear("td");
      const muestra = crear("span", "grafica__muestra");
      muestra.style.background = porAlgoritmo[clave];
      nombre.append(muestra, algoritmo.nombre);
      fila.append(nombre, ...materias.map((n) => {
        const punto = series[clave].find((p) => p.x === n);
        return crear("td", "num", punto ? info.formato(punto.y) : "—");
      }));
      return fila;
    }));
  }

  // ---------- Eventos ----------
  ref("metricas").addEventListener("click", (evento) => {
    const boton = evento.target.closest("button[data-metrica]");
    if (!boton) return;
    metrica = boton.dataset.metrica;
    ponerTextos();
    dibujar();
  });
  ref("log").addEventListener("change", dibujar);

  // Al cambiar de tema cambian los colores de la paleta: se redibuja todo.
  new MutationObserver(() => {
    dibujarLineas();
    dibujar();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-bs-theme"] });

  function mostrar(mediciones) {
    ultimas = [...mediciones];
    dibujar();
  }

  dibujarLineas();
  ponerTextos();
  dibujar();

  return { mostrar };
}
