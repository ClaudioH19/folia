// Exporta, convierte e importa documentos. Toda ruta pasa por el árbol de Pandoc:
//   fuente (diario | LaTeX | Word | Markdown) → árbol → diario | LaTeX | Word | PDF
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { FUENTES, NOMBRE, RAIZ, buscar, leerDiario, leerFicha } from './coleccion.mjs';
import { TRAMAS, renderDiagrama } from './diagrama.mjs';
import { aArbol } from './documento.mjs';
import { COLORES_TEX, ESTILOS, archivosDeEstilo, compilar, escribirLatex, escribirWord } from './escritores.mjs';
import { escribirDiario } from './escribir-diario.mjs';
import { dibujar, leerDefinicion } from './figuras.mjs';
import { aDefinicion, fichaDe, kebab, normalizarWord } from './importador.mjs';
import { leerLatex, sinComentarios } from './leer-latex.mjs';
import { ARCHIVO as PALETA, coloresDescarga, css, latex as coloresLatex } from './paleta.mjs';
import { clave, conCarpetaTemporal, ejecutar, leerArbol, recorrer } from './pandoc.mjs';
import { comprimir } from './zip.mjs';

const EXTENSIONES = ['.png', '.jpg', '.jpeg', '.svg', '.webp', '.gif', '.pdf'];
const WEB = new Set(['.png', '.jpg', '.jpeg', '.svg', '.webp', '.gif']);
const dentro = (base, ruta) => { const r = relative(base, ruta); return r && !r.startsWith('..') && !isAbsolute(r) ? r.replaceAll('\\', '/') : ''; };
const iguales = (a, b) => existsSync(a) && existsSync(b) && statSync(a).size === statSync(b).size && readFileSync(a).equals(readFileSync(b));

// ───── leer ─────
async function conArbol(fuente, opciones, tarea) {
  return conCarpetaTemporal(async (medios) => {
    if (fuente.tipo === 'diario') {
      const def = await leerDiario(fuente.archivo);
      return tarea({ ...(await aArbol(def, opciones)), def });
    }
    const cwd = dirname(fuente.archivo), archivo = basename(fuente.archivo);
    if (fuente.tipo === 'word') {
      const r = await leerArbol('docx+styles', { archivo, cwd, args: [`--extract-media=${medios}`] });
      normalizarWord(r.arbol, readFileSync(fuente.archivo));
      return tarea({ ...r, figuras: [] });
    }
    const args = [], carpetas = [];
    if (fuente.tipo === 'latex') {
      const t = sinComentarios(readFileSync(fuente.archivo, 'utf8'));
      if (/\\(bibliography|addbibresource)\s*(\[[^\]]*\])?\{/.test(t) && !opciones.conservarCitas) args.push('--citeproc', '-M', 'lang=es', '-M', 'reference-section-title=Referencias');
      for (const m of t.matchAll(/\\graphicspath\{((?:\s*\{[^}]*\})+)\s*\}/g)) for (const x of m[1].matchAll(/\{([^}]*)\}/g)) carpetas.push(x[1]);
    }
    const r = fuente.tipo === 'latex' ? await leerLatex(fuente.archivo, { cwd, args }) : await leerArbol('markdown', { archivo, cwd, args });
    return tarea({ ...r, figuras: [], carpetas });
  });
}

// ───── figuras ─────
const CSS = () => css(coloresDescarga()) + readFileSync(join(RAIZ, 'assets', 'diagrama.css'), 'utf8');
export function svgDe(b) {
  const vestir = (svg, w, h) => svg.replace(/^<svg\b[^>]*>/, (m) => `${m.replace(/\sstyle="[^"]*"/, '').replace(/>$/, '')} xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>${TRAMAS}</defs><style>${CSS()}</style>`);
  if (b.t === 'diagrama') { const g = renderDiagrama(b.cfg, 'fig'); return { svg: vestir(g.svg, g.ancho, g.alto), ancho: g.ancho }; }
  const [, , w, h] = b.viewBox.trim().split(/[\s,]+/).map(Number);
  return { svg: vestir(`<svg viewBox="${b.viewBox}">${b.html}</svg>`, w, h), ancho: w };
}

