---
name: diario-de-proyecto
description: Crea, actualiza, convierte o exporta la documentación de un proyecto. Escribe diarios con recetas por tarea y diagramas, o documentos en LaTeX y Word, y los pasa de un formato a otro o a PDF sin reescribirlos.
---

# Diario de proyecto

Elige la tarea antes de escribir:

- **Documentar un proyecto.** Sigue «Crear una edición». Usa un diario salvo que la persona pida LaTeX, Word o un documento formal.
- **Pasar un documento a otro formato o entregarlo.** Sigue «Convertir y exportar». No reescribas el contenido.

## Cómo se escribe

El documento se lee de la primera hoja a la última, como una receta. Cada sección deja al lector justo donde empieza la siguiente. Quien no conoce el proyecto debe poder seguirlo sin preguntar y sin buscar en otra parte.

### 1. Traza la ruta

Lee el manual, el repositorio o las notas de la fuente. Antes de redactar, ordena las secciones según se usan y resume cada una en una línea: qué tiene el lector al entrar, qué hace y qué tiene al salir. Si la salida de una no coincide con la entrada de la siguiente, falta un paso o sobra una sección.

Cuando el lector puede llegar en situaciones distintas, como instalar, actualizar o recuperar, cada una es un capítulo con su receta completa. La guía de consulta lo lleva a la suya y desde ahí avanza en línea recta. Lo que solo explica va en una frase junto al paso que lo necesita. Si pide más espacio, va en un capítulo de consulta al final, enlazado desde ese paso.

### 2. Escribe una sección completa y pasa a la siguiente

Sigue la ruta en orden. Termina el texto, los comandos y la figura de una sección antes de empezar otra. Cada sección lleva:

1. **Apertura.** Una o dos frases con lo que se va a lograr y por qué hace falta ahora.
2. **Lo necesario.** Solo los accesos, archivos o datos que se usan en esta sección.
3. **Pasos.** Una acción principal por paso, con un título que empieza por el verbo. Después de la acción va el comando o la figura, y luego lo que se ve si salió bien. Si hay un fallo conocido, di qué hacer en ese mismo paso.
4. **Salida.** Lo que el lector ya tiene y un enlace a la sección que sigue.

Un paso débil y el mismo paso resuelto:

> **Configuración del entorno.** Se deben configurar las variables necesarias para el correcto funcionamiento del sistema.

> **Crea el archivo de claves.** Copia `env.example` como `.env` y escribe tu dominio en `SITE_HOST`. El servidor lee este archivo al arrancar: si falta, se detiene y muestra `SITE_HOST no definido`.

### 3. Haz que se lea sin esfuerzo

- Una idea por frase y hasta unas 20 palabras. Párrafos de una a tres frases.
- Lo que el lector necesita va al comienzo de la frase y de la hoja.
- Cada cosa conserva el mismo nombre en todo el documento. Un término nuevo se explica en la frase donde aparece.
- Usa los nombres reales del botón, el archivo y el mensaje.
- Usa una lista para elementos del mismo tipo, una tabla para elegir entre opciones y un párrafo para explicar un motivo.

### 4. Mantén la atención

- Abre con el resultado o con el problema que el lector reconoce. Los antecedentes van después, si hacen falta.
- Tras dos hojas seguidas de solo texto, revisa si un diagrama, un comando, una captura o un ejemplo lo explicaría mejor.
- Muestra el avance: agrupa los pasos con `fase` e indica `tiempo` si la fuente permite saberlo.
- Da el motivo de una acción cuando evita un error o ayuda a decidir.
- Quita lo que no cambia lo que el lector hace o entiende: repeticiones, historia del proyecto y frases que solo anuncian lo que viene.

### 5. Relee como lector

Recorre el documento de principio a fin con lo que sabe alguien que llega por primera vez. Corrige cada paso que dependa de algo que aún no se ha dicho, cada título que no diga qué se obtiene y cada hoja que te saltarías.

Distingue siempre lo documentado, lo probado localmente y lo verificado en el entorno real. Omite «Listo cuando…» por defecto y úsalo solo si la persona lo pide o si marcar varios puntos aporta valor.

## Composición

