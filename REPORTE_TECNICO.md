# Reporte técnico: BrewTheStats

## 0. Proyecto padre: SpillTheStats
BrewTheStats fue concebido como solución para mejorar el algoritmo de recomendación del siguiente proyecto: https://github.com/mcalar/SpillTheStats

## 1. Problema y aplicación de compiladores

BrewTheStats aborda la organización y consulta de datos de campeones de
*League of Legends*. Sin un formato común, los datos como rol, tipo de daño,
movilidad, estilo de juego, counters y builds pueden quedar repartidos entre
notas y estructuras incompatibles. El proyecto permite describir esos datos
en archivos de texto `.brew` y encontrar campeones mediante consultas
reutilizables.

La aplicación de compiladores consiste en definir e implementar un pequeño
lenguaje específico de dominio (DSL). El programa transforma el texto en
tokens, comprueba su sintaxis, construye una representación estructurada,
valida sus reglas semánticas y ejecuta las consultas sobre los campeones
validados. Así, el proyecto aplica las etapas fundamentales de un compilador a
un dominio conocido por jugadores de *League of Legends*.

Este repositorio contiene únicamente el DSL y un workbench para probarlo.

## 2. Arquitectura y decisiones de diseño

El núcleo está escrito en TypeScript con objetivo ES2022, modo estricto y 
módulos NodeNext. La implementación separa las responsabilidades para que el
análisis del lenguaje, las reglas de datos, la ejecución y las interfaces
puedan verificarse de forma independiente.

1. **Análisis léxico — `src/lexer.ts`.** Chevrotain identifica palabras clave,
   identificadores, cadenas entre comillas, operadores y delimitadores. Los
   espacios en blanco se ignoran y los errores léxicos conservan la ubicación
   en el archivo.
2. **Análisis sintáctico — `src/parser.ts`.** Una gramática de Chevrotain
   comprueba la estructura de declaraciones `champion` y `query`, propiedades,
   listas, bloques `counters` y `builds`, y condiciones. La recuperación
   automática del parser está desactivada para comunicar errores de forma
   explícita.
3. **Transformación — `src/visitor.ts` y `src/ast.ts`.** Un visitor recorre el
   árbol concreto producido por el parser y construye un AST tipado. El AST
   distingue campeones, consultas, condiciones, operadores de comparación y
   conectores lógicos.
4. **Validación semántica — `src/validator.ts`.** Se comprueban los campos
   requeridos y sus tipos, las listas de counters, los campos desconocidos,
   los nombres duplicados, los campos consultables y la compatibilidad entre
   operadores y campos escalares o de lista. Los nombres de builds consultados
   deben estar declarados por al menos un campeón.
5. **Ejecución — `src/executor.ts`.** Las condiciones se aplican a campeones
   validados. `==` y `!=` comparan valores escalares; `CONTAINS` y
   `NOT CONTAINS` buscan subcadenas en escalares y elementos exactos en
   listas. `AND` tiene precedencia sobre `OR`.
6. **Interfaces y salida.** `src/cli.ts` ofrece comandos para analizar,
   inspeccionar y ejecutar consultas, exportar resultados y generar artefactos.
   `src/exporter.ts` y `src/serialization.ts` producen JSON y declaraciones
   TypeScript. La declaración describe la estructura `Champion` del proyecto.
   La interfaz en `web/` reutiliza el mismo lexer, parser, validador y
   ejecutor; Vite la compila como una aplicación estática.

El modelo requiere para cada campeón `role`, `damage_type`, `mobility`,
`difficulty`, `playstyle` y los dos campos de `counters`; `builds` es opcional.
Los valores descriptivos son cadenas elegidas por quien escribe los datos, no
una lista oficial fija. La validación comprueba tipos y estructura, no si cada
etiqueta corresponde a una clasificación oficial del juego.

## 3. Extensiones implementadas

- **DSL de campeones y consultas:** permite crear definiciones de campeones y
  consultas con operadores escalares, operadores de pertenencia y condiciones
  unidas por `AND` y `OR`.
