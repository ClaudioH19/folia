// Exporta documentos: node _motor/exportar.mjs <slug|todos> [pdf|word|latex|todo]…   (por defecto, todo)
// El resultado queda en diarios/<slug>/exportado/. La fuente no cambia.
import { escribirCatalogo } from './catalogo.mjs';
import { DIARIOS, NOMBRE, RAIZ, buscar, documentosEn } from './coleccion.mjs';
import { ENTREGAS, exportar } from './conversion.mjs';

const [slug, ...pedidos] = process.argv.slice(2);
const formatos = !pedidos.length || pedidos.includes('todo') ? ['word', 'latex', 'pdf'] : [...new Set(pedidos)];
if (!slug || !formatos.every((f) => ENTREGAS[f])) {
  console.error(`Uso: node _motor/exportar.mjs <slug|todos> [${Object.keys(ENTREGAS).join('|')}|todo]…`);
  process.exit(2);
}
let fallos = 0;
for (const s of slug === 'todos' ? documentosEn(DIARIOS) : [slug]) {
  console.log(`\n▸ ${s}`);
  for (const f of formatos) {
    try {
      const r = await exportar(buscar(s), f);
      r.avisos.forEach((a) => console.warn('  ⚠', a));
      console.log(`  ✓ ${NOMBRE[f]} · ${r.archivo.slice(RAIZ.length + 1).replaceAll('\\', '/')}`);
    } catch (e) { console.error(`  ✗ ${NOMBRE[f]}: ${e.message}`); fallos++; }
  }
}
await escribirCatalogo(); // anota qué descargas ya existen
process.exit(fallos ? 1 : 0);
