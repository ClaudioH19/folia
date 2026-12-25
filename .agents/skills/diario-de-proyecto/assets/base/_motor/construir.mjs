// Construye los diarios: node _motor/construir.mjs [slug …]   (sin argumentos, construye todos)
// Genera manual.html en la carpeta de cada documento y actualiza el catálogo (index.html).
import { copyFileSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { escribirCatalogo } from './catalogo.mjs';
import { DIARIOS, RAIZ, documentosEn, leerDiario } from './coleccion.mjs';
import { leerDocumento } from './conversion.mjs';
import { construirDiario, formulasDe } from './diario.mjs';
import { escribirCss } from './paleta.mjs';
import { componerFormulas } from './pandoc.mjs';
import { verificar } from './verificar.mjs';

const pedidos = process.argv.slice(2);
const todos = documentosEn(DIARIOS);
const esPlantilla = pedidos[0] === 'plantilla'; // vista previa de la plantilla en _plantilla/manual.html (no entra en el catálogo)
let fallos = 0;

try { escribirCss().forEach((a) => console.warn('⚠', a)); } catch (e) { console.error(`✗ ${e.message}`); process.exit(1); }

async function construir(slug) {
  const { def, avisos, fuente } = esPlantilla ? { def: await leerDiario(join(RAIZ, '_motor', 'plantilla', 'diario.mjs')), avisos: [] } : await leerDocumento(slug);
  const salida = slug === 'plantilla' ? join(RAIZ, '_plantilla') : join(DIARIOS, slug);
  mkdirSync(salida, { recursive: true });
  if (slug === 'plantilla') {
    const img = join(RAIZ, '_motor', 'plantilla', 'img');
    mkdirSync(join(salida, 'img'), { recursive: true });
    for (const f of readdirSync(img)) if (statSync(join(img, f)).isFile()) copyFileSync(join(img, f), join(salida, 'img', f));
  }
  const formulas = await componerFormulas(formulasDe(def)).catch((e) => { avisos.push(e.message); return new Map(); });
  const r = construirDiario(def, slug === 'plantilla' ? '..' : '../..', formulas);
  const v = r.errores.length ? { avisos: [], errores: [] } : verificar(r.html, salida);
  [...avisos, ...r.avisos, ...v.avisos].forEach((a) => console.warn('  ⚠', a));
  const errores = [...r.errores, ...v.errores];
  if (errores.length) throw new Error(errores.join('\n  ✗ '));
  writeFileSync(join(salida, 'manual.html'), r.html);
  console.log(`  ✓ ${salida.slice(RAIZ.length + 1).replaceAll('\\', '/')}/manual.html · ${r.hojas} hojas · ${(r.html.length / 1024).toFixed(0)} KB`);
  return { def, fuente };
}

const hechos = new Map();
for (const slug of esPlantilla ? ['plantilla'] : pedidos.length ? pedidos : todos) {
  console.log(`\n▸ ${slug}`);
  try { hechos.set(slug, await construir(slug)); } catch (e) { console.error(`  ✗ ${e.message}`); fallos++; }
}
if (esPlantilla) { console.log(fallos ? '\n✗ la plantilla tiene errores' : '\n✓ plantilla lista en _plantilla/manual.html'); process.exit(fallos ? 1 : 0); }

// El catálogo se regenera con TODOS los documentos que tienen lectura, no solo con los pedidos.
const { total, avisos } = await escribirCatalogo(hechos);
avisos.forEach((a) => console.warn('  ⚠', a));
console.log(`\n${fallos ? '✗' : '✓'} catálogo index.html (${total} documento${total === 1 ? '' : 's'})${fallos ? ` · ${fallos} con errores` : ''}`);
process.exit(fallos ? 1 : 0);
