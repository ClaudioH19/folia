---
name: diario-de-proyecto
description: Crea, actualiza, convierte o exporta la documentación de un proyecto. Escribe diarios con recetas por tarea y diagramas, o documentos en LaTeX y Word, y los pasa de un formato a otro o a PDF sin reescribirlos.
---

# Diario de proyecto

Elige la tarea antes de escribir:

- **Documentar un proyecto.** Sigue «Crear una edición». Usa un diario salvo que la persona pida LaTeX, Word o un documento formal.
- **Pasar un documento a otro formato o entregarlo.** Sigue «Convertir y exportar». No reescribas el contenido.

## Contenido

Parte del manual, el repositorio o las notas que la persona quiera documentar. Empieza por la situación observable del lector y lo que quiere lograr. Enlaza cada entrada de la guía a una receta secuencial con los requisitos y una acción principal por paso. Incluye una señal observable en el propio paso si ayuda a avanzar, elegir una rama o detectar un fallo. Omite «Listo cuando…» por defecto y úsalo solo si la persona lo pide o marcar varios puntos aporta valor. Conserva la información que sirva para decidir, actuar, evitar un error o verificar. Lleva las explicaciones de consulta a capítulos breves enlazados desde el paso pertinente. Distingue lo documentado, lo probado localmente y lo verificado en el entorno real.

## Composición

Cada página admite `cols: 1` o `cols: 2`. El contenido entra en `bloques` mediante las primitivas `d.*`. Usa una columna para recetas, comandos, verificaciones y figuras. Reserva dos columnas para material de consulta breve. El motor agrega una página en blanco al final de cada capítulo. Tanto la portadilla como el índice, la guía, la ficha y los capítulos usan folios numerados. En escritorio se ven dos folios enfrentados. Sus columnas se configuran por separado.

En modo Leer, la rueda y el trackpad desplazan la hoja. Las páginas cambian con los botones, las flechas o un deslizamiento lateral en pantallas táctiles. La barra permite destacar texto en cuatro colores y pegar pósits. El navegador guarda esas marcas, que son personales y no se exportan.

Configura las herramientas por hoja o procedimiento con `d.destacado()` y `d.posit()`. Las definiciones anteriores pueden seguir usando `d.subrayado()` y `d.notaPersonal()`. Usa `d.nota(texto)` para las notas del autor. Los diagramas se ajustan al folio al abrirlo. **Ampliar diagrama** permite recorrer los detalles dentro de la página y **Ajustar a la página** recupera la vista completa.

El catálogo `index.html` lista todos los documentos de la colección con sus descargas en PDF, Word y LaTeX. El aspecto es sobrio y no lleva animaciones ni sonido. No añadas adornos.

## Crear una edición

Necesitas Node.js 18 o posterior para generar el HTML. Para leerlo basta un navegador. Las rutas siguientes son relativas a la carpeta de la skill, salvo el comando de construcción que se ejecuta desde la colección.

### Cuando el proyecto fuente está en otra carpeta

Trata la carpeta que el agente tiene abierta como fuente de documentación. Usa la ruta de colección indicada en la petición como destino. Lee el código, manual o notas de la fuente y escribe el documento solo en `diarios/<slug>/` de la colección. Si la colección es externa al espacio de escritura, pide acceso a esa carpeta. Si no se indicó colección y hay varias opciones, solicita la ruta antes de escribir.

Desde cualquier carpeta, ejecuta `node "<ruta-a-la-skill>/scripts/nuevo.mjs" "<ruta-a-la-colección>" <slug>`. Añade `--como=latex` o `--como=word` para partir de la plantilla de documento. Para una edición existente, conserva su slug e identificadores y edita directamente su fuente. Construye con `node "<ruta-a-la-colección>/_motor/construir.mjs" <slug>`. La URL del resultado es `/manuales/diarios/<slug>/manual.html` en el servidor de la colección.

### Redactar y verificar

