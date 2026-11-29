// DI-07 · Barra de opciones (#opciones): botón Generar, pestañas Opción 1, 2, 3,
// resumen del puntaje y avisos de choques y de materias sin secciones.
// DI-09 agrega Copiar NRC y Guardar imagen, y reemplazarActual() para la edición manual.
//
// Igual que los módulos de los demás, se "monta" en un contenedor y no guarda el
// estado de la app: avisa con callbacks y la integración (app.js) decide qué hacer.
// Lo único que recuerda es lo necesario para dibujarse: el último resultado y qué
// pestaña está elegida.
import { avisoChoques, avisoSinHorario, avisoSinOpciones, duracion, nombreLegible } from './avisos.js';

function crear(etiqueta, clase, texto) {
  const elemento = document.createElement(etiqueta);
  if (clase) elemento.className = clase;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

/**
 * @param {HTMLElement} contenedor  Normalmente #opciones.
 * @param {Object} opciones
 *   - alGenerar():               se llama al presionar Generar.
 *   - alElegir(opcion, indice):  se llama al mostrar un resultado y al cambiar de
 *                                pestaña, para que la integración dibuje la opción
 *                                en la cuadrícula.
 *   - alCopiar(opcion, indice):  (opcional) Copiar NRC. Devuelve una Promise; si se
 *                                cumple, el enlace dice "Copiado" un momento.
 *   - alExportar(opcion, indice): (opcional) Guardar imagen. Igual que alCopiar.
 *   Si no se pasa alCopiar o alExportar, su enlace no aparece (así la demo no cambia).
 * @returns {{ mostrar, reemplazarActual, limpiar, permitirGenerar, marcarDesactualizado, mostrarError, mostrarAviso, opcionActual }}
 */
export function montarOpciones(contenedor, { alGenerar = () => {}, alElegir = () => {}, alCopiar = null, alExportar = null, alAgregar = null } = {}) {
  // Estructura fija. Lo que depende de los datos se llena con textContent más abajo,
  // nunca con innerHTML, para que un nombre de materia raro no rompa la página.
  contenedor.classList.add('opciones');
  contenedor.innerHTML = `
    <div class="opciones__barra">
      <div class="segmentado opciones__pestanas" role="group" aria-label="Opciones de horario" data-ref="pestanas"></div>
      <div class="opciones__acciones">
        <button class="enlace opciones__agregar" type="button" data-ref="agregar">
          <i class="bi bi-plus-lg" aria-hidden="true"></i><span>Materias</span>
        </button>
        <button class="enlace opciones__ordenar" type="button" data-ref="ordenar">
          <i class="bi bi-sort-down" aria-hidden="true"></i><span>Ordenar secciones</span>
        </button>
        <button class="enlace" type="button" data-ref="copiar" disabled>
          <i class="bi bi-copy" aria-hidden="true"></i><span>Copiar NRC</span>
        </button>
        <button class="enlace" type="button" data-ref="exportar" disabled>
          <i class="bi bi-image" aria-hidden="true"></i><span>Guardar imagen</span>
        </button>
        <button class="boton opciones__generar" type="button" data-ref="generar" disabled>
          <i class="bi bi-arrow-repeat" aria-hidden="true"></i>Generar
        </button>
      </div>
    </div>
    <div class="opciones__metricas" data-ref="metricas" hidden></div>
    <ul class="opciones__secciones" data-ref="secciones" aria-label="Secciones de la opción" hidden></ul>
    <p class="opciones__vacio" data-ref="vacio"><button class="enlace" type="button" data-ref="agregar-vacio">Agrega tus materias</button>, ordénalas y presiona <b>Generar</b>.</p>
    <div class="aviso" data-ref="aviso-choques" role="status" hidden>
      <i class="bi bi-exclamation-triangle" aria-hidden="true"></i><span></span>
    </div>
    <div class="aviso" data-ref="aviso-sin-opciones" role="status" hidden>
      <i class="bi bi-slash-circle" aria-hidden="true"></i><span></span>
    </div>
    <p class="aviso opciones__info" data-ref="aviso-sin-horario" role="status" hidden>
      <i class="bi bi-calendar-x" aria-hidden="true"></i><span></span>
    </p>
    <p class="aviso opciones__info" data-ref="aviso-info" role="status" hidden>
      <i class="bi bi-info-circle" aria-hidden="true"></i><span></span>
    </p>
    <div class="aviso" data-ref="aviso-error" role="alert" hidden>
      <i class="bi bi-bug" aria-hidden="true"></i><span></span>
    </div>
    <p class="aviso opciones__desactualizado" data-ref="desactualizado" hidden>
      <i class="bi bi-info-circle" aria-hidden="true"></i>
      <span>Hubo cambios. Vuelve a generar.</span>
    </p>
    <p class="nota opciones__estadisticas mono" data-ref="estadisticas"></p>
    <p class="opciones__pista" data-ref="pista" hidden>
      <i class="bi bi-hand-index" aria-hidden="true"></i>
      <span>Arrastra una ficha de tus prioridades a la cuadrícula para cambiar esa sección.</span>
      <button class="boton-icono opciones__cerrar-pista" type="button" data-ref="cerrar-pista" aria-label="Ocultar pista">
        <i class="bi bi-x-lg" aria-hidden="true"></i>
      </button>
    </p>
  `;

  const ref = (nombre) => contenedor.querySelector(`[data-ref="${nombre}"]`);
  const botonGenerar = ref('generar');

  // Último resultado mostrado: { opciones, sinOpciones, estadisticas }, el Map de
  // nombres de materia y la pestaña elegida.
  let resultado = null;
  let nombres = new Map();
  let materiasGeneradas = [];
  let indice = 0;
  // Pestañas cuya opción cambió el estudiante arrastrando una ficha (llevan un lápiz).
  let editadas = new Set();

  botonGenerar.addEventListener('click', () => alGenerar());

  // Celular: las listas de prioridad quedan debajo de la cuadrícula; este enlace
  // lleva hasta ellas (el CSS lo oculta en escritorio, donde se ven a un lado).
  ref('ordenar').addEventListener('click', () => {
    document.querySelector('.columna-prioridades')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // Pista de la edición manual: se muestra con la primera opción y deja de salir
  // cuando el estudiante la cierra o edita una vez (se recuerda en el navegador).
  const LLAVE_PISTA = 'horarios:pista-arrastre';
  ref('cerrar-pista').addEventListener('click', () => ocultarPista());
  function pistaVista() {
    try { return localStorage.getItem(LLAVE_PISTA) === 'vista'; } catch { return false; }
  }
  function ocultarPista() {
    ref('pista').hidden = true;
    try { localStorage.setItem(LLAVE_PISTA, 'vista'); } catch { /* sin almacén: solo se oculta */ }
  }

  // Abrir el buscador de materias desde la barra. En el celular el buscador vive en
  // un panel deslizable que solo abría el botón ≡ de la barra superior, y no era
  // obvio; el enlace "Materias" aparece solo ahí (lo oculta el CSS en escritorio).
  for (const boton of [ref('agregar'), ref('agregar-vacio')]) {
    if (alAgregar) boton.addEventListener('click', () => alAgregar());
    else boton.replaceWith(...(boton.dataset.ref === 'agregar-vacio' ? [boton.textContent] : []));
  }

  // Copiar NRC y Guardar imagen: el trabajo lo hace la integración (con las funciones
  // de Daniel); aquí solo se llama al callback y se muestra cómo salió.
  conectarAccion(ref('copiar'), alCopiar, 'Copiado', 'No se pudieron copiar los NRC');
  conectarAccion(ref('exportar'), alExportar, 'Imagen guardada', 'No se pudo guardar la imagen');

  function conectarAccion(boton, accion, textoHecho, textoError) {
    if (!accion) {
      boton.hidden = true;
      return;
    }
    const etiqueta = boton.querySelector('span');
    const original = etiqueta.textContent;
    let temporizador = null;
    boton.addEventListener('click', async () => {
      const opcion = opcionActual();
      if (!opcion) return;
      boton.disabled = true; // evita dos clics seguidos mientras trabaja
      try {
        await accion(opcion, indice);
        ponerAviso('aviso-error', null);
        etiqueta.textContent = textoHecho;
        boton.classList.add('hecho');
        clearTimeout(temporizador);
        temporizador = setTimeout(() => {
          etiqueta.textContent = original;
          boton.classList.remove('hecho');
        }, 1600);
      } catch (error) {
        console.error(error);
        ponerAviso('aviso-error', `${textoError}: ${error.message}`);
      } finally {
        boton.disabled = opcionActual() === null;
      }
    });
  }

  // Copiar e imagen solo tienen sentido con una opción a la vista.
  function actualizarAcciones() {
    const hay = opcionActual() !== null;
    ref('copiar').disabled = !hay;
    ref('exportar').disabled = !hay;
  }

  // Un solo listener para las tres pestañas: se ve en qué botón cayó el clic
  // (delegación de eventos), así no hay que volver a conectarlas al redibujar.
  ref('pestanas').addEventListener('click', (evento) => {
    const boton = evento.target.closest('button[data-indice]');
    if (!boton || !resultado) return;
    elegir(Number(boton.dataset.indice));
  });

  function ponerAviso(nombre, texto) {
    const aviso = ref(nombre);
    aviso.hidden = texto === null;
    aviso.querySelector('span').textContent = texto ?? '';
  }

  function crearMetrica(etiqueta, valor, clase = '') {
    const metrica = crear('div', 'opciones__metrica');
    metrica.append(crear('span', '', etiqueta), crear('b', `mono ${clase}`.trim(), valor));
    return metrica;
  }

  function dibujarPestanas() {
    const botones = resultado.opciones.map((opcion, i) => {
      const boton = crear('button');
      boton.type = 'button';
      boton.dataset.indice = i;
      boton.setAttribute('aria-pressed', String(i === indice));
      // El punto verde o rojo deja ver de un vistazo cuáles opciones tienen choques.
      const choca = opcion.puntaje.conflictos > 0;
      const punto = crear('span', `opciones__punto${choca ? ' opciones__punto--mal' : ''}`);
      punto.setAttribute('aria-hidden', 'true');
      boton.append(punto, `Opción ${i + 1}`);
      boton.title = choca ? 'Tiene choques' : 'Sin choques';
      if (editadas.has(i)) {
        const lapiz = crear('i', 'bi bi-pencil opciones__editada');
        lapiz.setAttribute('aria-hidden', 'true');
        boton.append(lapiz);
        boton.title += ' (editada a mano)';
      }
      return boton;
    });
    ref('pestanas').replaceChildren(...botones);
  }

  function dibujarOpcion() {
    const opcion = resultado.opciones[indice];
    const p = opcion.puntaje;
    ref('metricas').hidden = false;
    ref('metricas').replaceChildren(
      crearMetrica('Choques', String(p.conflictos), p.conflictos > 0 ? 'mal' : 'bien'),
      crearMetrica('Costo', String(p.costo)),
      crearMetrica('Fuera de turno', duracion(p.minutosFuera)),
      crearMetrica('Huecos', duracion(p.huecos)),
    );
    dibujarSecciones(opcion);
    ponerAviso('aviso-choques', avisoChoques(resultado.opciones, indice, nombres));
    ponerAviso('aviso-sin-horario', avisoSinHorario(opcion, materiasGeneradas));
    for (const boton of ref('pestanas').children) {
      boton.setAttribute('aria-pressed', String(Number(boton.dataset.indice) === indice));
    }
    actualizarAcciones();
    ref('pista').hidden = pistaVista();
    alElegir(opcion, indice);
  }

  // Qué sección quedó de cada materia y con qué profesor, para no tener que buscarlo
  // en la cuadrícula. Las que chocan van marcadas.
  function dibujarSecciones(opcion) {
    const porClave = new Map(materiasGeneradas.map((m) => [m.clave, m]));
    const enConflicto = new Set(opcion.empalmes.flatMap((e) => [e.claveA, e.claveB]));
    const lista = ref('secciones');
    lista.replaceChildren(...opcion.secciones.map(({ clave, nrc }, i) => {
      const materia = porClave.get(clave);
      const seccion = materia?.secciones.find((x) => x.nrc === nrc);
      const fila = crear('li', `opciones__seccion lista--c${i % 8}${enConflicto.has(clave) ? ' opciones__seccion--choca' : ''}`);
      fila.append(
        crear('span', 'opciones__seccion-materia', nombreLegible(materia?.nombre ?? clave)),
        crear('span', 'opciones__seccion-nrc', nrc),
        crear('span', 'opciones__seccion-profesor', seccion?.profesor || 'Profesor sin asignar'),
      );
      return fila;
    }));
    lista.hidden = opcion.secciones.length === 0;
  }

  function elegir(nuevo) {
    if (nuevo === indice) return;
    indice = nuevo;
    dibujarOpcion();
  }

  /**
   * Muestra un ResultadoBusqueda.
   * @param {Object} nuevo     ResultadoBusqueda del backtracking.
   * @param {Object[]} materias Materia[] con que se generó, para los nombres.
   * @param {number} [inicial] Pestaña a mostrar (la restaura el guardado, DI-08).
   */
  function mostrar(nuevo, materias, inicial = 0) {
    resultado = nuevo;
    editadas = new Set();
    ponerAviso('aviso-error', null);
    ponerAviso('aviso-info', null);
    materiasGeneradas = materias;
    nombres = new Map(materias.map((m) => [m.clave, m.nombre]));
    indice = Math.min(Math.max(inicial, 0), Math.max(nuevo.opciones.length - 1, 0));
    marcarDesactualizado(false);

    // Una opción restaurada del guardado (DI-08) no trae estadísticas: no se corrió
    // ninguna búsqueda al abrir la página.
    if (nuevo.estadisticas) {
      const { nodos, combinaciones, ms } = nuevo.estadisticas;
      ref('estadisticas').textContent =
        `Backtracking: ${nodos} nodos, ${combinaciones} horarios completos, ${ms.toFixed(1)} ms`;
    } else {
      ref('estadisticas').textContent = '';
    }
    ponerAviso('aviso-sin-opciones', avisoSinOpciones(nuevo.sinOpciones, nombres));

    if (nuevo.opciones.length === 0) {
      // Pasa si todas las materias se quedaron sin secciones: no hay nada que dibujar.
      ref('pestanas').replaceChildren();
      ref('metricas').hidden = true;
      ref('secciones').hidden = true;
      ref('vacio').hidden = true;
      ponerAviso('aviso-choques', null);
      ponerAviso('aviso-sin-horario', null);
      actualizarAcciones();
      alElegir(null, -1);
      return;
    }
    ref('vacio').hidden = true;
    dibujarPestanas();
    dibujarOpcion();
  }

  /**
   * (DI-09) Cambia la opción de la pestaña a la vista por la que devolvió
   * editarOpcion, y redibuja puntaje, avisos y cuadrícula (vía alElegir). Las otras
   * pestañas no cambian. No se reordenan: el estudiante eligió esta a propósito.
   */
  function reemplazarActual(opcion) {
    if (!resultado || !resultado.opciones[indice]) return;
    // Se copia la lista en lugar de modificarla, porque es la misma que tiene
    // app.js en estado.generado.resultado.
    const nuevas = [...resultado.opciones];
    nuevas[indice] = opcion;
    resultado = { ...resultado, opciones: nuevas };
    editadas.add(indice);
    ocultarPista(); // ya sabe arrastrar
    dibujarPestanas();
    dibujarOpcion();
  }

  // Vuelve al estado inicial (por ejemplo, al quitar todas las materias).
  function limpiar() {
    resultado = null;
    indice = 0;
    editadas = new Set();
    actualizarAcciones();
    ref('pista').hidden = true;
    ref('pestanas').replaceChildren();
    ref('metricas').hidden = true;
    ref('secciones').hidden = true;
    ref('vacio').hidden = false;
    ref('estadisticas').textContent = '';
    ponerAviso('aviso-choques', null);
    ponerAviso('aviso-sin-opciones', null);
    ponerAviso('aviso-sin-horario', null);
    ponerAviso('aviso-error', null);
    marcarDesactualizado(false);
  }

  // Si algo falla (la búsqueda, las listas…), se dice en la página en lugar de solo
  // en consola, para que se vea qué pasó. Se conserva lo que ya estaba a la vista.
  function mostrarError(texto) {
    ponerAviso('aviso-error', texto);
  }

  // Generar solo tiene sentido con al menos una materia agregada.
  function permitirGenerar(permitido) {
    botonGenerar.disabled = !permitido;
  }

  // El contrato pide no regenerar solo al cambiar prioridades. Mientras tanto, las
  // opciones a la vista ya no corresponden a lo que eligió el estudiante: se avisa.
  function marcarDesactualizado(desactualizado) {
    const pendiente = desactualizado && resultado !== null;
    ref('desactualizado').hidden = !pendiente;
    // Además del aviso, el botón Generar se marca para que se vea dónde hacer clic.
    botonGenerar.classList.toggle('opciones__generar--pendiente', pendiente);
  }

  // Mensaje informativo de la integración (por ejemplo, al cambiar de ciclo).
  // Con null se oculta.
  function mostrarAviso(texto) {
    ponerAviso('aviso-info', texto);
  }

  // La opción a la vista, o null. La usan copiar NRC, la edición y el guardado.
  function opcionActual() {
    return resultado?.opciones[indice] ?? null;
  }

  return { mostrar, reemplazarActual, limpiar, permitirGenerar, marcarDesactualizado, mostrarError, mostrarAviso, opcionActual };
}
