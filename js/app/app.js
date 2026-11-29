// Integración de la página principal (Diego).
//
// Aquí vive el ÚNICO estado de la app: las materias agregadas, las preferencias y
// lo último que se generó. Los módulos visuales solo dibujan y avisan con callbacks
// (contrato-modulos.md, "Integración"); este archivo decide qué hacer con cada aviso.
//
// DI-07 conecta: panel de entrada → listas de prioridad → Generar → pestañas y
// cuadrícula. Al cambiar de ciclo, recarga las materias agregadas para ese ciclo.
// DI-08 guarda el avance en el navegador en cada cambio y lo restaura al abrir.
// DI-09 conecta la edición manual (soltar una ficha en la cuadrícula), copiar NRC y
// guardar la cuadrícula como imagen.
import { TURNOS, construirProblema, crearOpcion, editarOpcion } from '../nucleo/index.js';
import { montarPanelEntrada } from '../entrada/panel.js';
import { buscarMaterias } from '../entrada/oferta.js';
import { copiarNRC, exportarImagen } from '../entrada/exportar.js';
import { montarListasPrioridad } from '../vista/listas.js';
import { montarCuadricula } from '../vista/cuadricula.js';
import { textoDescarga } from '../vista/formato.js';
import { montarOpciones } from './opciones.js';
import { nombreLegible } from './avisos.js';
import { generarOpciones } from './generar.js';
import { guardarAvance, leerAvance, borrarAvance, opcionVigente } from './guardado.js';

// ---------- Estado ----------
// Las formas son las de modelo-datos.md. `generado` guarda con qué materias se
// generó, porque la cuadrícula necesita esa oferta aunque después se quite una
// materia (las opciones a la vista siguen siendo las de antes hasta regenerar).
const estado = {
  materias: [],          // Materia[] de las materias agregadas
  descargada: null,      // fecha ISO de la oferta
  fuente: null,          // "siiau" | "respaldo"
  preferencias: { ciclo: null, turno: { ...TURNOS.matutino }, materias: [] },
  generado: null,        // { problema, resultado, materias } o null
};

// ---------- Módulos ----------

const opciones = montarOpciones(document.getElementById('opciones'), {
  alGenerar: generar,
  alElegir: (opcion) => {
    if (opcion) cuadricula.mostrar(opcion, estado.generado.materias);
    else cuadricula.limpiar();
    guardar(); // la pestaña elegida es la "última opción" que se restaura
  },
  alAgregar: abrirBuscador,
  alCopiar: (opcion) => copiarNRC(opcion, estado.generado.materias),
  alExportar: (opcion, indice) =>
    exportarImagen(document.getElementById('cuadricula'), `horario-${estado.preferencias.ciclo ?? 'cucei'}-opcion-${indice + 1}`),
});

const cuadricula = montarCuadricula(document.getElementById('cuadricula'), {
  alEditar: editar,
});

const listas = montarListasPrioridad(document.getElementById('listas-prioridad'), {
  materias: estado.materias,
  preferencias: estado.preferencias,
  descargada: estado.descargada,
  // Las listas devuelven las Preferencias completas, pero de ellas solo son dueñas
  // del orden, las descartadas y la fijada de cada materia. El ciclo y el turno se
  // toman del estado, por si la copia de las listas ya quedó vieja.
  alCambiar: (nuevas) => {
    estado.preferencias = { ...estado.preferencias, materias: nuevas.materias };
    huboCambios();
  },
});

const panel = montarPanelEntrada(document.getElementById('panel-entrada'), {
  alCambiarCiclo: cambiarCiclo,
  alAgregarMateria: agregarMateria,
  alQuitarMateria: quitarMateria,
  alCambiarTurno: (turno) => {
    estado.preferencias.turno = { ...turno };
    redibujarListas(); // las fichas fuera del nuevo turno se atenúan
    huboCambios();
  },
});

// ---------- Acciones ----------

function agregarMateria(materia, respuesta) {
  if (estado.materias.some((m) => m.clave === materia.clave)) return;
  estado.materias = [...estado.materias, materia];
  estado.preferencias.materias = [...estado.preferencias.materias, preferenciaInicial(materia)];
  if (respuesta) {
    estado.descargada = respuesta.descargada;
    estado.fuente = respuesta.fuente;
    pintarFuente();
  }
  redibujarListas();
  huboCambios();
}

function quitarMateria(clave) {
  estado.materias = estado.materias.filter((m) => m.clave !== clave);
  estado.preferencias.materias = estado.preferencias.materias.filter((p) => p.clave !== clave);
  redibujarListas();
  if (estado.materias.length === 0) {
    // Sin materias no hay nada que mostrar: se vuelve al estado inicial.
    estado.generado = null;
    opciones.limpiar();
    cuadricula.limpiar();
  }
  huboCambios();
}

