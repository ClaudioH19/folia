// Crea un documento a partir de una plantilla: node scripts/nuevo.mjs <colección> <slug> [--como=diario|latex|word]
// Si la carpeta de la colección está vacía, instala en ella el motor, el lector y las reglas.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const como = args.find((a) => a.startsWith('--como='))?.slice(7) || 'diario';
const [destino, slug, ...resto] = args.filter((a) => !a.startsWith('--como='));
const reservados = ['assets', 'diarios', 'plantilla', 'con', 'nul', 'prn', 'aux'];
if (!destino || resto.length || !['diario', 'latex', 'word'].includes(como) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug || '') || reservados.includes(slug) || /^(com|lpt)[1-9]$/.test(slug)) {
  console.error('Uso: node scripts/nuevo.mjs <colección> <slug-en-minúsculas> [--como=diario|latex|word]');
  process.exit(2);
}
const base = fileURLToPath(new URL('../assets/base/', import.meta.url));
const raiz = resolve(destino);
const motor = join(raiz, '_motor');

async function crear() {
  if (existsSync(raiz) && readdirSync(raiz).length && !existsSync(join(motor, 'construir.mjs'))) {
    throw new Error('Elige una carpeta vacía o una colección de documentos existente.');
  }
  if (existsSync(join(raiz, 'diarios', slug)) || existsSync(join(raiz, slug))) {
    throw new Error('Ese documento ya existe. Edita su fuente o elige otro slug.');
  }
  mkdirSync(raiz, { recursive: true });
  if (!existsSync(motor)) {
    cpSync(join(base, '_motor'), motor, { recursive: true, force: false, errorOnExist: true });
    cpSync(join(base, 'assets'), join(raiz, 'assets'), { recursive: true, force: false, errorOnExist: true });
    const skillLocal = join(raiz, '.agents', 'skills', 'diario-de-proyecto');
    if (!existsSync(skillLocal)) cpSync(fileURLToPath(new URL('../', import.meta.url)), skillLocal, { recursive: true });
    for (const nombre of ['AGENTS.md', 'CLAUDE.md', 'README.md', '.gitignore', '.graphifyignore', '.obsidian', 'notas', 'docs']) {
      const origen = join(base, nombre);
      if (existsSync(origen)) cpSync(origen, join(raiz, nombre), { recursive: true, force: false });
    }
  }
  const diarios = join(raiz, 'diarios');
  mkdirSync(diarios, { recursive: true });
  if (como !== 'diario') {
    if (!existsSync(join(motor, 'conversion.mjs'))) throw new Error('El motor de esta colección es anterior a los documentos LaTeX y Word. Actualízalo o crea un diario.');
    const { importar } = await import(pathToFileURL(join(motor, 'conversion.mjs')).href);
    return (await importar(join(motor, 'plantilla', 'documento.tex'), slug, { como })).archivo;
  }
  const temporal = mkdtempSync(join(raiz, '.nuevo-'));
  try {
    for (const recurso of ['diario.mjs', 'img']) cpSync(join(motor, 'plantilla', recurso), join(temporal, recurso), { recursive: true });
    const fuente = join(temporal, 'diario.mjs');
    writeFileSync(fuente, readFileSync(fuente, 'utf8').replace("slug: 'plantilla'", `slug: '${slug}'`));
    renameSync(temporal, join(diarios, slug));
  } finally {
    rmSync(temporal, { recursive: true, force: true });
  }
  return join(diarios, slug, 'diario.mjs');
}

try {
  console.log(`Edita ${await crear()}`);
  console.log(`Desde ${raiz} ejecuta: node _motor/construir.mjs ${slug}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
