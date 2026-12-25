// La colección: una carpeta por documento en diarios/<slug>/, con una sola fuente en uno de estos formatos.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const DIARIOS = join(RAIZ, 'diarios');
export const FUENTES = { diario: 'diario.mjs', latex: 'documento.tex', word: 'documento.docx' };
export const NOMBRE = { diario: 'Diario', latex: 'LaTeX', word: 'Word', markdown: 'Markdown', pdf: 'PDF' };
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function fuentesEn(carpeta) {
  return Object.entries(FUENTES).filter(([, archivo]) => existsSync(join(carpeta, archivo))).map(([tipo, archivo]) => ({ tipo, archivo: join(carpeta, archivo), carpeta }));
}
export function documentosEn(carpeta) {
  if (!existsSync(carpeta)) return [];
  return readdirSync(carpeta, { withFileTypes: true }).filter((x) => x.isDirectory() && fuentesEn(join(carpeta, x.name)).length).map((x) => x.name);
}
// { slug, tipo, archivo, carpeta }. Falla si el documento no existe o si tiene dos fuentes a la vez.
export function buscar(slug, base = DIARIOS) {
  const carpeta = join(base, slug), hay = SLUG.test(slug) ? fuentesEn(carpeta) : [];
  if (!hay.length) throw new Error(`No existe el documento «${slug}» en diarios/. Hay: ${documentosEn(base).join(', ') || 'ninguno'}.`);
  if (hay.length > 1) throw new Error(`«${slug}» tiene más de una fuente (${hay.map((x) => FUENTES[x.tipo]).join(' y ')}). Deja solo una en diarios/${slug}/.`);
  return { slug, ...hay[0] };
}
export const leerFicha = (carpeta) => { const f = join(carpeta, 'ficha.json'); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {}; };
export async function leerDiario(archivo) {
  const def = (await import(`${pathToFileURL(archivo).href}?t=${statSync(archivo).mtimeMs}-${Date.now()}`)).default;
  if (!def || typeof def !== 'object') throw new Error('la definición no exporta un diario');
  return def;
}