// Deja junto a «destino» los archivos de cada imagen, en un formato que el destino admita, y corrige sus rutas en el árbol.
// para: 'latex' | 'word' | 'lectura' (en ese caso anota img.archivo o img.definicion para el importador).
async function materializar({ arbol, figuras, carpetas = [] }, { origen, destino, para, carpeta = 'figuras' }) {
  const avisos = [], trabajos = [], tomados = new Map(), pdfs = [];
  let nd = 0, nf = 0;
  const nombrar = (base, desde) => { // un nombre por archivo de origen, sin pisar otro distinto
    let n = base;
    for (let i = 2; tomados.has(n) && tomados.get(n) !== desde; i++) n = `${base}-${i}`;
    tomados.set(n, desde); return n;
  };
  const dir = join(destino, carpeta), asegurar = () => mkdirSync(dir, { recursive: true });
  const localizar = (src) => {
    if (isAbsolute(src) && existsSync(src)) return src;
    let limpio = src; try { limpio = decodeURIComponent(src); } catch { /* el nombre lleva un % literal */ }
    for (const s of new Set([src, limpio])) for (const c of ['', ...carpetas]) for (const x of ['', ...EXTENSIONES]) { const r = resolve(origen, c, s + x); if (existsSync(r) && statSync(r).isFile()) return r; }
    return '';
  };
  const definicionDe = (ruta) => { const png = ruta.replace(/\.[^.\\/]+$/, '.png'); try { return leerDefinicion(readFileSync(png)); } catch { return null; } };
  const imagenes = [];
  recorrer(arbol.blocks, (n) => { if (n.t === 'Image') imagenes.push(n); });
  recorrer(arbol.meta?.abstract ? [arbol.meta.abstract] : [], (n) => { if (n.t === 'Image') imagenes.push(n); });

  for (const img of imagenes) {
    const src = img.c[2][0], propia = src.match(/^folia:(\d+)$/), extension = para === 'word' ? '.png' : '';
    if (/^(https?:|data:)/i.test(src)) {
      avisos.push(`la imagen ${src.slice(0, 80)} está en la web y no se incluye: descárgala y enlázala desde la carpeta del documento`);
      img.t = 'Link'; img.c = [['', [], []], img.c[1].length ? img.c[1] : [{ t: 'Str', c: src }], [src, '']];
      continue;
    }
    let definicion = propia ? figuras[Number(propia[1])] : null, ruta = '';
    if (!definicion || definicion.t === 'imagen') {
      ruta = localizar(definicion ? definicion.src : src);
      if (!ruta) { avisos.push(`falta la imagen «${definicion?.src || src}»`); if (para !== 'lectura') { img.t = 'Str'; img.c = `[Falta la imagen ${definicion?.src || src}]`; } continue; }
      definicion = definicionDe(ruta);
    }
    // Una figura con definición se vuelve a dibujar en cualquier destino y, al leer, vuelve a ser un diagrama.
    if (definicion && (definicion.t === 'diagrama' || definicion.t === 'svg')) {
      if (para === 'lectura') { img.definicion = definicion; continue; }
      const g = svgDe(definicion), nombre = nombrar(definicion.t === 'diagrama' ? `diagrama-${nd += 1}` : `figura-${nf += 1}`, JSON.stringify(definicion) + nd);
      asegurar(); trabajos.push({ base: join(dir, nombre), svg: g.svg, vectorial: true, definicion });
      img.c[2] = [`${carpeta}/${nombre}${extension}`, ''];
      if (!clave(img.c[0], 'width')) img.c[0][2].push(['width', `${Math.min(100, Math.round((g.ancho * 80) / 605))}%`]);
      continue;
    }
    const ext = extname(ruta).toLowerCase(), local = dentro(destino, ruta);
    if (para === 'lectura') {
      const original = definicion?.t === 'imagen' && existsSync(join(destino, definicion.origen)) ? definicion.origen : '';
      if (original) { img.archivo = original; continue; }
      if (WEB.has(ext) && local) { img.archivo = local; continue; }
      const gemelo = WEB.has(ext) && ['img', 'figuras'].flatMap((c) => (existsSync(join(destino, c)) ? readdirSync(join(destino, c)).map((f) => `${c}/${f}`) : [])).find((f) => iguales(join(destino, f), ruta));
      if (gemelo) { img.archivo = gemelo; continue; }
    }
    // Los nombres que asigna Word (rId12.png) no dicen nada: se numeran.
    const base = /^(rId|image)\d+$/i.test(basename(ruta, ext)) ? `imagen-${nf += 1}` : kebab(basename(ruta, extname(ruta))) || `imagen-${nf += 1}`;
    const nombre = nombrar(base, ruta), fin = join(dir, nombre);
    asegurar();
    const poner = (e) => { if (resolve(ruta) !== resolve(fin + e)) copyFileSync(ruta, fin + e); };
    if (['.png', '.jpg', '.jpeg'].includes(ext) || (para === 'lectura' && WEB.has(ext))) {
      if (local && para !== 'lectura') { img.c[2][0] = local; continue; } // ya está en su sitio
      poner(ext); img.c[2][0] = `${carpeta}/${nombre}${ext}`;
    } else if (ext === '.pdf') {
      if (para === 'latex') { poner(ext); img.c[2][0] = `${carpeta}/${nombre}`; } else { pdfs.push([ruta, fin]); img.c[2][0] = `${carpeta}/${nombre}.png`; }
    } else if (WEB.has(ext)) {
      const vectorial = ext === '.svg';
      trabajos.push({ base: fin, archivo: ruta, vectorial, definicion: { t: 'imagen', origen: dentro(origen, ruta) || basename(ruta), huella: statSync(ruta).size } });
      img.c[2][0] = `${carpeta}/${nombre}${vectorial ? extension : '.png'}`;
    } else { avisos.push(`el formato de «${src}» no se admite: conviértela a PNG, JPG, SVG o PDF`); img.t = 'Str'; img.c = `[Imagen ${src}]`; continue; }
    img.archivo = img.c[2][0];
  }
  for (const [de, a] of pdfs) {
    const r = await ejecutar('pdftoppm', ['-png', '-singlefile', '-r', '200', de, a]).catch((e) => { if (e.falta) return { codigo: 1 }; throw e; });
    if (r.codigo) avisos.push(`no se pudo convertir ${basename(de)} a imagen: hace falta pdftoppm (Poppler, incluido en TeX Live para Windows)`);
  }
  await dibujar(trabajos, coloresDescarga().papel);
  return avisos;
}

