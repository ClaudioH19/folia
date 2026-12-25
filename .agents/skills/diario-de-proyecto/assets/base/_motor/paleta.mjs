// Colores de la colección. Se escriben una vez en paleta.json (raíz) y de ahí salen la lectura en el navegador,
// los diagramas y las descargas en PDF, Word y LaTeX.
// Desde la consola: node _motor/paleta.mjs [paleta]   (sin argumento, muestra las que hay)
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DIARIOS, RAIZ, documentosEn } from './coleccion.mjs';

export const ARCHIVO = join(RAIZ, 'paleta.json');
const MODELO = join(RAIZ, '_motor', 'plantilla', 'paleta.json');
const HOJA_CSS = join(RAIZ, 'assets', 'paleta.css');

// Los colores que se eligen. El resto se calcula a partir de ellos, salvo que la paleta también lo escriba.
export const BASE = {
  papel: 'Hoja', fondo: 'Detrás de la hoja', titulo: 'Títulos', texto: 'Texto', acento: 'Enlaces y pasos', precaucion: 'Precaución', alerta: 'Alerta',
};
// nombre: [color, porcentaje sobre el papel]
const DERIVADOS = {
  texto2: ['texto', 85], gris: ['texto', 70], borde: ['texto', 45], linea: ['texto', 22], suave2: ['texto', 11], suave: ['texto', 6],
  'suave-precaucion': ['precaucion', 11], 'suave-alerta': ['alerta', 9],
};
const COLOR = /^#[0-9a-f]{6}$/i;
const PROPIA = 'propia';