1. Ejecuta `node scripts/nuevo.mjs "<carpeta-de-la-coleccion>" <slug>`. Crea el motor local y un ejemplo editable en `diarios/<slug>/diario.mjs`. En una colección existente, usa el motor que ya tiene. Si el diario ya existe, edita su definición directamente.
2. Consulta el [contrato de las primitivas](assets/base/_motor/REGLAS-DEL-DIARIO.md) y el [diario de ejemplo](assets/base/_motor/plantilla/diario.mjs). Para LaTeX y Word usa el [documento de ejemplo](assets/base/_motor/plantilla/documento.tex). Usa las primitivas necesarias para el contenido del proyecto.
3. Sustituye el ejemplo por el manual real. En la guía usa `situaciones` para los casos más frecuentes, con un verbo y un resultado reconocible. Titula cada hoja con la pregunta que responde o la acción que permite realizar. Coloca comandos, ejemplos, figuras y precauciones junto al paso que los necesita. En una receta compleja puedes usar `resumenFinal` para recuperar decisiones, precauciones o la ruta siguiente en dos a cuatro viñetas.
4. Usa `d.pasos` para procedimientos y `d.capitulo` para explicación o consulta. Enlaza las ramas por su identificador estable. Usa `d.sim` para una tabla de etapas con lo que ocurre si cada una falla. En actualizaciones, conserva los enlaces y las marcas ya utilizadas cuando el contenido siga siendo el mismo.
5. Desde la colección ejecuta `node _motor/construir.mjs <slug>`. Al preparar una colección para uso local, levanta o reutiliza el servidor de abajo y entrega su URL. Abre el documento desde el catálogo y prueba una ruta desde la guía de consulta, un paso desde el índice del procedimiento y la vuelta al índice. Revisa móvil si cambiaste el lector. Comprueba las descargas y resuelve los avisos del contenido real.

Entrega la ubicación del HTML y las comprobaciones pendientes. Para distribuir un diario offline, incluye su carpeta generada con sus recursos, la carpeta compartida `assets/` y el `index.html` de la colección con los diarios que enlaza. Para distribuir esta skill, comparte el ZIP original.

## Convertir y exportar

Ejecuta estas órdenes desde la colección. Necesitan Pandoc 3. El PDF necesita además TeX Live o MiKTeX, y los diagramas, Edge, Chrome o Chromium.

| Petición | Orden |
| --- | --- |
| Entregar una copia | `node _motor/exportar.mjs <slug> <pdf\|word\|latex\|todo>` |
| Seguir escribiendo en otro formato | `node _motor/convertir.mjs <slug> <diario\|latex\|word>` |
| Incorporar un `.docx`, `.tex` o `.md` | `node _motor/importar.mjs <archivo> <slug> [--como=latex\|word]` |
| Actualizar un documento con un archivo corregido | `node _motor/importar.mjs <archivo> <slug> --reemplazar` |

1. Ejecuta la orden y lee los avisos. Cada uno nombra algo que no tiene equivalente en el destino.
2. Resuelve en la fuente nueva lo que importe para el lector. Los diagramas y los recuadros ya vienen convertidos.
3. Abre el resultado y revisa la portada, una tabla y una figura.
4. Informa a la persona qué archivo editar desde ahora, dónde quedó la versión anterior y qué avisos siguen pendientes.

Edita solo la fuente de cada carpeta: `diario.mjs`, `documento.tex` o `documento.docx`. Los archivos de `exportado/` se vuelven a generar.

## Uso después de descargar

Desde la carpeta de la skill, ejecuta `node scripts/instalar.mjs` para instalarla en tus carpetas personales de Codex y Claude Code. Añade `--agente=codex` o `--agente=claude` para elegir uno. Abre una sesión en el proyecto fuente e invoca `$diario-de-proyecto` en Codex o `/diario-de-proyecto` en Claude Code. También puedes ejecutar los comandos anteriores directamente desde una copia descomprimida.

## Abrir en localhost

Después de construir una colección, ejecuta `node _motor/servir.mjs` desde su raíz y abre <http://127.0.0.1:4317/manuales/>. El proceso usa Node.js y escucha en la interfaz local. Si el puerto está ocupado por otra colección, pásale un puerto distinto como primer argumento y entrega la URL correspondiente. Reutiliza el proceso si esa misma colección ya está disponible.

En Windows, si quieres dejarlo en segundo plano, ejecuta desde la raíz de la colección:

```powershell
$proceso = Start-Process -FilePath node -ArgumentList '_motor/servir.mjs' -WorkingDirectory (Get-Location).Path -WindowStyle Hidden -PassThru
$proceso.Id
```

Puedes detener ese proceso con `Stop-Process -Id $proceso.Id` desde la misma consola. En primer plano se detiene con Ctrl+C.

El servidor crea las descargas a pedido y guarda el progreso, las comprobaciones y las anotaciones en `.manuales/estado.json` cuando hay cambios. Mantén ese archivo local y fuera del ZIP. Al abrir el HTML directamente, los cambios se guardan en el navegador.
