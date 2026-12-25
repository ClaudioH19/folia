// Puente con las herramientas externas (Pandoc y LaTeX) y utilidades para recorrer el árbol de un documento.
// Pandoc es el punto de encuentro: todo formato se lee a su árbol (AST) y todo formato se escribe desde él.
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const AYUDA = {
  pandoc: 'Falta Pandoc, que lee y escribe Word y LaTeX. Instálalo con «winget install JohnMacFarlane.Pandoc» o desde https://pandoc.org/installing.html y abre una terminal nueva.',
};

export function ejecutar(cmd, args, { entrada, cwd, env, ms = 180_000 } = {}) {
  return new Promise((bien, mal) => {
    const p = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, windowsHide: true, timeout: ms });
    const salida = [], error = [];
    p.stdout.on('data', (x) => salida.push(x));
    p.stderr.on('data', (x) => error.push(x));
    p.on('error', (e) => mal(e.code === 'ENOENT' ? Object.assign(new Error(AYUDA[cmd] || `No se encontró el programa «${cmd}».`), { falta: cmd }) : e));
    p.on('close', (codigo, senal) => bien({ codigo, senal, salida: Buffer.concat(salida).toString('utf8'), error: Buffer.concat(error).toString('utf8') }));
    p.stdin.on('error', () => {}); // el proceso puede terminar sin leer toda la entrada
    p.stdin.end(entrada);
  });
}

export async function conCarpetaTemporal(tarea) {
  const dir = await mkdtemp(join(tmpdir(), 'folia-'));
  try { return await tarea(dir); }
  finally { await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
}

// Órdenes de composición que Pandoc omite sin que se pierda contenido.
const SOLO_FORMATO = /^\\(begin|end)\{[^}]*\}$|^\\(maketitle|tableofcontents|listof\w+|centering|raggedright|noindent|(new|clear|clearplain)page|(small|med|big)skip|pagebreak|linebreak|(v|h)space|vfill|hfill|small|footnotesize|normalsize|large|Large|setlength|setcounter|addtocounter|pagestyle|thispagestyle|pagenumbering|usepackage|RequirePackage|documentclass|hypersetup|geometry|bibliographystyle|addcontentsline|appendix|(top|mid|bottom)rule|noalign|endhead|endfoot|endlastfoot|endfirsthead|protect|phantomsection|label|def|let|marca|institucion|frontmatter|mainmatter|backmatter|definecolor|color|onehalfspacing|doublespacing|singlespacing|sloppy|selectlanguage|graphicspath|fontsize|selectfont|par|relax|tightlist|arraybackslash|linewidth|textwidth|tabcolsep|strut|arraystretch|renewcommand|hline|cline|cmidrule|makeatletter|makeatother)\b/;
function perdidas(log) {
  const avisos = [];
  for (const m of log) {
    if (m.type === 'SkippedContent') {
      const c = String(m.contents || '').trim();
      if (/^\\[A-Za-z]+\s+[-+]?[.,]?\d/.test(c)) avisos.push(`se omitió una cifra${m.line ? ` cerca de la línea ${m.line}` : ''}: ${c}`);
      else if (c && !SOLO_FORMATO.test(c)) avisos.push(`no tiene equivalente y se omite${m.line ? ` (línea ${m.line})` : ''}: ${c.replace(/\s+/g, ' ').slice(0, 90)}`);
    } else if (m.verbosity === 'WARNING' && !/^(NoTitleElement|NoLangSpecified)$/.test(m.type)) avisos.push(m.pretty || m.message || m.type);
  }
  return [...new Set(avisos)];
}

// Ejecuta Pandoc y devuelve { salida, avisos }. Nada se pierde en silencio: lo omitido vuelve como aviso.
export async function pandoc(args, { entrada, cwd } = {}) {
  return conCarpetaTemporal(async (dir) => {
    const registro = join(dir, 'registro.json');
    const r = await ejecutar('pandoc', [...args, `--log=${registro}`], { entrada, cwd });
    if (r.codigo !== 0) throw new Error(`Pandoc no pudo procesar el documento: ${r.error.trim() || `código ${r.codigo}`}`);
    let log = [];
    try { log = JSON.parse(await readFile(registro, 'utf8')); } catch { /* sin mensajes */ }
    return { salida: r.salida, avisos: perdidas(log) };
  });
}

