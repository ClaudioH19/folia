// Incorpora un archivo a la colección: node _motor/importar.mjs <archivo.docx|.tex|.md> <slug> [--como=diario|latex|word] [--reemplazar]
// Sin --como se crea un diario. Con --reemplazar se conserva el formato que ya tenía el documento.
import { FUENTES, NOMBRE, RAIZ, SLUG } from './coleccion.mjs';
import { importar } from './conversion.mjs';
import { reconstruir } from './catalogo.mjs';

const args = process.argv.slice(2), opciones = args.filter((a) => a.startsWith('--')), [archivo, slug, ...resto] = args.filter((a) => !a.startsWith('--'));
const como = opciones.find((o) => o.startsWith('--como='))?.slice(7);
if (!archivo || !SLUG.test(slug || '') || resto.length || (como !== undefined && !FUENTES[como]) || opciones.some((o) => o !== '--reemplazar' && !o.startsWith('--como='))) {
  console.error(`Uso: node _motor/importar.mjs <archivo.docx|.tex|.md> <slug-en-minúsculas> [--como=${Object.keys(FUENTES).join('|')}] [--reemplazar]`);
  process.exit(2);
}
try {
  const r = await importar(archivo, slug, { como, reemplazar: opciones.includes('--reemplazar') });
  r.avisos.forEach((a) => console.warn('  ⚠', a));
  console.log(`✓ Importado desde ${NOMBRE[r.de]} como ${NOMBRE[r.como]}. Edita ${r.archivo.slice(RAIZ.length + 1).replaceAll('\\', '/')}`);
  if (r.previo) console.log(`  Versión anterior: ${r.previo.slice(RAIZ.length + 1).replaceAll('\\', '/')}`);
  process.exitCode = reconstruir(slug);
} catch (e) { console.error(`✗ ${e.message}`); process.exit(1); }