const canales = (hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
const mezclar = (a, b, pct) => { const y = canales(b); return `#${canales(a).map((x, i) => Math.round((x * pct + y[i] * (100 - pct)) / 100).toString(16).padStart(2, '0')).join('')}`; };
const luz = (hex) => canales(hex).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

function validar(c) {
  const mal = (m) => { throw new Error(`paleta.json: ${m}`); };
  if (!c || typeof c.paletas !== 'object' || !c.paletas) mal('falta «paletas»');
  if (!Object.hasOwn(c.paletas, c.activa)) mal(`«activa» dice «${c.activa}» y solo existen: ${Object.keys(c.paletas).join(', ')}`);
  for (const [clave, p] of Object.entries(c.paletas)) {
    for (const k of Object.keys(BASE)) if (!p[k]) mal(`a la paleta «${clave}» le falta «${k}»`);
    for (const [k, v] of Object.entries(p)) {
      if (k === 'nombre') continue;
      if (!BASE[k] && !DERIVADOS[k]) mal(`«${k}» no es un color de la paleta «${clave}». Opciones: ${[...Object.keys(BASE), ...Object.keys(DERIVADOS)].join(', ')}`);
      if (!COLOR.test(v)) mal(`«${k}» en la paleta «${clave}» debe ser un color como #743727`);
    }
  }
  return c;
}
export function leerPaletas() {
  if (!existsSync(ARCHIVO)) copyFileSync(MODELO, ARCHIVO);
  let c;
  try { c = JSON.parse(readFileSync(ARCHIVO, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { throw new Error(`paleta.json no se puede leer: ${e.message}`); }
  return validar(c);
}
function completar(p) {
  const { nombre, ...r } = p;
  for (const [k, [color, pct]] of Object.entries(DERIVADOS)) r[k] ||= mezclar(r[color], r.papel, pct);
  return r;
}
export const colores = (c = leerPaletas()) => completar(c.paletas[c.activa]);
// En las descargas la hoja puede quedar blanca para imprimir. Los textos y acentos son los mismos.
export function coloresDescarga(c = leerPaletas()) {
  return completar({ ...c.paletas[c.activa], ...(c.hojaEnDescargas === false ? { papel: '#ffffff' } : {}) });
}

export const css = (r) => `:root { ${Object.entries(r).map(([k, v]) => `--${k}:${v};`).join(' ')} }`;
export function escribirCss() {
  const c = leerPaletas(), nuevo = `/* Generado desde paleta.json. Cambia los colores allí o en «Colores» del catálogo. */\n${css(colores(c))}\n`;
  if (!existsSync(HOJA_CSS) || readFileSync(HOJA_CSS, 'utf8') !== nuevo) writeFileSync(HOJA_CSS, nuevo);
  return revisar(c);
}

// Un texto necesita un contraste de 4,5 con su fondo para leerse sin esfuerzo.
function revisar(c) {
  const r = colores(c), nombre = { texto2: 'Texto secundario', gris: 'Notas y folios', ...BASE };
  return ['titulo', 'texto', 'texto2', 'gris', 'acento', 'precaucion', 'alerta'].filter((k) => contraste(r[k], r.papel) < 4.5)
    .map((k) => `«${nombre[k]}» (${r[k]}) se lee mal sobre la hoja (${r.papel}): contraste ${contraste(r[k], r.papel).toFixed(1)} y conviene 4,5 o más`);
}

// Lo que necesita el panel «Colores» del catálogo.
export function paraPanel() {
  const c = leerPaletas();
  return {
    activa: c.activa, hojaEnDescargas: c.hojaEnDescargas !== false, propia: PROPIA, base: BASE,
    derivados: Object.fromEntries(Object.entries(DERIVADOS).map(([k, [color, pct]]) => [k, `color-mix(in srgb, var(--${color}) ${pct}%, var(--papel))`])),
    paletas: Object.entries(c.paletas).map(([clave, p]) => ({ clave, nombre: p.nombre || clave, colores: completar(p) })),
  };
}
// Guarda lo elegido en el panel. Los colores ajustados a mano quedan como la paleta «propia».
export function guardarPaleta({ activa, hojaEnDescargas, propia } = {}) {
  const c = leerPaletas();
  if (propia) c.paletas[PROPIA] = { nombre: 'Mis colores', ...Object.fromEntries(Object.keys(BASE).map((k) => [k, propia[k]])) };
  Object.assign(c, { activa, hojaEnDescargas: hojaEnDescargas !== false });
  writeFileSync(`${ARCHIVO}.tmp`, `${JSON.stringify(validar(c), null, 2)}\n`);
  renameSync(`${ARCHIVO}.tmp`, ARCHIVO);
  return escribirCss();
}

// folia-colores.tex: la clase folia lo lee si está junto al documento.
export function latex(c = leerPaletas()) {
  const r = coloresDescarga(c), nombres = { papel: 'foliapapel', texto: 'foliatexto', titulo: 'foliatitulo', acento: 'foliaacento', gris: 'foliagris', linea: 'folialinea', precaucion: 'foliacuidado', alerta: 'foliapeligro' };
  return `% Colores del documento. Cambia aquí un valor y vuelve a compilar.\n${Object.entries(nombres).map(([k, n]) => `\\definecolor{${n}}{HTML}{${r[k].slice(1).toUpperCase()}}`).join('\n')}\n${c.hojaEnDescargas === false ? '% ' : ''}\\pagecolor{foliapapel} % color de la hoja: quita esta línea para imprimir en blanco\n`;
}

// Activa la paleta pedida y vuelve a construir la lectura de todos los documentos.
function ordenar(pedida) {
  const c = leerPaletas();
  const lista = Object.entries(c.paletas).map(([clave, p]) => `  ${clave === c.activa ? '●' : ' '} ${clave.padEnd(12)}${p.nombre || ''}`).join('\n');
  if (!pedida) { console.log(`Paletas (● en uso):\n${lista}\n\nPara cambiar: node _motor/paleta.mjs <paleta>`); return 0; }
  if (!Object.hasOwn(c.paletas, pedida)) { console.error(`✗ No existe la paleta «${pedida}». Hay:\n${lista}`); return 2; }
  if (pedida !== c.activa) guardarPaleta({ activa: pedida, hojaEnDescargas: c.hojaEnDescargas });
  console.log(`✓ paleta «${pedida}» en uso`);
  const estado = spawnSync(process.execPath, [join(RAIZ, '_motor', 'construir.mjs')], { stdio: 'inherit' }).status ?? 1;
  if (documentosEn(DIARIOS).some((s) => existsSync(join(DIARIOS, s, 'exportado')))) console.log('\nPara que las descargas ya creadas tomen estos colores: node _motor/exportar.mjs todos');
  return estado;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try { process.exitCode = ordenar(process.argv[2]); } catch (e) { console.error(`✗ ${e.message}`); process.exitCode = 1; }
}
