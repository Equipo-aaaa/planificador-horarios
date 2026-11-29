# Guía y caso de prueba con estudiantes (AN-08)

Protocolo para evaluar el **Planificador de horarios CUCEI** con estudiantes de CUCEI durante la tarea **TO-02** (mínimo 2 participantes por integrante; al menos 8 en total). El objetivo es comparar el tiempo, los errores (empalmes o incumplimiento de preferencias) y la satisfacción al armar un horario **a mano** frente a armarlo **con la aplicación**.

---

## 1. Caso práctico que debe resolver cada estudiante

**Contexto:** Eres estudiante de Ingeniería en Computación (ICOM) en CUCEI y vas a registrar **5 materias** para el ciclo **Calendario 26 B (`202620`)**:

1. `IL355` — Análisis de Algoritmos
2. `IL356` — Bases de Datos
3. `IL357` — Teoría de la Computación
4. `IL358` — Programación de Bajo Nivel
5. `IL364` — Redes de Computadoras

### Requisitos obligatorios del horario
1. **Incluir las 5 materias** (una sección/NRC por materia).
2. **Cero empalmes:** ninguna clase puede cruzarse con otra.
3. **Turno matutino (`7:00 a 15:00`):** todas las clases deben terminar a más tardar a las 15:00.
4. **Sin clases en sábado:** descartar o evitar secciones que tengan sesión en sábado.
5. **Sección fijada:** debes llevar **Bases de Datos** con el profesor **Alfredo González García** (`NRC 204859`, sección `D06`, Lun Mié Vie 07:00–08:55).
6. **Imprevisto durante el registro (sección descartada):** supón que **Análisis de Algoritmos** `NRC 204837` (sección `D02`, Mar Jue 09:00–10:55) se quedó sin cupo justo al registrarte, así que **no puedes usarla**.
7. **Preferencia de orden:** si hay más de una opción válida, prioriza el horario con **menos huecos entre clases** (el cupo mostrado es de referencia del respaldo del ciclo `202620` y no penaliza el resultado).

### Entregable del participante en cada método
Al terminar cada intento, el estudiante debe entregar la **lista final de los 5 NRC** elegidos (escrita en hoja/notas en el método manual, o copiada con el botón **Copiar NRC** en la app).

---

## 2. Protocolo de cronometraje y control de sesgo

### Alternancia de orden (A / B)
Para evitar que el segundo intento sea más rápido solo por conocer ya las materias, cada integrante alterna el orden entre sus 2 participantes:
* **Orden A (participantes impares: E1, E3, E5, E7):** primero **a mano**, luego **con la app**.
* **Orden B (participantes pares: E2, E4, E6, E8):** primero **con la app**, luego **a mano**.

### Reglas del método A MANO
* **Material permitido:** El estudiante recibe las tablas de oferta de las 5 materias (sección 4 de esta guía, impresas o en pantalla) o consulta SIIAU, además de hoja/lápiz, bloc de notas o una hoja de cálculo vacía para acomodar su horario.
* **Cuándo iniciar el cronómetro:** En el momento en que el estudiante termina de leer las instrucciones del caso y comienza a revisar secciones para armar su horario.
* **Cuándo detener el cronómetro:** Cuando entrega escritos los **5 NRC finales** y confirma que ya terminó.
* **Límite de tiempo sugerido:** 15 minutos. Si se agota el tiempo, se detiene el reloj, se registra `15:00 (incompleto)` y se anotan los errores/faltantes.

### Reglas del método CON LA APP
* **Preparación previa (antes de iniciar el reloj):** Abrir la URL publicada del planificador en un navegador limpio (sin materias previas guardadas), seleccionar el ciclo **Calendario 26 B (`202620`)** y dar una explicación de máximo 30 segundos sobre qué hace la herramienta (sin decirle qué botones pulsar paso a paso).
* **Cuándo iniciar el cronómetro:** Cuando el estudiante empieza a buscar la primera materia en el panel de entrada.
* **Cuándo detener el cronómetro:** Cuando obtiene un horario válido sin empalmes que cumple las reglas y presiona **Copiar NRC** (o confirma su opción final).

### Reglas para el aplicador
* No resolver el horario ni sugerir NRC al participante durante el cronometraje.
* Si el estudiante se traba más de 60 segundos con un control de la interfaz, anotar el tropiezo en **Observaciones** y darle una pista mínima para continuar.
* Al terminar ambos métodos, verificar los 5 NRC entregados contra las 7 reglas del caso para contar cuántos **errores** hubo en cada método (empalmes, clases fuera de 7:00–15:00, clases en sábado, sección fijada omitida o sección descartada usada).

---

## 3. Solución de referencia (solo para el aplicador)

