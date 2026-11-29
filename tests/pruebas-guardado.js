// Pruebas de DI-08 (guardar el avance). Se corren con:
//   node tests/pruebas-guardado.js
// En Node no hay localStorage: se usa un almacén falso con la misma interfaz
// (getItem, setItem, removeItem), que por dentro es un Map, como un dict de Python.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generarOpciones } from '../js/app/generar.js';
import { construirProblema } from '../js/nucleo/index.js';
import {
  LLAVE_GUARDADO,
  guardarAvance,
  leerAvance,
  borrarAvance,
  validarAvance,
  opcionVigente,
} from '../js/app/guardado.js';

const leer = (ruta) => JSON.parse(readFileSync(new URL(`../ejemplos/${ruta}`, import.meta.url)));
const oferta = leer('oferta-ejemplo.json');
let pruebas = 0;

function prueba(nombre, fn) {
  fn();
  pruebas++;
  console.log(`  ok  ${nombre}`);
}

function almacenFalso() {
  const datos = new Map();
  return {
    getItem: (llave) => (datos.has(llave) ? datos.get(llave) : null),
    setItem: (llave, valor) => datos.set(llave, String(valor)),
    removeItem: (llave) => datos.delete(llave),
    datos,
  };
}

// Un avance como el que guarda la página después de generar el escenario 1.
function avanceEscenario1() {
  const preferencias = leer('escenario-1-preferencias.json');
  const { resultado } = generarOpciones(oferta.materias, preferencias);
  return {
    materias: oferta.materias,
    descargada: oferta.descargada,
    fuente: 'respaldo',
    preferencias,
    opcionActual: resultado.opciones[1],
  };
}

prueba('guardar y leer devuelve lo mismo, con la llave del contrato', () => {
  const almacen = almacenFalso();
  const avance = avanceEscenario1();
  assert.equal(guardarAvance(avance, almacen), true);
  assert.ok(almacen.datos.has(LLAVE_GUARDADO));
  assert.equal(JSON.parse(almacen.datos.get(LLAVE_GUARDADO)).version, 1);
  assert.deepEqual(leerAvance(almacen), avance);
});

prueba('sin nada guardado devuelve null', () => {
  assert.equal(leerAvance(almacenFalso()), null);
});

prueba('JSON dañado o versión distinta se ignoran', () => {
  const almacen = almacenFalso();
  almacen.setItem(LLAVE_GUARDADO, '{"version":1,"materias":[');
  assert.equal(leerAvance(almacen), null);
  almacen.setItem(LLAVE_GUARDADO, JSON.stringify({ ...avanceEscenario1(), version: 2 }));
  assert.equal(leerAvance(almacen), null);
});

prueba('materias y preferencias que no coinciden se ignoran', () => {
  const avance = { version: 1, ...avanceEscenario1() };
  avance.preferencias = structuredClone(avance.preferencias);
  avance.preferencias.materias.pop();
  assert.equal(validarAvance(avance), null);
});

prueba('una opción con un NRC que no está en la oferta se descarta, lo demás se conserva', () => {
  const avance = { version: 1, ...structuredClone(avanceEscenario1()) };
  avance.opcionActual.secciones[0].nrc = '999999';
  const leido = validarAvance(avance);
  assert.equal(leido.opcionActual, null);
  assert.equal(leido.materias.length, 4);
});

prueba('sin opción generada también se guarda y se lee', () => {
  const almacen = almacenFalso();
  const avance = { ...avanceEscenario1(), opcionActual: null };
  guardarAvance(avance, almacen);
  assert.equal(leerAvance(almacen).opcionActual, null);
});

prueba('un almacén lleno o bloqueado no rompe la página', () => {
  const lleno = { setItem: () => { throw new Error('QuotaExceededError'); }, getItem: () => { throw new Error('bloqueado'); } };
  assert.equal(guardarAvance(avanceEscenario1(), lleno), false);
  assert.equal(leerAvance(lleno), null);
  assert.equal(guardarAvance(avanceEscenario1(), null), false);
});

prueba('borrarAvance quita la llave', () => {
  const almacen = almacenFalso();
  guardarAvance(avanceEscenario1(), almacen);
  borrarAvance(almacen);
  assert.equal(leerAvance(almacen), null);
});

prueba('opcionVigente: sí con las mismas preferencias, no si se descarta o se agrega algo', () => {
  const { preferencias, opcionActual } = avanceEscenario1();
  assert.equal(opcionVigente(opcionActual, construirProblema(oferta.materias, preferencias)), true);

  // Descartar la sección elegida de la primera materia.
  const descartada = structuredClone(preferencias);
  const primera = descartada.materias.find((m) => m.clave === opcionActual.secciones[0].clave);
  primera.orden = primera.orden.filter((nrc) => nrc !== opcionActual.secciones[0].nrc);
  assert.equal(opcionVigente(opcionActual, construirProblema(oferta.materias, descartada)), false);

  // Quitar una materia: la opción tiene una sección de más.
  const menos = structuredClone(preferencias);
  menos.materias.pop();
  assert.equal(opcionVigente(opcionActual, construirProblema(oferta.materias, menos)), false);
});

console.log(`\n${pruebas} pruebas pasaron`);
