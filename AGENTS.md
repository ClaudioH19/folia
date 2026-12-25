# Crear, editar o convertir un documento

Lee [las reglas del diario](_motor/REGLAS-DEL-DIARIO.md) y [la skill](.agents/skills/diario-de-proyecto/SKILL.md). El [diario de ejemplo](_motor/plantilla/diario.mjs) y el [documento LaTeX de ejemplo](_motor/plantilla/documento.tex) muestran los elementos disponibles.

- Escribe sección por sección, como una receta lineal: qué se va a lograr, qué hace falta, los pasos y qué se tiene al terminar. Completa una sección antes de empezar la siguiente y enlázalas.
- Empieza por lo que le ocurre al lector y el resultado que busca. En un diario, enlaza cada situación de la guía a su receta.
- Usa una acción principal por paso. Incorpora una señal observable junto a la acción si ayuda a avanzar, elegir una ruta o detectar un fallo. Reserva «Listo cuando…» para revisiones donde marcar varios puntos aporte valor.
- Cierra con unas pocas viñetas solo si ayudan a retomar una decisión, una precaución o el paso siguiente.
- Usa una columna para recetas y hasta dos para consulta breve. Coloca diagramas e imágenes donde ayuden a actuar.
- Cada carpeta `diarios/<slug>/` tiene una sola fuente: `diario.mjs`, `documento.tex` o `documento.docx`. Edita esa fuente y ejecuta `node _motor/construir.mjs <slug>`. El motor añade los folios en blanco. Verifica los enlaces y el flujo en el HTML generado.
- Para pasar un documento a otro formato usa `node _motor/convertir.mjs <slug> <diario|latex|word>`. Para entregar una copia usa `node _motor/exportar.mjs <slug> <pdf|word|latex|todo>`. Para incorporar un archivo usa `node _motor/importar.mjs <archivo> <slug>`. No reescribas el contenido a mano. Revisa los avisos que imprimen.
- Para cambiar de paleta usa `node _motor/paleta.mjs <paleta>`. Los colores se definen en `paleta.json`. No los escribas dentro de un documento.

Si existe un grafo local de Graphify, úsalo para ubicar archivos y relaciones. Confirma las afirmaciones con las fuentes antes de incorporarlas al documento.
