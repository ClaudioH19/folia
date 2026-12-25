// Lee un .tex con Pandoc sin perder texto. Pandoc confunde algunas construcciones corrientes:
//   · «\noindent 24 personas» → omite el 24, porque lo toma como argumento de la orden
//   · un salto \\ dentro de un minipage o de \makecell en una tabla → vacía o parte la celda
// Antes de leer se escriben de la forma equivalente que sí entiende. El archivo original no cambia.
import { existsSync, readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { clave, leerArbol, recorrer, texto } from './pandoc.mjs';

const PROTEGIDO = /\\begin\{(verbatim|Verbatim|BVerbatim|lstlisting|minted|alltt|comment)\*?\}[\s\S]*?\\end\{\1\*?\}|\\(?:verb|lstinline)\*?([^\sA-Za-z{[])[^\n]*?\2|(?<!\\)%[^\n]*/g;
const SIN_ARGUMENTO = 'noindent|indent|centering|raggedleft|raggedright|justifying|ttfamily|sffamily|rmfamily|bfseries|mdseries|itshape|slshape|scshape|upshape|normalfont|tiny|scriptsize|footnotesize|small|normalsize|large|Large|LARGE|huge|Huge|selectfont|relax|arraybackslash|smallskip|medskip|bigskip|smallbreak|medbreak|bigbreak|newpage|clearpage|cleardoublepage|protect|leavevmode|null|quad|qquad|enspace|thinspace|strut|hfill|vfill|hline|toprule|midrule|bottomrule|endhead|endfirsthead|endfoot|endlastfoot|sloppy|fussy|onehalfspacing|doublespacing|singlespacing|appendix|frontmatter|mainmatter|backmatter|allowbreak|nobreak|unskip|ignorespaces|flushleft|flushright|maketitle|tableofcontents|listoffigures|listoftables';
const ANTE_CIFRA = new RegExp(`\\\\(${SIN_ARGUMENTO})(?=\\s*[-+]?[.,]?\\d)`, 'g');
const SALTO = /\\\\(\[[^\]]*\]|\*)?/g;

export const sinComentarios = (t) => t.replace(/(^|[^\\])%.*$/gm, '$1');

// Junta el documento con sus \input e \include.
function reunir(archivo, base, vistos = new Set()) {
  vistos.add(archivo);
  return readFileSync(archivo, 'utf8').replace(/^\uFEFF/, '').replace(/^([^%\n]*?)\\(?:input|include)\s*\{([^}]+)\}/gm, (todo, antes, nombre) => {
    const f = [`${nombre.trim()}.tex`, nombre.trim()].map((n) => resolve(base, n)).find((r) => existsSync(r) && /\.tex$/i.test(r));
    return f && !vistos.has(f) ? `${antes}${reunir(f, base, new Set(vistos))}` : todo;
  });
}

// Aplica cambiar() al argumento {…} de una orden, aunque lleve llaves dentro.
function enArgumento(t, orden, cambiar) {
  let o = '', desde = 0;
  for (const m of t.matchAll(orden)) {
    const abre = m.index + m[0].length;
    if (m.index < desde) continue;
    let i = abre, hondo = 1;
    for (; i < t.length && hondo; i++) if (t[i] === '\\') i += 1; else if (t[i] === '{') hondo += 1; else if (t[i] === '}') hondo -= 1;
    if (hondo) break;
    o += t.slice(desde, m.index) + cambiar(t.slice(abre, i - 1)); desde = i;
  }
  return o + t.slice(desde);
}

// Los adornos de columna, >{\\raggedright}, vacían las celdas combinadas. Se quitan salvo los que ponen la columna en fórmula.
function columnasSimples(tabla) {
  const grupo = String.raw`\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}`;
  const inicio = new RegExp(String.raw`^\\begin\{[^}]*\}(?:\s*\[[^\]]*\])?(?:\s*${grupo}){1,2}`);
  return tabla.replace(inicio, (cab) => cab.replace(new RegExp(`[<>]${grupo}`, 'g'), (x) => (x.includes('$') ? x : '')));
}

// Un longtable repite cabecera y pie en cada página. Aquí queda la cabecera una vez y el último pie, si dice algo, al final.
function sinRepetidos(tabla) {
  if (!/^\\begin\{longtable\}/.test(tabla)) return tabla;
  let ultimo = '';
  const o = tabla.replace(/(\\endfirsthead)[\s\S]*?\\endhead\b/, '\\endhead').replace(/(\\end(?:first)?head\b)([\s\S]*)\\end(last)?foot\b/, (_, cab, pies, fin) => {
    ultimo = fin ? pies.split(/\\endfoot\b/).at(-1).replace(/\\(top|mid|bottom)rule|\\hline|\\noalign\{[^}]*\}/g, '').trim() : '';
    return cab;
  });
  return ultimo ? o.replace(/\\end\{longtable\}$/, () => `${ultimo}\n\\end{longtable}`) : o;
}