// Al cambiar de ciclo, las materias agregadas son las del ciclo anterior: sus NRC
// y horarios ya no sirven. Se vuelve a pedir cada una para el ciclo nuevo y se
// conservan las que existan en él, con sus secciones nuevas. El orden de las fichas
// se reinicia porque las NRC son otras. Las opciones generadas se borran porque
// eran del ciclo anterior.
let numeroCambioCiclo = 0;
async function cambiarCiclo(ciclo) {
  const anterior = estado.preferencias.ciclo;
  estado.preferencias.ciclo = ciclo;
  // La primera vez (al cargar la página) o sin materias no hay nada que recargar.
  if (anterior === null || anterior === ciclo || estado.materias.length === 0) return;

  // Si el estudiante cambia de ciclo dos veces seguidas, solo cuenta la última.
  const miNumero = ++numeroCambioCiclo;
  const claves = estado.materias.map((m) => m.clave);
  estado.generado = null;
  opciones.limpiar();
  cuadricula.limpiar();
  opciones.permitirGenerar(false);
  opciones.mostrarAviso(`Cargando tus materias del ciclo nuevo…`);

  // Las búsquedas van en paralelo (Promise.all es como asyncio.gather).
  // allSettled no se detiene si una falla: cada resultado dice si salió bien.
  const respuestas = await Promise.allSettled(claves.map((clave) => buscarMaterias({ ciclo, texto: clave })));
  if (miNumero !== numeroCambioCiclo) return;

  const nuevas = [];
  const faltantes = [];
  respuestas.forEach((r, i) => {
    const materia = r.status === 'fulfilled' ? r.value.materias.find((m) => m.clave === claves[i]) : null;
    if (materia) {
      nuevas.push(materia);
      estado.descargada = r.value.descargada;
      estado.fuente = r.value.fuente;
    } else {
      faltantes.push(claves[i]);
    }
  });

  estado.materias = nuevas;
  estado.preferencias.materias = nuevas.map(preferenciaInicial);
  panel.establecer({ materias: nuevas }); // sin ciclo: el selector ya está en el nuevo
  pintarFuente();
  redibujarListas();
  opciones.mostrarAviso(faltantes.length > 0
    ? `No están en este ciclo y se quitaron: ${faltantes.join(', ')}.`
    : null);
  huboCambios();
}

// Botón Generar: construirProblema → buscarBacktracking → pestañas y cuadrícula.
function generar() {
  try {
    // Se copia la lista para que quitar una materia después no cambie la oferta
    // con la que se dibujan las opciones ya generadas.
    const materias = [...estado.materias];
    const { problema, resultado } = generarOpciones(materias, estado.preferencias);
    estado.generado = { problema, resultado, materias };
    opciones.mostrar(resultado, materias); // llama a alElegir con la opción 1
  } catch (error) {
    console.error(error);
    opciones.mostrarError(`No se pudieron generar las opciones: ${error.message}`);
  }
}

// Edición manual: el estudiante soltó en la cuadrícula la ficha `nrc` de la materia
// `clave`. editarOpcion (núcleo) cambia esa sección en la opción a la vista y la
// vuelve a evaluar; reemplazarActual la pinta con su puntaje y la cuadrícula se
// redibuja por alElegir (que además guarda).
//
// Se usa el Problema con que se generaron las opciones, no uno nuevo: la opción a la
// vista se armó con él, y sus rangos son los que explican su puntaje.
function editar(clave, nrc) {
  const opcion = opciones.opcionActual();
  if (!estado.generado || !opcion) {
    opciones.mostrarAviso('Primero genera un horario.');
    return;
  }
  try {
    opciones.reemplazarActual(editarOpcion(opcion, clave, nrc, estado.generado.problema));
    opciones.mostrarAviso(null);
  } catch (error) {
    // editarOpcion lanza un error si la sección no se puede usar. Se explica en
    // palabras del estudiante en lugar del mensaje técnico.
    opciones.mostrarAviso(motivoNoEditable(clave, nrc, opcion) ?? `No se pudo cambiar la sección: ${error.message}`);
  }
}

// Por qué una ficha no se puede soltar en la opción a la vista, o null si no se sabe.
function motivoNoEditable(clave, nrc, opcion) {
  const nombre = nombreLegible(estado.materias.find((m) => m.clave === clave)?.nombre ?? clave);
  if (!opcion.secciones.some((s) => s.clave === clave)) {
    return `${nombre} no estaba cuando generaste. Vuelve a generar.`;
  }
  const preferencia = estado.preferencias.materias.find((p) => p.clave === clave);
  if (preferencia?.descartadas.includes(nrc)) {
    return `La sección ${nrc} está descartada.`;
  }
  if (preferencia?.fijada && preferencia.fijada !== nrc) {
    return `${nombre} tiene fijada la sección ${preferencia.fijada}.`;
  }
  return `La sección ${nrc} no estaba cuando generaste. Vuelve a generar.`;
}

// Lleva al estudiante al buscador de materias. En escritorio está en la columna
// izquierda y basta con enfocarlo; en el celular hay que abrir su panel deslizable
// (offcanvas de Bootstrap) y enfocarlo cuando termine de abrirse.
function abrirBuscador() {
  const columna = document.getElementById('columnaEntrada');
  const enfocar = () => columna.querySelector('[data-ref="texto"]')?.focus();
  if (window.matchMedia('(max-width: 991.98px)').matches && globalThis.bootstrap) {
    columna.addEventListener('shown.bs.offcanvas', enfocar, { once: true });
    bootstrap.Offcanvas.getOrCreateInstance(columna).show();
  } else {
    enfocar();
  }
}

