// Cambia el formato en que está escrito un documento: node _motor/convertir.mjs <slug> <diario|latex|word>
// La fuente anterior se guarda en diarios/<slug>/anteriores/.
import { FUENTES, NOMBRE, RAIZ } from './coleccion.mjs';
import { convertir } from './conversion.mjs';
import { reconstruir } from './catalogo.mjs';

const [slug, formato, ...resto] = process.argv.slice(2);
if (!slug || !FUENTES[formato] || resto.length) {
  console.error(`Uso: node _motor/convertir.mjs <slug> <${Object.keys(FUENTES).join('|')}>`);
  process.exit(2);
}
try {
  const corta = (r) => r.slice(RAIZ.length + 1).replaceAll('\\', '/');
  const r = await convertir(slug, formato);
  r.avisos.forEach((a) => console.warn('  ⚠', a));
  console.log(`✓ «${slug}» pasó de ${NOMBRE[r.de]} a ${NOMBRE[formato]}. Edita ${corta(r.archivo)}`);
  console.log(`  Versión anterior: ${corta(r.previo)}`);
  process.exitCode = reconstruir(slug);
} catch (e) { console.error(`✗ ${e.message}`); process.exit(1); }
