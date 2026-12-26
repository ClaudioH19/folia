# Folia · Documentación de proyectos

Escribe cada documento una vez, como diario, en LaTeX o en Word. Léelo en el navegador, entrégalo en PDF, Word o LaTeX y cámbialo de formato cuando lo necesites, sin volver a escribirlo.

| Lectura en el navegador | Documento en PDF |
| --- | --- |
| ![Hoja con un diagrama y tabla de equivalencias en el lector](./docs/lectura.webp) | ![Portada y página de un documento generado con LaTeX](./docs/documento.webp) |

La colección es una carpeta. Cada documento ocupa la suya en `diarios/<slug>/` y aparece en un catálogo local. Todo funciona sin conexión.

## Empezar

Con Node.js 18 o posterior, ejecuta desde la raíz:

```sh
node _motor/construir.mjs
node _motor/servir.mjs
```

Abre [el catálogo en localhost](http://127.0.0.1:4317/manuales/). El documento **Cómo leer, escribir y convertir documentos** es la guía de uso. También puedes abrir [`docs/ejemplo.html`](./docs/ejemplo.html) sin servidor.

| Para | Instala |
| --- | --- |
| Escribir y leer diarios | [Node.js](https://nodejs.org) 18 o posterior |
| Exportar a Word o LaTeX, convertir e importar | [Pandoc](https://pandoc.org/installing.html) 3 |
| Exportar a PDF | [TeX Live](https://tug.org/texlive) o [MiKTeX](https://miktex.org) |
| Exportar diagramas | Edge, Chrome o Chromium |

## Crear un documento

Elige el formato en que prefieras escribir:

```sh
node .agents/skills/diario-de-proyecto/scripts/nuevo.mjs . mi-proyecto
node .agents/skills/diario-de-proyecto/scripts/nuevo.mjs . mi-proyecto --como=latex
node .agents/skills/diario-de-proyecto/scripts/nuevo.mjs . mi-proyecto --como=word
```

Edita el archivo que indica la consola y genera la lectura con `node _motor/construir.mjs mi-proyecto`.

- **Diario.** Guía por situaciones, procedimientos paso a paso y diagramas escritos como texto. Consulta el [ejemplo](./_motor/plantilla/diario.mjs).
- **LaTeX.** Documento técnico con resumen, índice, ecuaciones, figuras y recuadros. Consulta el [ejemplo](./_motor/plantilla/documento.tex).
- **Word.** La misma plantilla con estilos de Word.

Las [reglas de redacción](./_motor/REGLAS-DEL-DIARIO.md) explican los elementos de cada formato.

## Exportar, convertir e importar

| Quiero | Orden |
| --- | --- |
| Entregar una copia en PDF, Word o LaTeX | `node _motor/exportar.mjs mi-proyecto pdf` (o `word`, `latex`, `todo`) |
| Seguir escribiendo en otro formato | `node _motor/convertir.mjs mi-proyecto latex` (o `word`, `diario`) |
| Incorporar un archivo que ya existe | `node _motor/importar.mjs informe.docx informe` (o `.tex`, `.md`) |

El catálogo también ofrece las descargas en PDF, Word y LaTeX. Al convertir, la versión anterior queda en `diarios/<slug>/anteriores/`. Lo que no tiene equivalente en el formato de destino se informa con un aviso.

Los diagramas viajan como figuras y vuelven editables al diario. Las hojas de dos columnas y los iconos de las tarjetas no se conservan en LaTeX ni en Word.

## Cambiar los colores

La misma paleta se usa en la lectura, los diagramas y las descargas en PDF, Word y LaTeX. Cámbiala desde la consola, sin abrir el servidor:

```sh
node _motor/paleta.mjs            # muestra las paletas y cuál está en uso
node _motor/paleta.mjs bosque     # la activa y reconstruye la lectura
node _motor/exportar.mjs todos    # actualiza las descargas ya creadas
```

Para ver los colores mientras los eliges, abre el catálogo con `node _motor/servir.mjs` y pulsa **Colores**.

Para crear una paleta o ajustar un color, edita `paleta.json` en la raíz y ejecuta `node _motor/construir.mjs`:

- `activa` es el nombre de la paleta en uso. Vienen `papel`, `bosque`, `formal` y `paper`, en blanco y negro para documentos formales.
- `hojaEnDescargas` en `false` deja la hoja blanca en PDF y Word, para imprimir.
- En `paletas` puedes añadir la tuya con siete colores: `papel`, `fondo`, `titulo`, `texto`, `acento`, `precaucion` y `alerta`. Los demás tonos se calculan.

## Instalar la skill para Codex y Claude Code

Pega el bloque completo en PowerShell. Requiere Git y Node.js 18 o posterior.

```powershell
& {
  $temporal = [IO.Path]::GetFullPath([IO.Path]::GetTempPath())
  $copiaDiarios = Join-Path $temporal ("folia-skill-" + [guid]::NewGuid())
  try {
    git clone --depth 1 https://github.com/ClaudioH19/folia.git $copiaDiarios
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo clonar el repositorio de la skill.' }
    node (Join-Path $copiaDiarios '.agents/skills/diario-de-proyecto/scripts/instalar.mjs')
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo instalar la skill.' }
  } finally {
    if ((Split-Path -Parent $copiaDiarios) -eq $temporal.TrimEnd([IO.Path]::DirectorySeparatorChar) -and (Test-Path -LiteralPath $copiaDiarios)) {
      Remove-Item -LiteralPath $copiaDiarios -Recurse -Force
    }
  }
}
```

Repite el comando para actualizar. Si ya tienes el repositorio clonado, ejecuta `node .agents/skills/diario-de-proyecto/scripts/instalar.mjs` desde su raíz. Si recibiste el ZIP, descomprímelo y ejecuta `node scripts/instalar.mjs` desde la carpeta `diario-de-proyecto`. Añade `--agente=codex` o `--agente=claude` para instalar solo en ese agente.

| Agente | Carpeta personal | Invocación |
| --- | --- | --- |
| Codex | `~/.agents/skills/diario-de-proyecto/` | `$diario-de-proyecto` |
| Claude Code | `~/.claude/skills/diario-de-proyecto/` | `/diario-de-proyecto` |

### Documentar otro proyecto

La carpeta abierta en el agente es el **proyecto fuente**. La **colección de destino** es la que contiene `_motor/` y `diarios/`. Abre una sesión en el proyecto fuente, invoca la skill y pide algo así:

> Usa este proyecto como fuente. Crea el diario `mi-proyecto` en la colección `C:/ruta/Diarios de proyectos`. Documenta los procedimientos como recetas por situación, verifica el resultado y expórtalo a PDF.

Si el agente tiene un espacio de escritura restringido, añade la colección como carpeta de trabajo autorizada.

[Ubicaciones de skills en Codex](https://developers.openai.com/codex/skills) · [Ubicaciones de skills en Claude Code](https://code.claude.com/docs/en/skills)

## Estructura

| Carpeta | Contenido |
| --- | --- |
| `diarios/<slug>/` | Fuente del documento, imágenes, lectura generada y entregas |
| `_motor/` | Generador, convertidor, servidor, plantillas y [descripción técnica](./_motor/LEEME.md) |
| `assets/` | Lector y catálogo |
| `paleta.json` | Colores de la lectura, los diagramas y las descargas |
| `notas/` | Notas Markdown de trabajo para Obsidian |
| `.agents/skills/diario-de-proyecto/` | Skill y recursos para iniciar otras colecciones |

## Conectar herramientas

- **Obsidian.** Abre la raíz como bóveda y empieza por [el índice de notas](./notas/Indice.md). Una nota Markdown se convierte en documento con `importar.mjs`. [Administrar bóvedas](https://obsidian.md/help/manage-vaults)
- **Codex y Claude Code.** Abre el proyecto desde su raíz. [AGENTS.md](./AGENTS.md) enlaza a las reglas y a la skill. [CLAUDE.md](./CLAUDE.md) importa ese mismo archivo. En Codex puedes pedir «Usa `$diario-de-proyecto` para documentar qué hacer cuando falla una actualización». [Codex](https://developers.openai.com/codex/guides/agents-md) · [Claude Code](https://code.claude.com/docs/en/memory)
- **Graphify.** Instala `graphifyy` con `uv tool install graphifyy` y ejecuta `graphify extract . --code-only` desde la raíz para mapear el código localmente. Lleva ese mapa a la bóveda con `graphify export obsidian --dir notas/graphify`. Para invocarlo desde el asistente, usa `graphify codex install --project` o `graphify claude install --project`. [.graphifyignore](./.graphifyignore) delimita el material que se analiza. La extracción semántica de documentos usa el modelo que configures. [Graphify](https://github.com/Graphify-Labs/graphify)

Para compartir la skill, genera su ZIP con `python _motor/empaquetar.py`.