// Lee un documento a su árbol. «formato» es el nombre del lector de Pandoc.
export async function leerArbol(formato, { archivo, entrada, cwd, args = [] }) {
  const r = await pandoc(['-f', formato, '-t', 'json', ...args, ...(archivo ? [archivo] : [])], { entrada, cwd });
  return { arbol: JSON.parse(r.salida), avisos: r.avisos };
}

// Convierte fórmulas LaTeX en MathML, que el navegador compone sin conexión.
// claves: 'I' + expresión (en línea) o 'D' + expresión (destacada).
export async function componerFormulas(claves) {
  const salida = new Map();
  if (!claves.length) return salida;
  const { arbol } = await leerArbol('markdown', { entrada: 'x' });
  arbol.blocks = claves.map((k) => bloque('Para', [{ t: 'Math', c: [{ t: k[0] === 'D' ? 'DisplayMath' : 'InlineMath' }, k.slice(1)] }]));
  const { salida: html } = await pandoc(['-f', 'json', '-t', 'html', '--mathml', '--wrap=none'], { entrada: JSON.stringify(arbol) });
  const partes = html.split(/<\/p>/).map((x) => x.replace(/^\s*<p>/, '').trim());
  claves.forEach((k, i) => { if (/^<math/.test(partes[i] || '')) salida.set(k, partes[i]); });
  return salida;
}

// ───── el árbol ─────
export const bloque = (t, c) => (c === undefined ? { t } : { t, c });
export const crudo = (formato, texto) => bloque('RawBlock', [formato, texto]);
export const palabras = (texto) => String(texto).split(/( )/).filter(Boolean).map((x) => (x === ' ' ? { t: 'Space' } : { t: 'Str', c: x }));
export const clave = (attr, ...nombres) => { for (const n of nombres) { const x = attr[2].find(([k]) => k === n || k === `data-${n}`); if (x) return x[1]; } return ''; };

// Texto plano de cualquier trozo del árbol.
export function texto(x) {
  if (Array.isArray(x)) return x.map(texto).join('');
  if (!x || typeof x !== 'object') return '';
  switch (x.t) {
    case 'Str': return x.c;
    case 'Space': case 'SoftBreak': case 'LineBreak': return ' ';
    case 'Code': case 'Math': case 'CodeBlock': case 'RawInline': case 'RawBlock': return x.c[1];
    case 'Note': return '';
    case 'Quoted': return `“${texto(x.c[1])}”`;
    case 'Link': case 'Span': case 'Cite': case 'Div': case 'Image': return texto(x.c[1]);
    case 'Header': return texto(x.c[2]);
    case 'Para': case 'Plain': case 'BlockQuote': case 'BulletList': return `${texto(x.c)} `;
    case 'OrderedList': return `${texto(x.c[1])} `;
    case 'Table': return celdas(x).map((f) => f.map((c) => texto(c.bloques)).join(' ')).join(' ');
    default: return Array.isArray(x.c) ? texto(x.c.filter((y) => y && typeof y === 'object')) : '';
  }
}

// Filas de una tabla, encabezado incluido. Cada celda: { bloques, filas, columnas } con lo que abarca.
export function celdas(tabla) {
  const [, , , cab, cuerpos, pie] = tabla.c;
  const fila = (f) => f[1].map((c) => ({ filas: c[2], columnas: c[3], bloques: c[4] }));
  return [...cab[1].map(fila), ...cuerpos.flatMap((b) => [...b[2].map(fila), ...b[3].map(fila)]), ...pie[1].map(fila)];
}

// Recorre todos los nodos en orden y llama a visitar(nodo).
export function recorrer(x, visitar) {
  if (Array.isArray(x)) { x.forEach((y) => recorrer(y, visitar)); return; }
  if (!x || typeof x !== 'object') return;
  if (x.t) visitar(x);
  recorrer(x.c, visitar);
}

// Reemplaza bloques a cualquier profundidad. cambiar(bloque) devuelve un bloque, varios o undefined para dejarlo igual.
export function transformar(x, cambiar) {
  if (Array.isArray(x)) {
    return x.flatMap((y) => {
      if (!y || typeof y !== 'object' || Array.isArray(y) || !y.t) return [transformar(y, cambiar)];
      const hijo = 'c' in y ? { ...y, c: transformar(y.c, cambiar) } : y;
      const r = cambiar(hijo);
      return r === undefined ? [hijo] : r;
    });
  }
  return x;
}