export function preparar(t) {
  const aparte = [];
  let r = t.replace(PROTEGIDO, (x) => `\uE000${aparte.push(x) - 1}\uE001`);
  r = enArgumento(r, /\\(?:makecell|shortstack|thead)\s*(?:\[[^\]]*\])?\{/g, (x) => x.replace(SALTO, '\\newline{}'));
  r = r.replace(/\\begin\{(tabular\*?|tabularx|tabulary|longtable|tblr)\}[\s\S]*?\\end\{\1\}/g, (tabla) => columnasSimples(sinRepetidos(tabla))
    .replace(/\\begin\{minipage\}[\s\S]*?\\end\{minipage\}/g, (celda) => celda.replace(SALTO, '\\newline{}'))
    .replace(/\\(cmidrule|cline)\s*(\[[^\]]*\]|\([^)]*\))*\{[^}]*\}|\\addlinespace(\[[^\]]*\])?|\\noalign\s*\{[^}]*\}|\\arraybackslash\b/g, ''));
  r = r.replace(/(\\multirow)(?:\[[^\]]*\])?(\{[^}]*\})(?:\[[^\]]*\])?(?:\{[^}]*\}|\*)/g, '$1$2{*}'); // Pandoc solo entiende el ancho natural
  r = r.replace(ANTE_CIFRA, '\\$1{}');
  return r.replace(/\uE000(\d+)\uE001/g, (_, i) => aparte[i]);
}

// Las ecuaciones numeradas llevan su número al final, «\\qquad (3)», y las citas a ellas lo muestran.
function numerarEcuaciones(arbol) {
  const numeros = new Map();
  let n = 0;
  const limpiar = (tex) => {
    const ids = [], entorno = tex.match(/^\s*\\begin\{(equation|align|gather|multline|eqnarray)(\*?)\}([\s\S]*)\\end\{\1\2\}\s*$/);
    let cuerpo = entorno ? entorno[3] : tex, propio = '';
    const filas = entorno && /align|gather|eqnarray/.test(entorno[1]) ? cuerpo.split(/\\\\(?:\[[^\]]*\])?/) : [cuerpo];
    filas.forEach((f, i) => {
      const tag = f.match(/\\tag\*?\{([^}]*)\}/)?.[1];
      if (!tag && (!entorno || entorno[2] || !f.trim() || /\\(nonumber|notag)\b/.test(f))) { filas[i] = f.replace(/\\(nonumber|notag)\b/g, ''); return; }
      const num = tag || String(n += 1);
      for (const m of f.matchAll(/\\label\{([^}]*)\}/g)) { numeros.set(m[1], num); ids.push(m[1]); }
      filas[i] = f.replace(/\\(label|tag\*?)\{[^}]*\}/g, '').trim();
      if (filas.length > 1) filas[i] += ` \\qquad (${num})`; else propio = num;
    });
    cuerpo = filas.join(' \\\\\n').replace(/\\label\{[^}]*\}/g, '').trim();
    if (entorno && /align|eqnarray/.test(entorno[1])) cuerpo = `\\begin{aligned}\n${cuerpo}\n\\end{aligned}`;
    if (entorno && /gather/.test(entorno[1])) cuerpo = `\\begin{gathered}\n${cuerpo}\n\\end{gathered}`;
    return { ids, tex: propio ? `${cuerpo} \\qquad (${propio})` : cuerpo };
  };
  const pasar = (x) => {
    if (!Array.isArray(x)) { if (x && typeof x === 'object') pasar(x.c); return; }
    for (let i = 0; i < x.length; i++) {
      const y = x[i];
      if (y?.t === 'Math' && y.c[0].t === 'DisplayMath') {
        const r = limpiar(y.c[1]); y.c[1] = r.tex;
        if (r.ids.length) { x.splice(i, 0, ...r.ids.map((id) => ({ t: 'Span', c: [[id, [], []], []] }))); i += r.ids.length; }
      } else pasar(y);
    }
  };
  pasar(arbol.blocks);
  recorrer(arbol.blocks, (l) => {
    if (l.t !== 'Link') return;
    const num = numeros.get(l.c[2][0].slice(1)), t = texto(l.c[1]);
    if (num && /^\[.*\]$/.test(t)) l.c[1] = [{ t: 'Str', c: clave(l.c[0], 'reference-type') === 'ref' ? num : `(${num})` }];
  });
}

export async function leerLatex(archivo, { cwd, args }) {
  const r = await leerArbol('latex', { entrada: preparar(reunir(resolve(cwd, basename(archivo)), cwd)), cwd, args });
  numerarEcuaciones(r.arbol);
  return r;
}