// ───── archivos que necesita un .tex ─────
function recursosTex(archivo) {
  const base = dirname(archivo), vistos = new Map([[resolve(archivo), basename(archivo)]]), fuera = [];
  (function ver(f) {
    const t = sinComentarios(readFileSync(f, 'utf8'));
    const agregar = (n, exts, seguir) => {
      for (const x of exts) {
        const r = resolve(base, n + x);
        if (!existsSync(r) || !statSync(r).isFile()) continue;
        const nombre = dentro(base, r);
        if (!nombre) { fuera.push(n); return; }
        if (!vistos.has(r)) { vistos.set(r, nombre); if (seguir) ver(r); }
        if (exts !== EXT_IMG) return;
      }
    };
    const EXT_IMG = ['', ...EXTENSIONES, '.eps'];
    const carpetas = ['', ...[...t.matchAll(/\\graphicspath\{((?:\s*\{[^}]*\})+)\s*\}/g)].flatMap((m) => [...m[1].matchAll(/\{([^}]*)\}/g)].map((x) => x[1]))];
    for (const m of t.matchAll(/\\(input|include|subfile|includegraphics|bibliography|addbibresource|documentclass|usepackage|RequirePackage)\s*\*?(?:\[[^\]]*\])?\{([^}]+)\}/g)) {
      for (const n of m[2].split(',').map((x) => x.trim())) {
        if (m[1] === 'includegraphics') carpetas.forEach((c) => agregar(c + n, EXT_IMG));
        else agregar(n, { bibliography: ['.bib'], addbibresource: [''], documentclass: ['.cls'], usepackage: ['.sty'], RequirePackage: ['.sty'] }[m[1]] || ['.tex', ''], /input|include|subfile/.test(m[1]));
      }
    }
  })(resolve(archivo));
  return { archivos: [...vistos].map(([ruta, nombre]) => ({ ruta, nombre })), fuera };
}

const usaFolia = (tex) => /\\documentclass(\[[^\]]*\])?\{folia\}/.test(readFileSync(tex, 'utf8'));

