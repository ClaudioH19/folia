// Página de inicio: la lista de documentos de la carpeta, con su lectura y sus descargas.
import { spawnSync } from 'node:child_process';
import { existsSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DIARIOS, NOMBRE, RAIZ, documentosEn } from './coleccion.mjs';
import { ENTREGAS, leerDocumento } from './conversion.mjs';
import { esc } from './diagrama.mjs';
import { emblemaSvg, faviconDe } from './emblemas.mjs';
import { colores } from './paleta.mjs';

const plano = (t) => String(t).replace(/<[^>]*>/g, '');
const fecha = (ms) => new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: 'numeric' }).format(ms);

// Vuelve a construir la lectura de un documento y el catálogo en un proceso aparte.
export const reconstruir = (slug) => spawnSync(process.execPath, [join(RAIZ, '_motor', 'construir.mjs'), slug], { stdio: 'inherit' }).status ?? 1;

// Reescribe index.html con todos los documentos que tienen lectura. «leidos» evita volver a leer los recién construidos.
export async function escribirCatalogo(leidos = new Map()) {
  const fichas = [], avisos = [];
  for (const slug of documentosEn(DIARIOS)) {
    if (!existsSync(join(DIARIOS, slug, 'manual.html'))) continue;
    try {
      let r = leidos.get(slug);
      if (!r || !existsSync(r.fuente.archivo)) r = await leerDocumento(slug); // otra orden pudo convertirlo mientras tanto
      fichas.push({ ...r, modificado: statSync(r.fuente.archivo).mtimeMs });
    } catch (e) { avisos.push(`${slug} no entra en el catálogo: ${e.message}`); }
  }
  writeFileSync(join(RAIZ, 'index.html'), catalogo(fichas));
  return { total: fichas.length, avisos };
}

function catalogo(fichas) {
  const orden = [...fichas].sort((a, b) => plano(a.def.titulo).localeCompare(plano(b.def.titulo), 'es'));
  const filas = orden.map(({ def, fuente, modificado }) => {
    const base = `diarios/${esc(def.slug)}`, titulo = esc(plano(def.titulo)), marca = plano(def.marca);
    const descargas = Object.entries(ENTREGAS).map(([f, nombre]) => `<a href="${base}/exportado/${esc(nombre(def.slug))}" data-formato="${NOMBRE[f]}"${existsSync(join(fuente.carpeta, 'exportado', nombre(def.slug))) ? '' : ` data-falta="${f}"`} aria-label="Descargar «${titulo}» en ${NOMBRE[f]}" download>${NOMBRE[f]}</a>`).join('');
    return `<li>${emblemaSvg(def.emblema, 'emb', def.emblemaRaw)}<div><h2><a href="${base}/manual.html">${titulo}</a></h2>${def.descripcion && plano(def.descripcion) !== plano(def.titulo) ? `<p>${esc(plano(def.descripcion))}</p>` : ''}<p class="datos-ficha">${marca && marca !== plano(def.titulo) ? `${esc(marca)} · ` : ''}Escrito en ${NOMBRE[fuente.tipo]} · Actualizado el ${fecha(modificado)}</p></div><div class="descargas">${descargas}</div></li>`;
  }).join('\n');
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Documentación</title>
<meta name="description" content="Diarios y documentos de los proyectos, para leer y descargar.">
<meta name="color-scheme" content="light">
<link rel="icon" href="${faviconDe('libro', undefined, colores())}">
<link rel="stylesheet" href="assets/manual.css">
</head>
<body>
<main class="catalogo">
<header class="cab-catalogo"><div><h1>Documentación</h1><p>${orden.length === 1 ? '1 documento' : `${orden.length} documentos`}</p></div><button type="button" class="btn" data-colores aria-expanded="false" aria-controls="colores" hidden>Colores</button></header>
<form class="colores" id="colores" aria-label="Colores de la colección" hidden></form>
<p class="estado-catalogo" role="status"></p>
<ul class="fichas">
${filas || '<li><span></span><p>Todavía no hay documentos. Crea el primero con <code>nuevo.mjs</code> o incorpora un archivo con <code>importar.mjs</code>.</p></li>'}
</ul>
</main>
<script src="assets/catalogo.js"></script>
<script src="assets/colores.js"></script>
</body>
</html>
`;
}