La **Opción 1** generada por la aplicación al fijar `204859`, descartar `204837` y elegir turno matutino cumple todas las reglas (`0` choques, `0 min` fuera de turno, sin sábado, `30 min` de huecos):

| Materia | NRC | Sección | Horario |
| --- | --- | --- | --- |
| `IL355` Análisis de Algoritmos | `204838` | D03 | Vie 09:00–12:55 |
| `IL356` Bases de Datos *(fijada)* | `204859` | D06 | Lun Mié Vie 07:00–08:55 |
| `IL357` Teoría de la Computación | `210926` | D02 | Lun Mié 11:00–12:55 |
| `IL358` Programación de Bajo Nivel | `209849` | D01 | Mar Jue 11:00–12:55 |
| `IL364` Redes de Computadoras | `204865` | D03 | Lun Mié 09:00–10:55 |

*(También son válidas otras combinaciones sin empalmes ni sábado dentro de 7:00–15:00 que mantengan `204859` y excluyan `204837`, como las Opciones 2 y 3 del planificador).*

---

## 4. Oferta de referencia para el método a mano (ciclo `202620`)

Tomada de `datos/oferta-202620.json` para que la prueba sea reproducible incluso si SIIAU no responde.

### `IL355` · Análisis de Algoritmos
| NRC | Sec. | Profesor | Horario | Disp. |
| --- | --- | --- | --- | --- |
| `204835` | D01 | LOPEZ ARCE DELGADO, JORGE ERNESTO | Lun Mié 07:00–08:55 | 0 |
| `204837` | D02 | ESPINOZA VALDEZ, AURORA | Mar Jue 09:00–10:55 | 3 *(descartar)* |
| `204838` | D03 | GOMEZ ANAYA, DAVID ALEJANDRO | Vie 09:00–12:55 | 25 |
| `204840` | D04 | HERNANDEZ CASAS, ANGEL TONATIUH | Mar Jue 09:00–10:55 | 0 |
| `204842` | D05 | HERNANDEZ CASAS, ANGEL TONATIUH | Mar Jue 11:00–12:55 | 0 |
| `204843` | D06 | LOPEZ ARCE DELGADO, JORGE ERNESTO | Mar Jue 07:00–08:55 | 0 |
| `204844` | D07 | LANDA HORTA, DANIEL OMAR | Mar Jue 19:00–20:55 | 0 |
| `204845` | D08 | MARTINEZ SOLTERO, ERASMO GABRIEL | Mar Jue 07:00–08:55 | 0 |
| `227923` | D09 | SANCHEZ ESTRADA, JAIRO CAIN | Mar Jue 15:00–16:55 | 19 |
| `240680` | D11 | SANCHEZ ESTRADA, JAIRO CAIN | Mar Jue 13:00–14:55 | 8 |

### `IL356` · Bases de Datos
| NRC | Sec. | Profesor | Horario | Disp. |
| --- | --- | --- | --- | --- |
| `204855` | D02 | MARISCAL LUGO, LUIS FELIPE | Lun Mié Sáb 09:00–10:55 | 3 |
| `204856` | D03 | MARISCAL LUGO, LUIS FELIPE | Lun Mié Sáb 11:00–12:55 | 5 |
| `204857` | D04 | CAMACHO SANTILLAN, VERONICA | Lun 17:00–18:55, Jue 17:00–20:55 | 9 |
| `204858` | D05 | ARENAS YERENA, CARLOS DARIO | Mar Mié Jue 09:00–10:55 | 6 |
| `204859` | D06 | GONZALEZ GARCIA, ALFREDO | Lun Mié Vie 07:00–08:55 | 13 *(fijar)* |
| `204860` | D07 | SALDIVAR ZALDIVAR, AXEL DANIEL | Lun Mié Vie 09:00–10:55 | 0 |
| `204861` | D08 | ESTRADA GUZMAN, ELSA | Lun Mié Vie 13:00–14:55 | 0 |
| `223209` | D09 | QUINTANILLA MORENO, FRANCISCO JAVIER | Sáb 07:00–12:55 | -2 |
| `240685` | D13 | LOPEZ LUQUIN, JESUS ANTONIO | Mar Jue Vie 07:00–08:55 | 0 |
| `240686` | D14 | MARISCAL LUGO, LUIS FELIPE | Lun Mié Vie 19:00–20:55 | 4 |

