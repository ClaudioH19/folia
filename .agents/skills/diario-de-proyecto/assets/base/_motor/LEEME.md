# Motor de documentos

Lee la fuente de `diarios/<slug>/`, que puede ser `diario.mjs`, `documento.tex` o `documento.docx`. Con ella genera la lectura (`manual.html`), el catálogo (`index.html`) y las entregas en PDF, Word y LaTeX. No usa paquetes de npm.

## Órdenes

```
node _motor/construir.mjs                         # la lectura de todos los documentos y el catálogo
node _motor/construir.mjs <slug>                  # la de uno
node _motor/construir.mjs plantilla               # vista previa de la plantilla en _plantilla/manual.html
node _motor/exportar.mjs <slug|todos> pdf         # o word, latex, todo → diarios/<slug>/exportado/
node _motor/convertir.mjs <slug> latex            # o word, diario → cambia la fuente y guarda la anterior
node _motor/importar.mjs <archivo> <slug>         # .docx, .tex o .md → documento nuevo
node _motor/paleta.mjs                            # las paletas y cuál está en uso
node _motor/paleta.mjs <paleta>                   # la activa y reconstruye la lectura
node _motor/servir.mjs                            # catálogo en http://127.0.0.1:4317/manuales/
```

## Requisitos

| Para | Hace falta |
|---|---|
| Escribir y leer diarios | Node.js 18 o posterior |
| Ver fórmulas compuestas, exportar, convertir e importar | Además, [Pandoc](https://pandoc.org/installing.html) 3 |
| Crear PDF | Además, TeX Live o MiKTeX |
| Exportar diagramas e imágenes SVG o WebP | Además, Edge, Chrome o Chromium. Si no se encuentra, indica su ruta en `FOLIA_NAVEGADOR` |

## Cómo se convierte

Toda fuente se traduce al árbol de documento de Pandoc y desde ahí se escribe el formato de destino. Los recuadros conservan su función porque tienen el mismo nombre en todos los formatos: entorno en LaTeX y estilo de párrafo en Word. Cada diagrama exportado guarda su definición dentro de la imagen PNG, así que vuelve editable al diario. `ficha.json` conserva lo que un documento no lleva: emblema, descripción e identificadores de capítulo.

| Archivo | Para qué |
|---|---|
| `bloques.mjs` | Las primitivas `d.*` con que se escribe un diario |
| `diario.mjs` | Diario → HTML: portada, índice, hojas y validaciones |
| `diagrama.mjs`, `emblemas.mjs`, `iconos.mjs` | Diagramas declarativos, emblemas e iconos |
| `paleta.mjs` | Colores de `paleta.json` → lectura, diagramas, LaTeX y Word |
| `documento.mjs` | Diario → árbol de Pandoc |
| `importador.mjs` | Árbol de Pandoc → diario |
| `escribir-diario.mjs` | Definición → código de `diario.mjs` |
| `escritores.mjs` | Árbol → LaTeX o Word, y compilación del PDF |
| `leer-latex.mjs` | Lectura de `.tex` sin las pérdidas conocidas de Pandoc |
| `figuras.mjs` | Diagramas e imágenes → PNG y PDF |
| `conversion.mjs` | Exportar, convertir e importar |
| `coleccion.mjs`, `catalogo.mjs` | Documentos de la carpeta y página de inicio |
| `pandoc.mjs`, `zip.mjs` | Utilidades |
| `verificar.mjs` | Verificador del HTML generado |
| `estilos/` | `folia.cls` y `documento.latex` (LaTeX) y `referencia.docx` (Word) |
| `plantilla/` | Diario y documento de ejemplo, y las paletas iniciales |
| `REGLAS-DEL-DIARIO.md` | **Contrato para quien escribe (agente o persona)** |

Los colores están en `paleta.json`, en la raíz de la colección. `node _motor/paleta.mjs <paleta>` cambia la que está en uso. Si el archivo falta, se crea desde `plantilla/paleta.json`. `assets/paleta.css` se genera a partir de él. Los colores escritos en `referencia.docx` se sustituyen por los de la paleta al exportar.

Para cambiar la composición de los PDF edita `estilos/folia.cls`. Para cambiar la de Word abre `estilos/referencia.docx`, modifica los estilos y guarda sin cambiarles el nombre.

Si editas el motor o el lector, ejecuta `node _motor/construir.mjs diario-de-proyecto` y `python _motor/empaquetar.py` para actualizar los recursos de la skill y el ZIP que se comparte. El servidor guarda las anotaciones en `.manuales/estado.json`. Conserva ese archivo junto a tu colección.
