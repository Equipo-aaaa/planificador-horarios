import { crearFicha } from "./ficha.js";
import { descartar, recuperar, alternarFijada } from "./cambios.js";
import { GRUPO_FICHAS } from "./arrastre.js";
import { minutosFueraDeTurno } from "../nucleo/index.js";
import { duracion } from "./formato.js";

// Mismo número de colores que la cuadrícula: la pestaña de la materia i lleva el
// color del bloque de esa materia en el horario.
const NUM_COLORES = 8;

// Nombre corto para la pestaña: las materias de SIIAU vienen en mayúsculas y largas.
function nombreCorto(nombre) {
  const menores = new Set(["de", "del", "la", "las", "los", "y", "e", "en", "a"]);
  const legible = nombre
    .toLowerCase()
    .split(/\s+/)
    .map((p, i) => (i > 0 && menores.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(" ");
  return legible.length > 20 ? `${legible.slice(0, 18).trimEnd()}…` : legible;
}

function crear(etiqueta, clase, texto) {
  const elemento = document.createElement(etiqueta);
  if (clase) elemento.className = clase;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

const ACCIONES = { fijar: alternarFijada, descartar, recuperar };

const FOCO_SIGUIENTE = { fijar: "fijar", descartar: "recuperar", recuperar: "fijar" };

export function montarListasPrioridad(contenedor, opciones) {
  const { alCambiar } = opciones;

  if (typeof Sortable === "undefined") {
    throw new Error("Falta cargar SortableJS antes de montar las listas de prioridad");
  }

  contenedor.classList.add("listas");

  let actual = {
    materias: opciones.materias,
    preferencias: opciones.preferencias,
    descargada: opciones.descargada,
  };
  let ordenables = [];
  // Materia cuya lista se ve. Hay una pestaña por materia para que la columna no se
  // vuelva una lista enorme; se recuerda al redibujar (por ejemplo, al fijar).
  let activa = null;

  function crearBoton(accion, icono, texto, clave, nrc, { visible = false, presionado } = {}) {
    const boton = crear("button", "lista__boton");
    boton.type = "button";
    boton.dataset.accion = accion;
    boton.dataset.clave = clave;
    boton.dataset.nrc = nrc;
    boton.title = texto;
    boton.setAttribute("aria-label", `${texto}: NRC ${nrc}`);
    if (presionado !== undefined) boton.setAttribute("aria-pressed", String(presionado));
    boton.append(crear("i", `bi ${icono}`));
    if (visible) boton.append(crear("span", "lista__boton-texto", texto));
    return boton;
  }

  function crearItem(seccion, materia, preferencia) {
    const item = crear("div", "lista__item");
    item.dataset.nrc = seccion.nrc;
    item.dataset.clave = materia.clave;

    const asa = crear("span", "lista__asa");
    asa.setAttribute("role", "img");
    asa.setAttribute("aria-label", "Arrastrar para reordenar o soltar en el horario");
    asa.title = "Arrastrar para reordenar o soltar en el horario";
    asa.append(crear("i", "bi bi-grip-vertical"));

    const fijada = preferencia.fijada === seccion.nrc;
    const ficha = crearFicha(seccion, {
      clave: materia.clave,
      nombreMateria: materia.nombre,
      estado: fijada ? "fijada" : "normal",
      // La hora de descarga ya está en la barra superior; repetirla en cada ficha
      // de la lista le añadía una o dos líneas.
    });

    // Fuera del turno elegido: se atenúa en vez de esconderla, porque si lo del turno
    // se llena, el estudiante todavía puede necesitarla. El cálculo es el del núcleo.
    const turno = actual.preferencias.turno;
    const fuera = turno ? minutosFueraDeTurno(seccion, turno) : 0;
    if (fuera > 0) {
      item.classList.add("lista__item--fuera");
      const etiqueta = crear("div", "ficha__fuera", `Fuera de turno: ${duracion(fuera)}`);
      ficha.append(etiqueta);
    }

    const acciones = crear("div", "lista__acciones");
    acciones.append(
      crearBoton(
        "fijar",
        fijada ? "bi-pin-angle-fill" : "bi-pin-angle",
        fijada ? "Quitar fijación" : "Fijar",
        materia.clave,
        seccion.nrc,
        { presionado: fijada },
      ),
      crearBoton("descartar", "bi-x-circle", "Descartar", materia.clave, seccion.nrc),
    );

    item.append(asa, ficha, acciones);
    return item;
  }

  function crearDescartada(seccion, materia) {
    const fila = crear("div", "lista__descartada");
    fila.append(
      crearFicha(seccion, {
        clave: materia.clave,
        nombreMateria: materia.nombre,
        estado: "descartada",
        descargada: actual.descargada,
      }),
      crearBoton("recuperar", "bi-arrow-counterclockwise", "Recuperar", materia.clave, seccion.nrc, { visible: true }),
    );
    return fila;
  }

  function alReordenar(clave, ordenNuevo) {
    const nuevas = structuredClone(actual.preferencias);
    nuevas.materias.find((p) => p.clave === clave).orden = ordenNuevo;
    actual = { ...actual, preferencias: nuevas };
    if (alCambiar) alCambiar(structuredClone(nuevas));
  }

  function destruirOrdenables() {
    for (const ordenable of ordenables) ordenable.destroy();
    ordenables = [];
  }

  function buscarSeccion(materia, nrc) {
    const seccion = materia.secciones.find((s) => s.nrc === nrc);
    if (!seccion) throw new Error(`La oferta no tiene la sección ${nrc} de ${materia.clave}`);
    return seccion;
  }

  function pintar() {
    destruirOrdenables();
    contenedor.replaceChildren();

    const materiaPorClave = new Map(actual.materias.map((m) => [m.clave, m]));
    const claves = actual.preferencias.materias.map((p) => p.clave);
    if (!claves.includes(activa)) activa = claves[0] ?? null;

    if (claves.length > 1) contenedor.append(crearPestanas(materiaPorClave));

    for (const [indice, preferencia] of actual.preferencias.materias.entries()) {
      const materia = materiaPorClave.get(preferencia.clave);
      if (!materia) {
        throw new Error(`Las preferencias incluyen ${preferencia.clave}, pero esa materia no está en la oferta`);
      }

      const lista = crear("section", `lista lista--c${indice % NUM_COLORES}`);
      lista.id = `lista-${preferencia.clave}`;
      // Las otras listas siguen existiendo (ocultas) para no perder sus ordenables.
      lista.hidden = preferencia.clave !== activa;
      const encabezado = crear("header", "lista__encabezado");
      encabezado.append(crear("h3", "lista__titulo", materia.nombre));
      encabezado.append(crear("span", "lista__clave", materia.clave));
      lista.append(encabezado);

      const fichas = crear("div", "lista__fichas");
      for (const nrc of preferencia.orden) {
        fichas.append(crearItem(buscarSeccion(materia, nrc), materia, preferencia));
      }
      if (preferencia.orden.length === 0) {
        fichas.append(crear("p", "lista__vacia", "Sin secciones activas: recupera alguna para generar horarios."));
      }
      lista.append(fichas);

      if (preferencia.descartadas.length > 0) {
        const zona = crear("div", "lista__descartadas");
        zona.append(crear("h4", "lista__subtitulo", `Descartadas (${preferencia.descartadas.length})`));
        for (const nrc of preferencia.descartadas) {
          zona.append(crearDescartada(buscarSeccion(materia, nrc), materia));
        }
        lista.append(zona);
      }

      contenedor.append(lista);

      const ordenable = Sortable.create(fichas, {
        animation: 150,
        group: { name: GRUPO_FICHAS, pull: "clone", put: false },
        handle: ".lista__asa",
        draggable: ".lista__item",
        dataIdAttr: "data-nrc",
        scroll: true,
        // Con el arrastre nativo, Sortable deja el scroll al navegador, y Chrome no lo
        // hace dentro de una columna con overflow: al subir una ficha la columna no se
        // movía. Así Sortable hace su propio scroll cerca de los bordes.
        forceAutoScrollFallback: true,
        scrollSensitivity: 80,
        scrollSpeed: 18,
        bubbleScroll: true,
        onEnd: (evento) => {
          if (evento.from !== evento.to) return;
          if (evento.oldIndex === evento.newIndex) return;
          alReordenar(materia.clave, ordenable.toArray());
        },
      });
      ordenables.push(ordenable);
    }
  }

  function crearPestanas(materiaPorClave) {
    const barra = crear("div", "listas__pestanas");
    barra.setAttribute("role", "tablist");
    barra.setAttribute("aria-label", "Materias");
    actual.preferencias.materias.forEach((preferencia, indice) => {
      const materia = materiaPorClave.get(preferencia.clave);
      const boton = crear("button", `listas__pestana lista--c${indice % NUM_COLORES}`);
      boton.type = "button";
      boton.dataset.materia = preferencia.clave;
      boton.setAttribute("role", "tab");
      boton.setAttribute("aria-selected", String(preferencia.clave === activa));
      boton.setAttribute("aria-controls", `lista-${preferencia.clave}`);
      boton.title = `${materia.nombre} (${preferencia.orden.length} secciones)`;
      const punto = crear("span", "listas__punto");
      punto.setAttribute("aria-hidden", "true");
      boton.append(punto, nombreCorto(materia.nombre));
      if (preferencia.fijada) {
        const pin = crear("i", "bi bi-pin-angle-fill listas__pin");
        pin.setAttribute("aria-label", "Con sección fijada");
        boton.append(pin);
      }
      barra.append(boton);
    });
    return barra;
  }

  contenedor.addEventListener("click", (evento) => {
    const pestana = evento.target.closest("button[data-materia]");
    if (pestana && contenedor.contains(pestana)) {
      activa = pestana.dataset.materia;
      for (const lista of contenedor.querySelectorAll(".lista")) lista.hidden = lista.id !== `lista-${activa}`;
      for (const otra of contenedor.querySelectorAll("button[data-materia]")) {
        otra.setAttribute("aria-selected", String(otra === pestana));
      }
      return;
    }

    const boton = evento.target.closest("button[data-accion]");
    if (!boton || !contenedor.contains(boton)) return;

    const { accion, clave, nrc } = boton.dataset;
    if (!ACCIONES[accion]) return;

    const nuevas = ACCIONES[accion](actual.preferencias, clave, nrc);
    actual = { ...actual, preferencias: nuevas };

    pintar();
    const siguiente = contenedor.querySelector(
      `button[data-accion="${FOCO_SIGUIENTE[accion]}"][data-clave="${clave}"][data-nrc="${nrc}"]`,
    );
    if (siguiente) siguiente.focus();

    if (alCambiar) alCambiar(structuredClone(nuevas));
  });

  function actualizar(materias, preferencias, descargada) {
    actual = { materias, preferencias, descargada };
    pintar();
  }

  pintar();
  return { actualizar };
}