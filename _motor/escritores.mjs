// Escribe el árbol de un documento como LaTeX o Word y compila LaTeX a PDF.
// Los recuadros con nombre son entornos en LaTeX y estilos de párrafo en Word.
import { copyFile, readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bloque, celdas, clave, conCarpetaTemporal, crudo, ejecutar, palabras, pandoc, recorrer, texto, transformar } from './pandoc.mjs';
import { coloresDescarga, latex as coloresLatex, leerPaletas } from './paleta.mjs';
import { abrir, comprimir } from './zip.mjs';

export const ESTILOS = join(dirname(fileURLToPath(import.meta.url)), 'estilos');
// clase del recuadro → nombre del estilo en Word
export const RECUADROS = {
  aviso: 'Aviso', precaucion: 'Precaución', alerta: 'Alerta', nota: 'Nota al margen', entradilla: 'Entradilla',
  comprobacion: 'Comprobación', contexto: 'Contexto', leyenda: 'Leyenda', cierre: 'Cierre',
};
export const TITULO_CODIGO = 'Título de código', SIN_NUMERO = 'Título sin número';
export const ROTULOS = ['aviso', 'precaucion', 'alerta'];

const atributos = (t, extra = {}) => ['', [], Object.entries({ 'custom-style': t, ...extra })];
const estilo = (nombre, bloques) => bloque('Div', [atributos(nombre), bloques]);
const latex = (t) => crudo('latex', t);
const tex = (t) => String(t).replace(/[\\{}$&#%_^~]/g, (c) => ({ '\\': '\\textbackslash{}', '^': '\\textasciicircum{}', '~': '\\textasciitilde{}' }[c] || `\\${c}`));

// Reparte el ancho de una tabla según su contenido. Las tablas cortas conservan su ancho natural.
function repartirAnchos(t) {
  if (t.c[2].some((c) => c[1].t === 'ColWidth')) return;
  const filas = celdas(t).map((f) => f.map((c) => texto(c.bloques).trim()));
  const n = t.c[2].length, largo = Array.from({ length: n }, (_, i) => Math.max(1, ...filas.map((f) => (f[i] || '').length)));
  if (largo.reduce((a, b) => a + b, 0) <= 70) return;
  const palabra = Array.from({ length: n }, (_, i) => Math.max(1, ...filas.flatMap((f) => (f[i] || '').split(/[ \n]+/).map((w) => w.length))));
  // Ninguna columna baja de lo que mide su palabra más larga. El resto se reparte según el largo del texto. Una línea tiene unos 84 caracteres.
  const minimo = palabra.map((p) => (Math.min(p, 28) + 3) / 84), peso = largo.map((l) => Math.min(l, 60));
  const libre = Math.max(0, 1 - minimo.reduce((a, b) => a + b, 0)), falta = peso.map((p, i) => Math.max(0, p / 84 - minimo[i])), total = falta.reduce((a, b) => a + b, 0) || 1;
  const ancho = minimo.map((m, i) => m + (libre * falta[i]) / total), suma = ancho.reduce((a, b) => a + b, 0);
  t.c[2] = t.c[2].map((c, i) => [c[0], { t: 'ColWidth', c: Math.floor((ancho[i] / Math.max(1, suma)) * 1000) / 1000 }]);
}

const parrafoSimple = (b) => b.t === 'Para' || b.t === 'Plain';
const imagenDe = (figura) => { let img = null; transformar(figura.c[2], (b) => { if (b.t === 'Image' && !img) img = b; }); return img; };

function prepararLatex(bloques) {
  const NUMERO = /(?:\s*\\q?quad)+\s*\(([\w.]+)\)/, numeros = [], figuras = new Map(), ecuaciones = new Map();
  recorrer(bloques, (n) => {
    if (n.t === 'Math' && n.c[0].t === 'DisplayMath') numeros.push(...[...n.c[1].matchAll(new RegExp(NUMERO, 'g'))].map((m) => ({ n: m[1], ultimo: m.index + m[0].length === n.c[1].length })));
    if (n.t === 'Figure' && n.c[1][1]?.length) figuras.set(n.c[0][0] || figuras.size, String(figuras.size + 1));
  });
  // Si los números son correlativos, los pone LaTeX: así siguen bien al añadir otra ecuación.
  const automatico = numeros.every((x, i) => x.ultimo && x.n === String(i + 1));
  recorrer(bloques, (n) => {
    if (n.t !== 'Para') return;
    const visibles = n.c.filter((x) => !(x.t === 'Span' && x.c[0][0] && !x.c[1].length)), [mate] = visibles, num = visibles.length === 1 && mate.t === 'Math' && mate.c[0].t === 'DisplayMath' && mate.c[1].match(NUMERO);
    if (!num || num.index + num[0].length !== mate.c[1].length) return;
    const ids = n.c.filter((x) => x !== mate).map((x) => x.c[0][0]);
    ids.forEach((id) => ecuaciones.set(id, num[1]));
    n.t = 'RawBlock';
    n.c = ['latex', `\\begin{equation}${ids.map((id) => `\\label{${id}}`).join('')}\n${mate.c[1].slice(0, num.index)}${automatico ? '' : ` \\tag{${num[1]}}`}\n\\end{equation}`];
  });
  recorrer(bloques, (n) => { if (n.t === 'Math' && n.c[0].t === 'DisplayMath') n.c[1] = n.c[1].replace(new RegExp(`${NUMERO.source}$`), ' \\tag{$1}'); });
  // Una cita que muestra el número de una figura o ecuación también lo toma de LaTeX.
  recorrer(bloques, (n) => {
    if (n.t !== 'Link' || !n.c[2][0].startsWith('#')) return;
    const id = n.c[2][0].slice(1), visto = texto(n.c[1]).trim();
    const orden = figuras.get(id) === visto ? 'ref' : ecuaciones.has(id) && ecuaciones.get(id) === visto ? 'ref' : ecuaciones.has(id) && visto === `(${ecuaciones.get(id)})` ? 'eqref' : '';
    if (orden) { n.t = 'RawInline'; n.c = ['latex', `\\${orden}{${id}}`]; }
  });
  return transformar(bloques, (b) => {
    if (b.t === 'Table') {
      repartirAnchos(b);
      celdas(b).flat().forEach(({ bloques: x }) => { if (x.length > 1 && x.every(parrafoSimple)) x.splice(0, x.length, bloque('Plain', x.flatMap((y, i) => [...(i ? [{ t: 'LineBreak' }] : []), ...y.c]))); });
      // Con \\ dentro de una celda, Pandoc escribe un minipage que él mismo no sabe volver a leer. \newline sí vuelve.
      recorrer(b.c.slice(3), (n) => { if (n.t === 'LineBreak') { n.t = 'RawInline'; n.c = ['latex', '\\newline{}']; } });
    }
    if (b.t === 'Div') {
      const clase = b.c[0][1].find((c) => RECUADROS[c]);
      if (clase) return [latex(`\\begin{${clase}}`), ...b.c[1], latex(`\\end{${clase}}`)];
    }
    if (b.t === 'CodeBlock' && !b.c[1].includes('\\end{Verbatim}')) {
      const titulo = clave(b.c[0], 'titulo', 'label', 'title');
      return [latex(`\\begin{Verbatim}${titulo ? `[label={${tex(titulo)}}]` : ''}\n${b.c[1]}\n\\end{Verbatim}`)];
    }
    if (b.t === 'Figure') {
      const img = imagenDe(b);
      if (!img || b.c[2].length > 1) return undefined;
      const ancho = clave(img.c[0], 'width'), alt = texto(img.c[1]).trim(), pie = b.c[1][1]?.[0]?.c;
      // Un ancho absoluto se respeta mientras quepa: \\pandocbounded lo reduce si supera la página.
      const proporcion = /%$/.test(ancho), medida = proporcion ? `width=${Number.parseFloat(ancho) / 100}\\linewidth` : /^[\d.]+(in|cm|mm|pt)$/.test(ancho) ? `width=${ancho}` : /^[\d.]+(px)?$/.test(ancho) ? `width=${(Number.parseFloat(ancho) / 96).toFixed(2)}in` : '';
      const incluir = `\\includegraphics[${[medida, alt && `alt={${tex(alt)}}`].filter(Boolean).join(',')}]{${img.c[2][0]}}`;
      return [
        latex(`\\begin{figure}[H]\n\\centering\n${proporcion ? incluir : `\\pandocbounded{${incluir}}`}`),
        ...(pie?.length ? [bloque('Plain', [{ t: 'RawInline', c: ['latex', '\\caption{'] }, ...pie, { t: 'RawInline', c: ['latex', `}${b.c[0][0] ? `\\label{${b.c[0][0]}}` : ''}`] }])] : []),
        latex('\\end{figure}'),
      ];
    }
    return undefined;
  });
}

const xml = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Índice de Word: un campo TOC ya relleno. Al actualizarlo (F9) Word añade los números de página.
function indiceWord(bloques) {
  const parrafo = (est, runs) => `<w:p><w:pPr><w:pStyle w:val="${est}"/></w:pPr>${runs}</w:p>`;
  const campo = (tipo) => `<w:r><w:fldChar w:fldCharType="${tipo}"/></w:r>`;
  const entradas = bloques.filter((b) => b.t === 'Header' && b.c[0] <= 2);
  if (!entradas.length) return [];
  const inicio = `${campo('begin')}<w:r><w:instrText xml:space="preserve"> TOC \\o "1-2" \\h \\z \\u </w:instrText></w:r>${campo('separate')}`;
  const filas = entradas.map((h, i) => {
    const run = `<w:r><w:t xml:space="preserve">${xml(texto(h).trim())}</w:t></w:r>`, id = h.c[1][0];
    const enlace = /^\p{L}[\p{L}\p{N}_:.-]{0,39}$/u.test(id) ? `<w:hyperlink w:anchor="${id}">${run}</w:hyperlink>` : run;
    return parrafo(`TOC${h.c[0]}`, (i ? '' : inicio) + enlace + (i === entradas.length - 1 ? campo('end') : ''));
  });
  return [crudo('openxml', `${parrafo('TOCHeading', '<w:r><w:t>Índice</w:t></w:r>')}${filas.join('')}<w:p><w:r><w:br w:type="page"/></w:r></w:p>`)];
}

// Word pega una tabla o un recuadro con borde a lo que sigue. Un párrafo vacío mínimo los separa.
const AIRE = crudo('openxml', '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="160" w:lineRule="exact"/></w:pPr></w:p>');

function prepararWord(bloques) {
  const cuerpo = transformar(bloques, (b) => {
    if (b.t === 'Table') { repartirAnchos(b); return [b, AIRE]; }
    // El segundo párrafo de un elemento de lista se escribe como salto de línea: Word lo leería como otra lista.
    if (b.t === 'BulletList' || b.t === 'OrderedList') {
      const items = b.t === 'BulletList' ? b.c : b.c[1];
      items.forEach((x, i) => { if (x.length > 1 && x.every(parrafoSimple)) items[i] = [{ ...x[0], c: x.flatMap((y, k) => [...(k ? [{ t: 'LineBreak' }] : []), ...y.c]) }]; });
      return undefined;
    }
    if (b.t === 'Div') {
      const clase = b.c[0][1].find((c) => RECUADROS[c]);
      if (!clase) return undefined;
      let dentro = b.c[1];
      if (ROTULOS.includes(clase)) {
        const rotulo = [{ t: 'Strong', c: palabras(`${RECUADROS[clase]}.`) }, { t: 'Space' }];
        dentro = ['Para', 'Plain'].includes(dentro[0]?.t) ? [bloque('Para', [...rotulo, ...dentro[0].c]), ...dentro.slice(1)] : [bloque('Para', rotulo), ...dentro];
      }
      if (clase === 'comprobacion') {
        dentro = dentro.flatMap((x) => (x.t === 'BulletList' ? x.c.map((item) => bloque('Para', [{ t: 'Str', c: '☐' }, { t: 'Space' }, ...item.flatMap((y, i) => [...(i ? [{ t: 'LineBreak' }] : []), ...(Array.isArray(y.c) ? y.c : [])])])) : [x]));
      }
      return clase === 'comprobacion' ? [estilo(RECUADROS[clase], dentro), AIRE] : [estilo(RECUADROS[clase], dentro)];
    }
    if (b.t === 'CodeBlock') {
      const titulo = clave(b.c[0], 'titulo', 'label', 'title');
      return titulo ? [estilo(TITULO_CODIGO, [bloque('Para', palabras(titulo))]), bloque('CodeBlock', [['', [], []], b.c[1]])] : undefined;
    }
    return undefined;
  });
  const titulos = cuerpo.map((b) => (b.t === 'Header' && b.c[1][1].includes('unnumbered') ? estilo(SIN_NUMERO, [bloque('Para', [{ t: 'Span', c: [[b.c[1][0], [], []], b.c[2]] }])]) : b));
  return [...indiceWord(cuerpo), ...titulos];
}

// Lo que el formato de destino no puede representar se conserva como código y se avisa.
function rescatarCrudos(bloques, formato, avisos) {
  return transformar(bloques, (b) => {
    if (b.t !== 'RawBlock' || b.c[0] === formato) return undefined;
    avisos.push(`un fragmento de ${b.c[0]} no tiene equivalente y queda como código: ${b.c[1].replace(/\s+/g, ' ').slice(0, 80)}`);
    return [bloque('CodeBlock', [['', [], [['titulo', `Fragmento de ${b.c[0]}`]]], b.c[1]])];
  });
}

// Escribe el árbol en destino. Devuelve los avisos de lo que no se pudo representar.
export async function escribirLatex(arbol, destino, cwd) {
  const avisos = [];
  const blocks = prepararLatex(rescatarCrudos(arbol.blocks, 'latex', avisos));
  const r = await pandoc(['-f', 'json', '-t', 'latex', '--wrap=preserve', '--template', join(ESTILOS, 'documento.latex'), '-o', destino], { entrada: JSON.stringify({ ...arbol, blocks }), cwd });
  return [...avisos, ...r.avisos];
}

export async function escribirWord(arbol, destino, cwd) {
  const avisos = [];
  const blocks = prepararWord(rescatarCrudos(arbol.blocks, 'openxml', avisos));
  const r = await pandoc(['-f', 'json', '-t', 'docx+native_numbering', '--reference-doc', join(ESTILOS, 'referencia.docx'), '--default-image-extension=png', '-o', destino], { entrada: JSON.stringify({ ...arbol, blocks }), cwd });
  await terminarWord(destino);
  return [...avisos, ...r.avisos];
}
// Color escrito en referencia.docx → color de la paleta.
const COLOR_WORD = {
  '1D2321': 'texto', '0F4761': 'titulo', 272727: 'texto2', 595959: 'gris', '5D6662': 'gris', '1F4D3F': 'acento', '8A5A00': 'precaucion', '8C2F22': 'alerta',
  C9D0CC: 'linea', D3D9D6: 'linea', F3F6F4: 'suave', FBF6EA: 'suave-precaucion', FBF1EF: 'suave-alerta',
};
async function terminarWord(docx) {
  const partes = abrir(await readFile(docx)), c = coloresDescarga(), hex = (k) => c[k].slice(1).toUpperCase();
  const editar = (nombre, cambio) => { const p = partes.find((x) => x.nombre === nombre); if (p) p.datos = Buffer.from(cambio(p.datos.toString('utf8')), 'utf8'); };
  const conHoja = leerPaletas().hojaEnDescargas !== false;
  editar('word/document.xml', (t) => tablasEnteras(conHoja ? t.replace(/(<w:document\b[^>]*>)/, `$1<w:background w:color="${hex('papel')}"/>`) : t));
  if (conHoja) editar('word/settings.xml', (t) => t.replace(/<w:displayBackgroundShape\b[^>]*\/>/, '').replace(/(<w:zoom\b[^>]*\/>)/, '$1<w:displayBackgroundShape/>'));
  // El color de tema mandaría sobre el de la paleta, así que se retira.
  editar('word/styles.xml', (t) => t.replace(/<w:style\b[\s\S]*?<\/w:style>/g, (estilo) => {
    const esTitulo = /w:styleId="(Heading\d|Title|TOCHeading)"/.test(estilo);
    return estilo.replace(/(w:color w:val|w:color|w:fill)="([0-9A-F]{6})"(?: w:theme(?:Color|Tint|Shade)="[^"]*")*/g, (todo, atributo, valor) => (COLOR_WORD[valor] ? `${atributo}="${hex(esTitulo && valor === '1D2321' ? 'titulo' : COLOR_WORD[valor])}"` : todo));
  }));
  await writeFile(docx, comprimir(partes));
}
// En Word, una fila no se parte entre dos páginas y el encabezado no queda solo al pie.
function tablasEnteras(xml) {
  return xml.replace(/<w:tr>(<w:trPr>)?/g, (_, propias) => `<w:tr><w:trPr><w:cantSplit/>${propias ? '' : '</w:trPr>'}`)
    .replace(/<w:tr><w:trPr><w:cantSplit\/><w:tblHeader[\s\S]*?<\/w:tr>/g, (fila) => fila.replace(/(<w:pStyle [^>]*>)/g, '$1<w:keepNext/>'));
}

// Compila un .tex a PDF. Respeta «% !TEX program = …». Sin esa línea usa LuaLaTeX con la clase folia o fontspec y pdfLaTeX en el resto.
export async function compilar(archivo, destino) {
  const fuente = await readFile(archivo, 'utf8');
  const pedido = fuente.match(/^%\s*!TEX\s+(?:TS-)?program\s*=\s*(pdflatex|xelatex|lualatex)/im)?.[1].toLowerCase();
  const motor = pedido || (/\\documentclass(\[[^\]]*\])?\{folia\}|\{fontspec\}|\{unicode-math\}/.test(fuente) ? 'lualatex' : 'pdflatex');
  const cwd = dirname(archivo);
  return conCarpetaTemporal(async (dir) => {
    // Un folia-colores.tex junto al documento tiene prioridad sobre la paleta de la colección.
    await writeFile(join(dir, COLORES_TEX), coloresLatex());
    const env = { TEXINPUTS: ['.', dir, ESTILOS, ''].join(delimiter) };
    const comunes = ['-interaction=nonstopmode', '-halt-on-error', '-file-line-error', '-no-shell-escape'];
    const nombre = archivo.slice(cwd.length + 1);
    const correr = (cmd, args) => ejecutar(cmd, args, { cwd, env, ms: 300_000 }).catch((e) => { if (e.falta) return null; throw e; });
    // latexmk repite las pasadas necesarias y resuelve la bibliografía.
    let r = await correr('latexmk', [{ pdflatex: '-pdf', xelatex: '-pdfxe', lualatex: '-pdflua' }[motor], '-norc', ...comunes, `-outdir=${dir}`, nombre]);
    if (!r) for (let i = 0; i < 3; i++) { r = await correr(motor, [...comunes, `-output-directory=${dir}`, nombre]); if (!r || r.codigo !== 0) break; }
    if (!r) throw new Error('Para crear el PDF hace falta LaTeX. Instala TeX Live (https://tug.org/texlive) o MiKTeX (https://miktex.org). También puedes exportar a LaTeX y compilar en Overleaf.');
    const base = join(dir, nombre.replace(/\.tex$/i, ''));
    const registro = existsSync(`${base}.log`) ? await readFile(`${base}.log`, 'utf8') : r.salida + r.error;
    if (r.codigo !== 0 || !existsSync(`${base}.pdf`)) {
      const motivo = registro.split(/\r?\n/).filter((l) => /^(!|.*:\d+: )/.test(l)).slice(0, 4).join('\n') || (r.error || r.salida).trim().split(/\r?\n/).slice(-6).join('\n');
      throw new Error(`LaTeX no pudo crear el PDF:\n${motivo}`);
    }
    await copyFile(`${base}.pdf`, destino);
    const signos = new Set([...registro.matchAll(/Missing character: There is no (\S+)/g)].map((m) => m[1]));
    const citas = new Set([...registro.matchAll(/(?:Reference|Citation) [`']([^']+)' .*undefined/g)].map((m) => m[1]));
    return [
      ...(signos.size ? [`la tipografía no tiene estos signos y faltan en el PDF: ${[...signos].join(' ')}`] : []),
      ...(citas.size ? [`referencias sin destino: ${[...citas].join(', ')}`] : []),
    ];
  });
}

export const archivosDeEstilo = async () => (await readdir(ESTILOS)).filter((f) => f.endsWith('.cls'));
export const COLORES_TEX = 'folia-colores.tex';