// ---------- Ayudantes ----------

// Al agregar una materia, todas sus secciones entran en el orden en que llegan,
// sin descartadas ni fijada (modelo-datos.md, "PreferenciaMateria").
function preferenciaInicial(materia) {
  return { clave: materia.clave, orden: materia.secciones.map((s) => s.nrc), descartadas: [], fijada: null };
}

// El contrato pide NO regenerar solo: se avisa que las opciones quedaron viejas.
// Todo cambio del estudiante pasa por aquí, así que aquí también se guarda.
function huboCambios() {
  opciones.permitirGenerar(estado.materias.length > 0);
  opciones.marcarDesactualizado(estado.generado !== null);
  guardar();
}

// ---------- Guardar y restaurar (DI-08) ----------

// Mientras se restaura, los módulos avisan cosas (por ejemplo, alElegir al mostrar
// la opción guardada). No se guarda hasta terminar, para no escribir un estado a medias.
let restaurando = false;

function guardar() {
  if (restaurando) return;
  guardarAvance({
    materias: estado.materias,
    descargada: estado.descargada,
    fuente: estado.fuente,
    preferencias: estado.preferencias,
    opcionActual: opciones.opcionActual(),
  });
}

// Al abrir la página: si hay un avance guardado, se pinta en cada módulo.
// Solo se guarda la opción a la vista (no las tres), así que se muestra en una sola
// pestaña; Generar vuelve a dar las tres.
function restaurar() {
  const avance = leerAvance();
  if (!avance) {
    borrarAvance(); // si había algo dañado, que no se vuelva a leer en cada carga
    return;
  }
  restaurando = true;
  try {
    estado.materias = avance.materias;
    estado.descargada = avance.descargada;
    estado.fuente = avance.fuente;
    estado.preferencias = avance.preferencias;

    panel.establecer({
      ciclo: estado.preferencias.ciclo,
      materias: estado.materias,
      turno: estado.preferencias.turno,
    });
    redibujarListas();
    if (estado.fuente) pintarFuente();

    if (avance.opcionActual) restaurarOpcion(avance.opcionActual);
  } catch (error) {
    // Si algo del guardado rompe un módulo, se empieza de cero en vez de dejar la
    // página a medias.
    console.error(error);
    borrarAvance();
    location.reload();
  } finally {
    restaurando = false;
  }
}

function restaurarOpcion(guardada) {
  // El problema se arma con las preferencias de ahora: es el que usará la edición
  // manual si el estudiante arrastra una ficha sin volver a generar.
  const problema = construirProblema(estado.materias, estado.preferencias);
  const materias = [...estado.materias];
  let opcion = guardada;
  let vigente = false;
  if (opcionVigente(guardada, problema)) {
    // Se vuelve a evaluar con el turno y los rangos de ahora. Si el puntaje cambió,
    // el estudiante cambió algo después de generar y conviene avisarle.
    const nrcPorClave = new Map(guardada.secciones.map((s) => [s.clave, s.nrc]));
    const seleccion = problema.materias.map((m) => m.candidatas.find((c) => c.nrc === nrcPorClave.get(m.clave)));
    opcion = crearOpcion(seleccion, problema.turno);
    vigente = JSON.stringify(opcion.puntaje) === JSON.stringify(guardada.puntaje);
  }
  const resultado = { opciones: [opcion], sinOpciones: problema.sinOpciones, estadisticas: null };
  estado.generado = { problema, resultado, materias };
  opciones.mostrar(resultado, materias);
  opciones.marcarDesactualizado(!vigente);
  opciones.mostrarAviso('Recuperamos tu último horario.');
}

// Si las listas no pueden dibujar una materia (por ejemplo, un dato raro de SIIAU),
// el error se muestra en la página y la app sigue: el estado ya se actualizó y
// Generar debe seguir funcionando aunque una lista no se vea.
function redibujarListas() {
  try {
    listas.actualizar(estado.materias, estado.preferencias, estado.descargada);
  } catch (error) {
    console.error(error);
    opciones.mostrarError(`No se pudieron dibujar las listas de prioridad: ${error.message}`);
  }
}

// Indicador de la barra superior: verde si la oferta vino de SIIAU, ámbar si del respaldo.
function pintarFuente() {
  const indicador = document.getElementById('estado-fuente');
  const texto = document.getElementById('estado-fuente-texto');
  indicador.dataset.fuente = estado.fuente ?? '';
  const cuando = textoDescarga(estado.descargada);
  const origen = estado.fuente === 'siiau' ? 'SIIAU' : estado.fuente === 'respaldo' ? 'Respaldo' : 'Ejemplo';
  texto.textContent = cuando ? `${origen} del ${cuando}` : origen;
}

// Al cargar: primero el avance guardado y luego el estado del botón Generar. No se
// llama a huboCambios() porque marcaría como viejas las opciones recién restauradas.
restaurar();
opciones.permitirGenerar(estado.materias.length > 0);