const amable = (e, archivo) => (['EBUSY', 'EPERM', 'EACCES'].includes(e.code) ? new Error(`No se puede escribir ${basename(archivo)}. Si lo tienes abierto en Word u otro programa, ciérralo y repite la orden.`) : e);
const mover = (de, a) => { try { renameSync(de, a); } catch (e) { throw amable(e, a); } };
const copiar = (de, a) => { try { copyFileSync(de, a); } catch (e) { throw amable(e, a); } };

// ───── exportar: entrega una copia en otro formato. La fuente no cambia ─────
export const ENTREGAS = { pdf: (s) => `${s}.pdf`, word: (s) => `${s}.docx`, latex: (s) => `${s}-latex.zip` };

export function vigente(fuente, formato) {
  const salida = join(fuente.carpeta, 'exportado', ENTREGAS[formato](fuente.slug));
  if (!existsSync(salida)) return false;
  const limite = statSync(salida).mtimeMs;
  const nuevo = (r) => { const s = statSync(r); return s.isDirectory() ? readdirSync(r).some((x) => !['exportado', 'anteriores', 'manual.html'].includes(x) && nuevo(join(r, x))) : s.mtimeMs > limite; };
  return ![fuente.carpeta, ESTILOS, PALETA, join(RAIZ, 'assets', 'diagrama.css'), ...['documento', 'escritores', 'diagrama', 'conversion', 'paleta'].map((x) => join(RAIZ, '_motor', `${x}.mjs`))].some(nuevo);
}

export async function exportar(fuente, formato) {
  if (!ENTREGAS[formato]) throw new Error(`Formato desconocido «${formato}». Opciones: ${Object.keys(ENTREGAS).join(', ')}.`);
  const { slug, carpeta } = fuente, dir = join(carpeta, 'exportado'), salida = join(dir, ENTREGAS[formato](slug));
  mkdirSync(dir, { recursive: true });
  const cerrar = (avisos) => ({ archivo: salida, avisos: [...new Set(avisos)] });
  const empaquetar = async (tex, nombreTex) => {
    const { archivos, fuera } = recursosTex(tex);
    if (usaFolia(tex)) {
      const falta = (f) => !archivos.some((x) => x.nombre === f), propio = join(dirname(tex), COLORES_TEX);
      for (const f of await archivosDeEstilo()) if (falta(f)) archivos.push({ ruta: join(ESTILOS, f), nombre: f });
      if (falta(COLORES_TEX)) archivos.push({ nombre: COLORES_TEX, datos: existsSync(propio) ? readFileSync(propio) : Buffer.from(coloresLatex()) });
    }
    writeFileSync(`${salida}.tmp`, comprimir(archivos.map((x) => ({ nombre: `${slug}/${x.ruta === resolve(tex) ? nombreTex : x.nombre}`, datos: x.datos || readFileSync(x.ruta) }))));
    mover(`${salida}.tmp`, salida);
    return fuera.map((x) => `«${x}» está fuera de la carpeta del documento y no se incluye`);
  };
  if (fuente.tipo === formato && formato === 'word') { copiar(fuente.archivo, salida); return cerrar([]); }
  if (fuente.tipo === 'latex' && formato !== 'word') return cerrar(formato === 'pdf' ? await compilarEn(fuente.archivo, salida) : await empaquetar(fuente.archivo, `${slug}.tex`));

  return conArbol(fuente, { entrega: true }, async (doc) => {
    const avisos = [...doc.avisos, ...await materializar(doc, { origen: carpeta, destino: dir, para: formato === 'word' ? 'word' : 'latex' })];
    if (formato === 'word') {
      avisos.push(...await escribirWord(doc.arbol, `${salida}.tmp.docx`, dir));
      mover(`${salida}.tmp.docx`, salida);
      return cerrar(avisos);
    }
    const tex = join(dir, `${slug}.tex`);
    avisos.push(...await escribirLatex(doc.arbol, tex, dir));
    for (const f of await archivosDeEstilo()) copiar(join(ESTILOS, f), join(dir, f));
    writeFileSync(join(dir, COLORES_TEX), coloresLatex());
    avisos.push(...(formato === 'pdf' ? await compilarEn(tex, salida) : await empaquetar(tex, `${slug}.tex`)));
    return cerrar(avisos);
  });
}
async function compilarEn(tex, salida) {
  const avisos = await compilar(tex, `${salida}.tmp`);
  mover(`${salida}.tmp`, salida);
  return avisos;
}

