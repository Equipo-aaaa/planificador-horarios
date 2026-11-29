// DI-08 · Guardar el avance en el navegador.
//
// Guarda en localStorage, con la llave "horarios:v1", lo que el estudiante lleva:
// las materias agregadas (con su oferta), las preferencias y la opción a la vista
// (forma en modelo-datos.md, "Estado guardado en el navegador"). Al abrir la página
// se lee y se restaura, para que recargar no borre su trabajo.
//
// Es un módulo puro: no toca el DOM y recibe el almacén como parámetro (por defecto
// localStorage), así que se prueba en Node con un objeto falso
// (tests/pruebas-guardado.js).

export const LLAVE_GUARDADO = 'horarios:v1';
export const VERSION_GUARDADO = 1;

// En Node o en un navegador que bloquea el almacenamiento (modo privado de algunos
// navegadores), solo LEER `localStorage` ya lanza un error. Por eso se pide dentro
// de un try: sin almacén, la app funciona igual pero no guarda.
function almacenPorDefecto() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Guarda el avance. Devuelve true si se pudo.
 * @param {{ materias, descargada, fuente, preferencias, opcionActual }} avance
 */
export function guardarAvance(avance, almacen = almacenPorDefecto()) {
  if (!almacen) return false;
  const datos = {
    version: VERSION_GUARDADO,
    materias: avance.materias,
    descargada: avance.descargada ?? null,
    fuente: avance.fuente ?? null,
    preferencias: avance.preferencias,
    opcionActual: avance.opcionActual ?? null,
  };
  try {
    almacen.setItem(LLAVE_GUARDADO, JSON.stringify(datos));
    return true;
  } catch {
    // Pasa si el almacén está lleno (unos 5 MB) o bloqueado. No es grave: el
    // estudiante puede seguir trabajando, solo no se guarda.
    return false;
  }
}

/**
 * Lee el avance guardado. Devuelve el avance o null si no hay, si el JSON está
 * dañado o si no tiene la forma esperada (el contrato pide ignorarlo y empezar de cero).
 */
export function leerAvance(almacen = almacenPorDefecto()) {
  if (!almacen) return null;
  let texto;
  try {
    texto = almacen.getItem(LLAVE_GUARDADO);
  } catch {
    return null;
  }
  if (!texto) return null;
  try {
    return validarAvance(JSON.parse(texto));
  } catch {
    return null; // JSON.parse falla si el texto está cortado o lo editaron a mano
  }
}

// Borra el avance (por ejemplo, si estaba dañado, para no leerlo en cada carga).
export function borrarAvance(almacen = almacenPorDefecto()) {
  try {
    almacen?.removeItem(LLAVE_GUARDADO);
  } catch { /* nada que hacer */ }
}

// ---------- Validación ----------
// Lo guardado pudo venir de una versión vieja de la página o estar a medias. Antes
// de usarlo se revisa que tenga lo mínimo para no romper los módulos al restaurar.
// Es como validar un JSON en Python antes de hacer datos["materias"][0]["clave"].

const esTexto = (x) => typeof x === 'string';
const esEntero = (x) => Number.isInteger(x);
const esListaDeTextos = (x) => Array.isArray(x) && x.every(esTexto);

function esSeccion(s) {
  return s && esTexto(s.nrc) && Array.isArray(s.sesiones)
    && s.sesiones.every((x) => x && esEntero(x.dia) && esEntero(x.inicio) && esEntero(x.fin));
}

function esMateria(m) {
  return m && esTexto(m.clave) && esTexto(m.nombre) && Array.isArray(m.secciones) && m.secciones.every(esSeccion);
}

function esTurno(t) {
  return t && esTexto(t.tipo) && esEntero(t.inicio) && esEntero(t.fin) && t.inicio < t.fin;
}

function esPreferenciaMateria(p) {
  return p && esTexto(p.clave) && esListaDeTextos(p.orden) && esListaDeTextos(p.descartadas)
    && (p.fijada === null || p.fijada === undefined || p.orden.includes(p.fijada));
}

function esOpcion(o) {
  return o && Array.isArray(o.secciones) && o.secciones.length > 0
    && o.secciones.every((s) => s && esTexto(s.clave) && esTexto(s.nrc))
    && o.puntaje && esEntero(o.puntaje.conflictos) && esEntero(o.puntaje.costo)
    && Array.isArray(o.empalmes);
}

/**
 * Revisa la forma de un avance leído. Devuelve una copia normalizada o null.
 * Exportada para probarla sola.
 */
export function validarAvance(datos) {
  if (!datos || datos.version !== VERSION_GUARDADO) return null;
  const { materias, preferencias } = datos;
  if (!Array.isArray(materias) || !materias.every(esMateria)) return null;
  if (!preferencias || !esTurno(preferencias.turno)) return null;
  if (!Array.isArray(preferencias.materias) || !preferencias.materias.every(esPreferenciaMateria)) return null;

  // Cada materia agregada tiene sus preferencias y viceversa, en el mismo orden;
  // si no, las listas y el panel mostrarían cosas distintas.
  const claves = materias.map((m) => m.clave);
  const clavesPref = preferencias.materias.map((p) => p.clave);
  if (claves.length !== clavesPref.length || claves.some((c, i) => c !== clavesPref[i])) return null;

  // La opción es lo menos importante: si está mal o habla de una sección que no
  // está en la oferta guardada, se descarta solo ella y se conserva lo demás.
  let opcionActual = esOpcion(datos.opcionActual) ? datos.opcionActual : null;
  if (opcionActual && !opcionEnOferta(opcionActual, materias)) opcionActual = null;

  return {
    materias,
    descargada: esTexto(datos.descargada) ? datos.descargada : null,
    fuente: datos.fuente === 'siiau' || datos.fuente === 'respaldo' ? datos.fuente : null,
    preferencias: {
      ciclo: esTexto(preferencias.ciclo) ? preferencias.ciclo : null,
      turno: { ...preferencias.turno },
      // Un avance viejo podría no traer `fijada`: se completa con null.
      materias: preferencias.materias.map((p) => ({ ...p, fijada: p.fijada ?? null })),
    },
    opcionActual,
  };
}

// La cuadrícula necesita encontrar cada sección de la opción en la oferta.
function opcionEnOferta(opcion, materias) {
  const porClave = new Map(materias.map((m) => [m.clave, m]));
  return opcion.secciones.every((s) => porClave.get(s.clave)?.secciones.some((x) => x.nrc === s.nrc));
}

/**
 * ¿La opción guardada sigue correspondiendo a las preferencias actuales?
 * Es así si tiene una sección por cada materia del problema y cada una sigue siendo
 * candidata (no se descartó, no se fijó otra). Si no, la página la muestra pero
 * avisa que hay que volver a generar.
 */
export function opcionVigente(opcion, problema) {
  if (!opcion || opcion.secciones.length !== problema.materias.length) return false;
  return problema.materias.every((materia, i) => {
    const elegida = opcion.secciones[i];
    return elegida.clave === materia.clave && materia.candidatas.some((c) => c.nrc === elegida.nrc);
  });
}