### `IL357` · Teoría de la Computación
| NRC | Sec. | Profesor | Horario | Disp. |
| --- | --- | --- | --- | --- |
| `210925` | D01 | ESPINOZA VALDEZ, AURORA | Mar Jue 11:00–12:55 | 3 |
| `210926` | D02 | TORRES RAMOS, SULEMA | Lun Mié 11:00–12:55 | 2 |
| `210927` | D03 | ESCOBAR CUEVAS, HECTOR JOAQUIN | Mar Jue 11:00–12:55 | 0 |
| `210928` | D04 | ESCOBAR CUEVAS, HECTOR JOAQUIN | Mar Jue 13:00–14:55 | 0 |
| `210929` | D05 | RODRIGUEZ ACOSTA, LUIS FERNANDO | Lun Mié 07:00–08:55 | 15 |
| `228150` | D06 | LOPEZ CISNEROS, JUAN JOSE | Lun Mié 13:00–14:55 | 3 |
| `228152` | D07 | DELGADO CASTAÑEDA, NOE | Jue 17:00–20:55 | 0 |

### `IL358` · Programación de Bajo Nivel
| NRC | Sec. | Profesor | Horario | Disp. |
| --- | --- | --- | --- | --- |
| `209849` | D01 | MEZA ESPINOSA, JOSE JUAN | Mar Jue 11:00–12:55 | -1 |
| `209850` | D02 | MEZA ESPINOSA, JOSE JUAN | Mar Jue 17:00–18:55 | 0 |
| `209851` | D03 | MEZA ESPINOSA, JOSE JUAN | Lun Mié 13:00–14:55 | 0 |
| `209852` | D04 | RAMIREZ HERNANDEZ, NORMA | Lun Mié 15:00–16:55 | 7 |
| `209853` | D05 | ISLAS TOSKI, MIGUEL ANGEL ALEJANDRO | Mar Jue 15:00–16:55 | 7 |
| `210898` | D06 | MARTINEZ LOPEZ, VALENTIN | Lun Mié 11:00–12:55 | 3 |
| `210931` | D07 | ISLAS TOSKI, MIGUEL ANGEL ALEJANDRO | Mar Jue 17:00–18:55 | 10 |
| `210933` | D08 | ISLAS TOSKI, MIGUEL ANGEL ALEJANDRO | Vie 15:00–18:55 | 0 |
| `227987` | D09 | MARTINEZ LOPEZ, VALENTIN | Mar Jue 09:00–10:55 | 0 |
| `240827` | D10 | ISLAS TOSKI, MIGUEL ANGEL ALEJANDRO | Sáb 07:00–10:55 | 2 |

### `IL364` · Redes de Computadoras
| NRC | Sec. | Profesor | Horario | Disp. |
| --- | --- | --- | --- | --- |
| `204863` | D01 | GUTIERREZ SALMERON, MARTHA DEL CARMEN | Mié Vie 07:00–08:55 | 0 |
| `204864` | D02 | LOPEZ LUQUIN, JESUS ANTONIO | Mar Jue 11:00–12:55 | 1 |
| `204865` | D03 | REYNOSO GOMEZ, BLANCA LORENA | Lun Mié 09:00–10:55 | 0 |
| `204866` | D04 | ESQUIVEL GARCIA, SAUL | Lun Mié 17:00–18:55 | 0 |
| `204867` | D05 | GUTIERREZ SALMERON, MARTHA DEL CARMEN | Mar Jue 09:00–10:55 | 0 |
| `204868` | D06 | SALDIVAR ZALDIVAR, AXEL DANIEL | Mar Jue 11:00–12:55 | 0 |
| `204869` | D07 | MORALES RAMIREZ, THELMA ISABEL | Vie 07:00–10:55 | 1 |
| `204871` | D08 | GARCIA GUTIERREZ, VICTOR | Mar Jue 17:00–18:55 | 0 |
| `216551` | D09 | GUTIERREZ SALMERON, MARTHA DEL CARMEN | Mié Vie 09:00–10:55 | 0 |
| `216552` | D10 | ARGAEZ REA, JUAN ALEJANDRO | Mié Vie 17:00–18:55 | 1 |
| `216554` | D11 | ARGAEZ REA, JUAN ALEJANDRO | Mié Vie 19:00–20:55 | 1 |
| `216556` | D13 | ESQUIVEL GARCIA, SAUL | Lun Mié 19:00–20:55 | 1 |
| `216558` | D14 | GARCIA GUTIERREZ, VICTOR | Lun Mié 17:00–18:55 | 1 |
| `216561` | D16 | GUTIERREZ SALMERON, MARTHA DEL CARMEN | Mar Jue 15:00–16:55 | 0 |
| `227999` | D17 | MUÑOZ PIZANO, KARLA LIZETTE | Sáb 08:00–11:55 | 1 |
| `228002` | D18 | ESCOBAR CUEVAS, HECTOR JOAQUIN | Mié Vie 09:00–10:55 | 0 |