// ───── traducir una fuente a otro formato dentro de una carpeta ─────
// Lee un documento LaTeX, Word o Markdown como diario. Las imágenes quedan en «destino».
export async function comoDiario(fuente, { slug = fuente.slug, destino = fuente.carpeta, carpeta = 'figuras', ficha = leerFicha(fuente.carpeta) } = {}) {
  return conArbol(fuente, {}, async (doc) => {
    const avisos = [...doc.avisos, ...await materializar(doc, { origen: dirname(fuente.archivo), destino, para: 'lectura', carpeta })];
    const r = aDefinicion(doc.arbol, { slug, ficha });
    return { def: r.def, avisos: [...new Set([...avisos, ...r.avisos])] };
  });
}

// Lee cualquier documento de la colección como definición de diario: { def, fuente, avisos }.
export async function leerDocumento(slug) {
  const fuente = buscar(slug);
  const r = fuente.tipo === 'diario' ? { def: await leerDiario(fuente.archivo), avisos: [] } : await comoDiario(fuente);
  if (r.def.slug !== slug) throw new Error(`«slug» (${r.def.slug}) debe coincidir con la carpeta (${slug})`);
  return { ...r, fuente };
}

// Escribe la nueva fuente con un nombre provisional y devuelve { archivo, ficha, avisos }.
async function traducir(fuente, formato, { slug, destino, ficha }) {
  const archivo = join(destino, `.nuevo-${FUENTES[formato]}`);
  if (formato === 'diario') {
    const { def, avisos } = await comoDiario(fuente, { slug, destino, carpeta: 'img', ficha });
    writeFileSync(archivo, escribirDiario(def));
    return { archivo, ficha: null, avisos };
  }
  return conArbol(fuente, { conservarCitas: formato === 'latex' }, async (doc) => {
    const nueva = doc.def ? fichaDe(doc.def) : Object.keys(ficha).length ? ficha : null;
    const escribir = async (dir) => [...doc.avisos, ...await materializar(doc, { origen: dirname(fuente.archivo), destino: dir, para: formato }), ...await (formato === 'latex' ? escribirLatex : escribirWord)(doc.arbol, archivo, dir)];
    // Word guarda las figuras dentro del archivo. LaTeX las necesita al lado, junto con la clase del documento.
    const avisos = formato === 'word' ? await conCarpetaTemporal(escribir) : await escribir(destino);
    if (doc.def) avisos.push(...soloDelDiario(doc.def));
    if (formato === 'latex') for (const f of await archivosDeEstilo()) copiar(join(ESTILOS, f), join(destino, f));
    return { archivo, ficha: nueva, avisos };
  });
}

// Lo que solo existe en el diario y no volverá igual si el documento se convierte de nuevo.
function soloDelDiario(def) {
  const hojas = def.capitulos.flatMap((c) => c.hojas || []), usa = (t) => { let n = 0; JSON.stringify(def.capitulos, (k, v) => { if (v?.t === t && Array.isArray(v.items)) n += 1; return v; }); return n; };
  const dos = hojas.filter((h) => h.cols === 2).length, datos = usa('datos'), archivos = usa('archivos');
  return [
    ...(dos ? [`${dos === 1 ? 'una hoja' : `${dos} hojas`} a dos columnas pasa${dos === 1 ? '' : 'n'} a una`] : []),
    ...(datos ? ['las tarjetas de datos pasan a tabla y pierden sus iconos'] : []),
    ...(archivos ? ['las listas de archivos pasan a enlaces y pierden sus iconos'] : []),
  ];
}

function archivar(carpeta, nombres) {
  const hay = nombres.filter((n) => existsSync(join(carpeta, n)));
  if (!hay.length) return '';
  const base = new Date().toLocaleString('sv').slice(0, 16).replace(' ', '-').replace(':', ''); // hora local, 2026-03-09-1745
  let dir = join(carpeta, 'anteriores', base);
  for (let i = 2; existsSync(dir); i++) dir = join(carpeta, 'anteriores', `${base}-${i}`);
  mkdirSync(dir, { recursive: true });
  hay.forEach((n) => mover(join(carpeta, n), join(dir, n)));
  return dir;
}