Cada página admite `cols: 1` o `cols: 2`. El contenido entra en `bloques` mediante las primitivas `d.*`. Usa una columna para recetas, comandos, verificaciones y figuras. Reserva dos columnas para material de consulta breve. El motor agrega una página en blanco al final de cada capítulo. Tanto la portadilla como el índice, la guía, la ficha y los capítulos usan folios numerados. En escritorio se ven dos folios enfrentados. Sus columnas se configuran por separado.

En modo Leer, la rueda y el trackpad desplazan la hoja. Las páginas cambian con los botones, las flechas o un deslizamiento lateral en pantallas táctiles. La barra permite destacar texto en cuatro colores y pegar pósits. El navegador guarda esas marcas, que son personales y no se exportan.

Configura las herramientas por hoja o procedimiento con `d.destacado()` y `d.posit()`. Las definiciones anteriores pueden seguir usando `d.subrayado()` y `d.notaPersonal()`. Usa `d.nota(texto)` para las notas del autor. Los diagramas se ajustan al folio al abrirlo. **Ampliar diagrama** permite recorrer los detalles dentro de la página y **Ajustar a la página** recupera la vista completa.

El catálogo `index.html` lista todos los documentos de la colección con sus descargas en PDF, Word y LaTeX. El aspecto es sobrio y no lleva animaciones ni sonido. No añadas adornos.

Los colores de la lectura, los diagramas y las descargas salen de `paleta.json`, en la raíz de la colección. No escribas colores dentro de un documento. Si la persona pide otros, ejecuta `node _motor/paleta.mjs` para ver las paletas y `node _motor/paleta.mjs <paleta>` para activar una y reconstruir la lectura. Si ninguna sirve, añade una a `paleta.json` con los mismos campos y actívala igual. Las descargas ya creadas se actualizan con `node _motor/exportar.mjs todos`. Con el servidor abierto, también puede cambiarlos en **Colores**, en el catálogo.

## Crear una edición

Necesitas Node.js 18 o posterior para generar el HTML. Para leerlo basta un navegador. Las rutas siguientes son relativas a la carpeta de la skill, salvo el comando de construcción que se ejecuta desde la colección.

### Cuando el proyecto fuente está en otra carpeta

Trata la carpeta que el agente tiene abierta como fuente de documentación. Usa la ruta de colección indicada en la petición como destino. Lee el código, manual o notas de la fuente y escribe el documento solo en `diarios/<slug>/` de la colección. Si la colección es externa al espacio de escritura, pide acceso a esa carpeta. Si no se indicó colección y hay varias opciones, solicita la ruta antes de escribir.

Desde cualquier carpeta, ejecuta `node "<ruta-a-la-skill>/scripts/nuevo.mjs" "<ruta-a-la-colección>" <slug>`. Añade `--como=latex` o `--como=word` para partir de la plantilla de documento. Para una edición existente, conserva su slug e identificadores y edita directamente su fuente. Construye con `node "<ruta-a-la-colección>/_motor/construir.mjs" <slug>`. La URL del resultado es `/manuales/diarios/<slug>/manual.html` en el servidor de la colección.

### Redactar y verificar

1. Ejecuta `node scripts/nuevo.mjs "<carpeta-de-la-coleccion>" <slug>`. Crea el motor local y un ejemplo editable en `diarios/<slug>/diario.mjs`. En una colección existente, usa el motor que ya tiene. Si el diario ya existe, edita su definición directamente.
2. Consulta el [contrato de las primitivas](assets/base/_motor/REGLAS-DEL-DIARIO.md) y el [diario de ejemplo](assets/base/_motor/plantilla/diario.mjs). Para LaTeX y Word usa el [documento de ejemplo](assets/base/_motor/plantilla/documento.tex). Usa las primitivas necesarias para el contenido del proyecto.
3. Sustituye el ejemplo por el manual real, sección por sección, como indica «Cómo se escribe». En la guía usa `situaciones` para los casos más frecuentes, con un verbo y un resultado reconocible. Cierra cada receta en `finalTexto` con lo que ya se tiene y el enlace a la sección siguiente. En una receta compleja puedes usar `resumenFinal` para recuperar decisiones o precauciones en dos a cuatro viñetas.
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