- **CLI:** incluye `parse`, `run`, `run-all`, `export`, `ast` y `generate`.
  Puede utilizar `meta.brew` o un archivo indicado por el usuario.
- **Generación de artefactos:** exporta resultados y campeones validados a
  JSON, y genera `champions.d.ts` con la declaración de la estructura
  `Champion`.
- **Workbench web:** permite cargar el ejemplo o un archivo local, validar
  cambios, consultar tokens y AST, ejecutar una o todas las consultas y
  descargar resultados y tipos.
- **Publicación estática:** GitHub Actions comprueba tipos y pruebas, compila
  el workbench y lo publica en GitHub Pages al actualizar `main`. La página
  pública es <https://mcalar.github.io/BrewTheStats/>. No requiere instalar el
  proyecto, no tiene backend y no guarda los cambios del editor en el archivo
  original.
- **Guía para principiantes:** documenta la sintaxis, valores de ejemplo,
  operadores, controles del workbench y errores comunes.

## 4. Pruebas y resultados

Las verificaciones se ejecutaron localmente durante la elaboración de este
reporte:

| Comando | Resultado |
| --- | --- |
| `npm test` | Correcto: 1 archivo de pruebas y 5 pruebas aprobadas. |
| `npm run typecheck` | Correcto: TypeScript del núcleo sin errores. |
| `npm run typecheck:web` | Correcto: TypeScript de la interfaz sin errores. |
| `npm run build` | Correcto: compilación del paquete y CLI. |
| `npm run web:build` | Correcto: compilación de las páginas y recursos estáticos. |

Las pruebas de `test/dsl.test.ts` cubren el análisis y validación de 25
campeones, la ejecución de consultas escalares, de listas y anidadas, la
precedencia de `AND` sobre `OR`, errores de campos, operadores y tipos, y la
generación y lectura de resultados JSON y declaraciones TypeScript.

## 5. Limitaciones y trabajo futuro

- La gramática actual no admite paréntesis para agrupar condiciones, ni una
  sintaxis de comentarios. La precedencia fija es `AND` antes de `OR`.
- Los valores se comparan distinguiendo mayúsculas y minúsculas. Mantener una
  convención de escritura es responsabilidad de quien edita los datos.
- Podría ampliarse la gramática con agrupación lógica, comentarios o
  mecanismos de importación de datos, cuidando que las nuevas reglas sean
  compatibles con los ejemplos y el validador existentes.

## 6. Contribuciones verificables en el historial

Las contribuciones del único integrante del grupo:

| Commit | Contribución registrada |
| --- | --- |
| `f3fa9b3` | Implementación inicial del DSL, análisis, validación, consultas y CLI. |
| `37e3c59` | Workbench web y configuración inicial de publicación en Pages. |
| `9f1d146` | Ajuste del workflow de publicación para desplegar desde `main`. |
| `ef374a8` | Simplificación del aviso del workbench para indicar su uso de pruebas. |
| `20d3b65` | Guía para principiantes y documentación inicial del workbench. |
| `294e69c` | Ampliación de la guía con vocabulario, ejemplos y reglas detalladas. |


## 7. Referencias y herramientas

- **Chevrotain — documentación oficial:** <https://chevrotain.io/docs/>.
- **TypeScript — documentación oficial:** <https://www.typescriptlang.org/docs/>.
- **Vite — guía oficial:** <https://vite.dev/guide/>.
- **Vitest — guía oficial:** <https://vitest.dev/guide/>.
- **GitHub Pages — workflows personalizados:** <https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages>.
- **GitHub Actions del repositorio:** `.github/workflows/pages.yml`.
- **Herramienta de IA:** GitHub Copilot se utilizó como apoyo para explorar,
  implementar, revisar y documentar el proyecto. El reporte se contrastó con
  el código, la configuración, el historial Git y los resultados de prueba y
  compilación indicados arriba. No se utilizaron artículos o tutoriales
  externos adicionales a la documentación oficial listada.
