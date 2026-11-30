## Nombre del proyecto:
Generador de horarios CUCEI

- Sitio publicado: [udg-horario.netlify.app](https://udg-horario.netlify.app/)
- Reporte del proyecto: [udg-horario.netlify.app/reporte.html](https://udg-horario.netlify.app/reporte.html)
- Repositorio: [github.com/Equipo-aaaa/planificador-horarios](https://github.com/Equipo-aaaa/planificador-horarios)
- Backlog: [github.com/orgs/Equipo-aaaa/projects/4/views/1](https://github.com/orgs/Equipo-aaaa/projects/4/views/1)


## Integrantes:
- Diego Antonio Espinosa Salinas
- Daniel Alejandro Rodríguez González
- Brayan Jaziel Navarro Ayala
- José Andrés Flores Parra

## Descripción:
Cada ciclo, los estudiantes de CUCEI tienen que armar su horario eligiendo un NRC de cada materia. Cada materia tiene varias secciones con distinto profesor, días y horas, y la sección que se elige en una materia limita lo que se puede elegir en las demás. SIIAU solo muestra la oferta: no combina secciones ni avisa de los empalmes.

El Generador de horarios es un sistema web que hace esa parte por el estudiante. Toma la oferta de SIIAU, el orden en que prefiere las secciones de cada materia y su turno, y propone las 3 mejores opciones de horario sin empalmes. Después puede ajustar el horario a mano, copiar la lista de NRC para el registro y guardar el horario como imagen.

El sitio tiene tres páginas:

**Horario:** el generador.

**Análisis:** compara las tres estrategias con problemas aleatorios armados con la oferta real y grafica tiempo, nodos visitados y horarios completos.

**Reporte:** el reporte del proyecto, con la metodología, los resultados y las conclusiones.

El algoritmo corre en el navegador. Lo único que corre en un servidor son dos funciones de Netlify que consultan SIIAU, porque SIIAU no tiene API ni deja que otra página lo consulte directamente. Si SIIAU falla, el sistema usa una copia de la oferta guardada en el repositorio.

![Página principal](docs/capturas/principal.png)

## Objetivo:
Implementar un sistema web que genere automáticamente opciones de horario sin empalmes para los estudiantes de CUCEI, tomando como base la oferta académica de SIIAU, las prioridades de sección y el turno preferido de cada usuario, permitiendo además ajustarlas manualmente para reducir el tiempo y los errores al planear su registro.

## Cómo se califica un horario:
Para decidir cuál de dos horarios es mejor, se comparan en este orden:

1. Menos materias en conflicto (que chocan con otra).
2. Menor costo: cada lugar que una sección está por debajo de la favorita suma 100 puntos, y cada minuto de clase fuera del turno suma 1.
3. Menos minutos de huecos entre clases del mismo día.
4. NRC menores, solo para desempatar y que el resultado sea siempre el mismo.

Las reglas completas están en `docs/reglas-horario.md`.

## Estrategias implementadas:
En las complejidades, m es el número de materias y k el promedio de secciones por materia.

1. Búsqueda exhaustiva          O(k^m · m²)
Elige una sección por materia de forma recursiva, califica cada horario completo y se queda con los 3 mejores. Siempre da la respuesta correcta, pero revisa todas las combinaciones. Es el algoritmo base y la usamos como referencia para validar las otras.

2. Backtracking con poda        O(k^m · m²) en el peor caso
Es la que usa el generador. Arma el horario materia por materia y, antes de bajar al siguiente nivel, calcula una cota optimista: el costo de lo que ya eligió más la sección más barata de cada materia que falta. Si ni en ese mejor caso la rama puede entrar al top 3, la abandona sin revisarla. La cota nunca promete menos de lo que la rama puede lograr, así que no descarta buenos horarios: en todas las pruebas da exactamente el mismo top 3 que la exhaustiva. Además recorre primero las materias con más secciones y calcula la cota de forma incremental.

3. Estrategia voraz             O(m² · k)
Recorre las materias una sola vez y toma, para cada una, la primera sección de la lista que no choque con las que ya eligió. Nunca regresa a corregir, así que es muy rápida, pero no siempre da el mejor horario. La implementamos para medir cuánto se pierde por no regresar.

Con 6 materias de 5 secciones ya hay 15,625 combinaciones; con la oferta real, 8 materias dan en promedio casi 300 millones. Por eso la poda es lo que hace que el generador responda en milisegundos.

## Resultados de las mediciones:
Problemas aleatorios armados con la oferta real del calendario 2026B (56 materias y 676 secciones), 100 por tamaño, con turno matutino. Promedio por problema. Los nodos no dependen de la computadora; los tiempos sí (Node.js 22, Intel Xeon a 2.1 GHz).

| Materias | Horarios posibles | Exhaustiva: nodos | Exhaustiva: ms | Backtracking: nodos | Backtracking: ms | Voraz: nodos | Voraz: ms | Voraz da el mejor horario |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2 | 190 | 202 | 0.59 | 36 | 0.020 | 2 | 0.002 | 60 de 100 |
| 3 | 2,659 | 2,861 | 3.05 | 73 | 0.023 | 3 | 0.002 | 47 de 100 |
| 4 | 29,819 | 32,680 | 47.90 | 126 | 0.030 | 4 | 0.001 | 32 de 100 |
| 5 | 366,767 | 399,447 | 333 (91 de 100) | 216 | 0.036 | 6 | 0.002 | 29 de 100 |
| 6 | 4,009,514 | 4,408,961 | 830 (53 de 100) | 408 | 0.076 | 7 | 0.003 | 21 de 100 |
| 7 | 32,949,438 | 37,358,399 | 1,198 (22 de 100) | 858 | 0.15 | 9 | 0.004 | 16 de 100 |
| 8 | 292,756,617 | 330,115,016 | 2,810 (7 de 100) | 1,723 | 0.32 | 11 | 0.007 | 9 de 100 |

La exhaustiva solo se ejecuta en problemas de hasta 1,000,000 de horarios posibles, porque con más congela el navegador. Entre paréntesis, en cuántos de los 100 problemas se ejecutó; su promedio es de esos problemas, que son los más chicos, así que el tiempo real es mayor.

Lo más importante:
- Con 8 materias el backtracking visita 1,723 nodos en lugar de 330 millones, y en los problemas donde pudimos medir las dos búsquedas fue 18,418 veces más rápido. El peor de los 100 problemas tardó 5.6 ms.
- La voraz es la más rápida, pero da el mejor horario cada vez menos: de 60% con 2 materias a 9% con 8. En hasta 6 de 100 problemas con 8 materias deja choques que el backtracking sí evita.
- Las dos mejoras de poda bajaron el tiempo del backtracking con 8 materias de 3.19 ms a 0.29 ms. Recorrer primero las materias con menos secciones, que era la idea inicial, resultó 68% peor en nodos; empezar por las de más secciones los redujo 28%.

La tabla completa está en `docs/mediciones.md` y la comparación del Checkpoint 2 en `docs/resultados-preliminares.md`. El análisis y las conclusiones están en la [página del reporte](https://udg-horario.netlify.app/reporte.html).

![Página de análisis](docs/capturas/analisis.png)

## Tecnologías usadas:
- HTML, CSS y JavaScript (módulos ES, sin frameworks).
- Bootstrap 5 y Bootstrap Icons para la interfaz.
- SortableJS para ordenar las fichas arrastrando, también en celular.
- Chart.js para las gráficas y html2canvas para guardar el horario como imagen.
- Netlify para publicar el sitio y Netlify Functions para consultar SIIAU.
- Node.js para las pruebas automáticas y las mediciones.
- Git y GitHub para control de versiones, y GitHub Projects para organizar las tareas.

## Cómo ejecutar el proyecto:
- Sitio publicado:
1. Entrar a [https://udg-horario.netlify.app/](https://udg-horario.netlify.app/)

- Localmente:
El proyecto usa módulos de JavaScript (`import` / `export`), así que no funciona abriendo el HTML con doble clic (`file://`). Hay que usar un servidor local:
1. Abrir la carpeta del proyecto en VS Code.
2. Instalar la extensión Live Server.
3. Clic derecho en `index.html` y elegir Open with Live Server.

Con Live Server las funciones de Netlify no existen, así que la búsqueda usa la copia de la oferta de `datos/`. Para probar también la consulta a SIIAU se usa `netlify dev` (Netlify CLI), que sirve la página y las funciones en `localhost:8888`.

- Pruebas:
Las pruebas corren en Node, desde la carpeta del proyecto:
```
node tests/pruebas-nucleo.js       # empalmes, puntaje, cota y armado del problema
node tests/pruebas-exhaustiva.js   # búsqueda exhaustiva
node tests/pruebas-backtracking.js # backtracking con poda
node tests/pruebas-busqueda.js     # backtracking contra exhaustiva en 420 problemas
node tests/pruebas-mejoras.js      # mejoras de poda
node tests/pruebas-voraz.js        # estrategia voraz
node tests/pruebas-aleatorio.js    # generador de problemas aleatorios
node tests/pruebas-opciones.js     # generar opciones y avisos
node tests/pruebas-guardado.js     # guardado del avance
```
Para repetir las mediciones: `node tests/medir-estrategias.js` (tarda varios minutos).

## Uso del generador:
1. Elige el ciclo y busca tus materias por clave (por ejemplo `IL355`) o por nombre. Agrega las que vas a cursar.
2. Elige tu turno: mañana (7:00 a 15:00), tarde (15:00 a 21:00), libre u otro rango con el control deslizante.
3. En Prioridades hay una pestaña por materia. Arrastra las fichas para ordenarlas: la de arriba es tu favorita. Puedes fijar una sección si la quieres sí o sí, o descartarla si no te interesa o ya no tiene cupo. Las secciones fuera de tu turno se ven más tenues.
4. Presiona Generar. Aparecen hasta 3 opciones en pestañas, con su puntaje y la lista de materias, NRC y profesores. Si no hay forma de evitar los choques, se muestran las opciones con menos choques y los empalmes en rojo.
5. Para cambiar una sección a mano, arrastra su ficha de Prioridades a la cuadrícula; el horario se vuelve a calificar.
6. Con Copiar NRC copias la lista para pegarla en el registro de SIIAU, y con Guardar imagen descargas el horario.

Tu avance se guarda en el navegador, así que al recargar la página no se pierde. Los cupos se muestran con la hora en que se descargó la oferta, pero el algoritmo no los toma en cuenta: revísalos en SIIAU antes de registrarte.

## Organización del proyecto:
```
index.html              página principal (generador)
analisis.html           página de análisis
reporte.html            reporte del proyecto
css/                    estilos comunes y un CSS por módulo
js/nucleo/              empalmes, puntaje, cota optimista y armado del problema
js/algoritmo/           búsqueda exhaustiva, backtracking, voraz y problemas aleatorios
js/vista/               ficha, listas de prioridad, cuadrícula y gráfica
js/entrada/             consulta de la oferta, panel de entrada, copiar NRC y exportar imagen
js/app/                 integración de la página principal, guardado y tema
js/analisis/            medición de la página de análisis
js/reporte/             gráficas del reporte
netlify/functions/      consulta de ciclos y de la oferta a SIIAU
datos/                  copia de la oferta y el programa que la genera
demos/                  una página de prueba por módulo
tests/                  pruebas automáticas y mediciones
docs/                   contratos, guía del equipo, backlog y mediciones
ejemplos/               datos de ejemplo con su resultado esperado
```

Los contratos de `docs/` fijan qué datos se pasan entre las partes del sistema. Gracias a ellos cada integrante pudo trabajar por separado y la integración fue casi solo conectar piezas. La guía para empezar es `docs/guia-del-equipo.md`.

## Organización del equipo:
Responsabilidades por integrante:

- **Diego Antonio Espinosa Salinas:** Contratos de datos, núcleo (empalmes, puntaje y cota optimista), página principal, integración, guardado, reporte y README; revisión y aprobación de PR
- **Daniel Alejandro Rodríguez González:** Repositorio y tablero, Netlify, consulta a SIIAU, respaldo de la oferta, panel de entrada, turno, copiar NRC y exportar imagen
- **Brayan Jaziel Navarro Ayala:** Búsqueda exhaustiva, backtracking con poda y sus mejoras, problemas aleatorios, estrategia voraz, pruebas y mediciones
- **José Andrés Flores Parra:** Ficha de sección, cuadrícula, listas de prioridad, edición manual, gráficas, página de análisis y diseño de la prueba con estudiantes

Metodología de trabajo:
GitHub: cada tarea tuvo su issue, su rama con el ID de la tarea (por ejemplo `BR-02-backtracking`) y un Pull Request que Diego o Daniel revisaban y probaban antes de integrarlo a main. Nadie modificaba las carpetas de otro.

GitHub Projects: las 40 tareas del backlog (`docs/backlog.md`) se cargaron en un tablero con su responsable, su fecha y su criterio de terminado.

Sprints: el trabajo se dividió en tres sprints, alineados con las revisiones del curso: Sprint 1 del 12 al 18 de noviembre (Checkpoint 1), Sprint 2 del 19 al 22 de noviembre (Checkpoint 2) y Sprint 3 del 23 al 30 de noviembre (entrega final).

## Uso de IA:
Usamos Claude (Anthropic). Cada integrante cargó el mismo `CLAUDE.md` con el contexto del proyecto, para que el asistente de todos partiera de la misma información y respetara los contratos.

Lo que generó la IA:

- Contratos y guía del equipo (`docs/`): la redacción de los contratos de datos, de las reglas del horario, de la guía del equipo y del backlog, a partir de las decisiones que tomamos como equipo. — Claude
- Datos de ejemplo (`ejemplos/`): los tres escenarios con su resultado esperado, verificados con una implementación de referencia. — Claude
- Guardado del avance (`js/app/guardado.js`) e integración de la edición manual, copiar NRC y exportar imagen en la página principal. — Claude
- Mejoras de interfaz del Sprint 3: pestañas por materia, fichas compactas, tema oscuro, scroll al arrastrar, lista de profesores, fichas fuera de turno y botones para agregar materias. — Claude
- Diseño de la página de análisis con el estilo de VisuAlgoritmos y la medición que repite cada búsqueda hasta juntar 5 ms. — Claude
- Página del reporte (`reporte.html`) y la primera versión de este README, a partir de nuestros reportes de los checkpoints y de las mediciones. — Claude

Realizado por nuestra cuenta con IA solo como apoyo:

- Definición del problema y de las reglas de puntaje: elegimos el problema y cómo calificar un horario (costo de 100 por lugar, minutos fuera de turno, huecos); la IA nos ayudó a escribirlo de forma precisa. — Claude
- Algoritmos: la búsqueda exhaustiva, el backtracking con poda, sus mejoras y la estrategia voraz; la IA nos explicó las técnicas y nos ayudó a revisar el código. — Claude
- Consulta a SIIAU y respaldo de la oferta: la IA nos ayudó a leer la página de SIIAU y convertirla al formato del contrato. — Claude
- Módulos visuales (ficha, cuadrícula, listas y gráficas): la IA nos apoyó con CSS, SortableJS y Chart.js. — Claude
- Corrección de errores: nos ayudó a encontrar y corregir los errores que aparecieron al integrar las partes y al probar con la oferta real. — Claude

Realizado por nosotros:

- Elección del problema y del alcance del proyecto.
- Organización del equipo: el repositorio, el tablero de GitHub Projects, el reparto de tareas y la revisión de cada Pull Request.
- Decisiones de diseño y funcionamiento: cómo se ve el sistema, cómo se ordenan las secciones, qué pasa cuando no hay horario sin choques, qué mejoras de interfaz hacer después de usarlo nosotros mismos.
- Pruebas con la oferta real: detectar problemas que no aparecían con los datos de ejemplo, como el calendario 27A, cuyos NRC ya estaban publicados en SIIAU pero sin horarios.
- Mediciones e interpretación de los resultados, incluida la decisión de cambiar el orden de las materias después de medir.
- Reportes de los checkpoints y presentación.
- Revisión: probar y entender todo lo que generó la IA antes de integrarlo.