// Cambia el formato de la fuente de un documento. La versión previa queda en anteriores/.
export async function convertir(slug, formato) {
  const fuente = buscar(slug), { carpeta } = fuente;
  if (!FUENTES[formato]) throw new Error(`No se puede escribir un documento en «${formato}». Opciones: ${Object.keys(FUENTES).join(', ')}.`);
  if (fuente.tipo === formato) throw new Error(`«${slug}» ya está en formato ${NOMBRE[formato]}.`);
  const r = await traducir(fuente, formato, { slug, destino: carpeta, ficha: leerFicha(carpeta) });
  try { return { ...publicar(carpeta, formato, r), de: fuente.tipo, avisos: [...new Set(r.avisos)] }; }
  finally { rmSync(r.archivo, { force: true }); }
}
function publicar(carpeta, formato, { archivo, ficha }) {
  const previo = archivar(carpeta, [...Object.values(FUENTES), 'ficha.json', ...(formato === 'latex' ? [] : ['folia.cls', COLORES_TEX])]);
  const final = join(carpeta, FUENTES[formato]);
  mover(archivo, final);
  if (ficha) writeFileSync(join(carpeta, 'ficha.json'), `${JSON.stringify(ficha, null, 2)}\n`);
  return { archivo: final, previo };
}

// Incorpora un archivo externo a la colección. Con reemplazar = true actualiza un documento existente.
const TIPOS = { '.tex': 'latex', '.docx': 'word', '.md': 'markdown' };
export async function importar(ruta, slug, { como, reemplazar = false } = {}) {
  const archivo = resolve(ruta), tipo = TIPOS[extname(archivo).toLowerCase()];
  if (!existsSync(archivo)) throw new Error(`No existe el archivo ${archivo}.`);
  if (!tipo) throw new Error(`No se puede importar ${extname(archivo) || 'ese archivo'}. Se admiten .tex, .docx y .md.`);
  if (como && !FUENTES[como]) throw new Error(`Formato desconocido «${como}». Opciones: ${Object.keys(FUENTES).join(', ')}.`);
  const carpeta = join(RAIZ, 'diarios', slug), existe = existsSync(carpeta);
  if (existe && !reemplazar) throw new Error(`Ya existe diarios/${slug}/. Elige otro nombre o añade --reemplazar para actualizarlo (la versión actual se guarda en anteriores/).`);
  let ficha = {};
  if (existe) { const actual = buscar(slug); como ||= actual.tipo; ficha = actual.tipo === 'diario' ? fichaDe(await leerDiario(actual.archivo)) : leerFicha(carpeta); }
  como ||= 'diario';
  const fuente = { slug, tipo, archivo, carpeta: dirname(archivo) };
  mkdirSync(carpeta, { recursive: true });
  let r;
  try {
    if (tipo === como) {
      const nuevo = join(carpeta, `.nuevo-${FUENTES[como]}`), avisos = [];
      if (tipo === 'latex') {
        const { archivos, fuera } = recursosTex(archivo);
        for (const x of archivos) if (x.ruta !== archivo) { mkdirSync(dirname(join(carpeta, x.nombre)), { recursive: true }); copiar(x.ruta, join(carpeta, x.nombre)); }
        avisos.push(...fuera.map((x) => `«${x}» está fuera de la carpeta del documento: cópialo a diarios/${slug}/`));
        if (usaFolia(archivo)) for (const f of await archivosDeEstilo()) copiar(join(ESTILOS, f), join(carpeta, f));
      }
      copiar(archivo, nuevo);
      r = { archivo: nuevo, ficha: Object.keys(ficha).length ? ficha : null, avisos };
    } else r = await traducir(fuente, como, { slug, destino: carpeta, ficha });
    return { ...publicar(carpeta, como, r), de: tipo, como, avisos: [...new Set(r.avisos)] };
  } catch (e) {
    if (!existe) rmSync(carpeta, { recursive: true, force: true }); // la carpeta la creó esta importación
    throw e;
  } finally { if (r) rmSync(r.archivo, { force: true }); }
}
