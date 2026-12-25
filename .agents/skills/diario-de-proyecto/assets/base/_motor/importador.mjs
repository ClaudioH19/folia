// Documento → diario. Convierte el árbol de un documento (LaTeX, Word o Markdown) en la definición de un diario.
// Cada título de primer nivel es un capítulo y cada título de segundo nivel, una hoja. Un título de segundo nivel seguido
// de un «contexto» (dónde se hace, cuánto tarda) es un paso. Lo que no tiene equivalente se simplifica y se avisa.
import { d } from './bloques.mjs';
import { ACTORES } from './iconos.mjs';
import { CABECERAS, CLASE_AVISO, FICHA, GUIA, SIMBOLO } from './documento.mjs';
import { RECUADROS, ROTULOS, SIN_NUMERO, TITULO_CODIGO } from './escritores.mjs';
import { bloque, celdas, clave, recorrer, texto } from './pandoc.mjs';
import { extraer } from './zip.mjs';

const plano = (x) => texto(x).replace(/\s+/g, ' ').trim();
const normal = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
export const kebab = (t) => normal(t).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
const TIPO_AVISO = Object.fromEntries(Object.entries(CLASE_AVISO).map(([tipo, clase]) => [clase, tipo]));
const claseDe = (b) => (b.t === 'Div' ? b.c[0][1].find((c) => RECUADROS[c]) : undefined);
const esParrafo = (b) => b?.t === 'Para' || b?.t === 'Plain';

// ───── Word: los estilos de párrafo vuelven a ser recuadros ─────
const POR_ESTILO = Object.fromEntries(Object.entries(RECUADROS).map(([clase, nombre]) => [normal(nombre), clase]));
export function normalizarWord(arbol, docx) {
  const resumen = [];
  const quitarRotulo = (b, clase) => {
    if (!esParrafo(b) || b.c[0]?.t !== 'Strong' || normal(plano(b.c[0])).replace(/\.$/, '') !== normal(RECUADROS[clase])) return null;
    return { ...b, c: b.c.slice(b.c[1]?.t === 'Space' ? 2 : 1) };
  };
  const pie = (cap) => { // Word antepone «Figura 1:» con un campo del que solo queda el signo
    const p = [...(cap?.[0]?.c || [])];
    if (p.length > 2 && /^(figura|fig\.|figure|tabla|table)$/i.test(p[0].c) && p[1].t === 'Space' && /^\d+[.:]?$/.test(p[2].c || '')) p.splice(0, 3); // número escrito a mano
    while (p.length && (p[0].t === 'Space' || (p[0].t === 'Str' && /^[:.]$/.test(p[0].c)))) p.shift();
    return p;
  };
  function nivel(bloques, raiz) {
    const o = [];
    let titulo = '';
    for (const b of bloques) {
      const est = b.t === 'Div' ? clave(b.c[0], 'custom-style') : '', n = normal(est), clase = POR_ESTILO[n], ultimo = o.at(-1);
      if (b.t !== 'Div' && !(b.t === 'CodeBlock')) titulo = '';
      if (/^toc( |$)/.test(n) || n === 'abstract title') continue;
      if (raiz && n === 'abstract') { resumen.push(...b.c[1]); continue; }
      if (n === normal(TITULO_CODIGO)) { titulo = plano(b.c[1]); continue; }
      if (n === normal(SIN_NUMERO)) { const id = b.c[1][0]?.c?.[0]?.t === 'Span' ? b.c[1][0].c[0].c[0][0] : ''; o.push(bloque('Header', [1, [id, ['unnumbered'], []], b.c[1][0].c])); continue; }
      if (clase) {
        const sinRotulo = ROTULOS.includes(clase) ? quitarRotulo(b.c[1][0], clase) : null;
        let dentro = sinRotulo ? [sinRotulo, ...b.c[1].slice(1)] : b.c[1];
        if (clase === 'comprobacion') {
          dentro = dentro.flatMap((x) => {
            if (!esParrafo(x) || !/^[☐☒☑]/.test(plano(x))) return [x];
            const c = x.c.slice(1); if (c[0]?.t === 'Space') c.shift();
            return [bloque('BulletList', [[bloque('Plain', c)]])];
          });
        }
        const seguido = ultimo && claseDe(ultimo) === clase && !sinRotulo && !(clase === 'comprobacion' && dentro[0]?.t !== 'BulletList' && ultimo.c[1].some((x) => x.t === 'BulletList'));
        const caja = seguido ? ultimo : bloque('Div', [['', [clase], []], []]);
        for (const x of dentro) { const u = caja.c[1].at(-1); if (x.t === 'BulletList' && u?.t === 'BulletList') u.c.push(...x.c); else caja.c[1].push(x); }
        if (!seguido) o.push(caja);
        continue;
      }
      if (b.t === 'Div') {
        for (const x of nivel(b.c[1], false)) {
          if (x.t === 'CodeBlock' && titulo) { x.c[0] = ['', [], [['titulo', titulo]]]; titulo = ''; }
          if (x.t === 'BlockQuote' && o.at(-1)?.t === 'BlockQuote') o.at(-1).c.push(...x.c); else o.push(x);
        }
        titulo = '';
        continue;
      }
      if (b.t === 'Figure') b.c[1] = [null, pie(b.c[1][1]?.flatMap((x) => (x.t === 'Div' ? x.c[1] : [x]))).length ? [bloque('Plain', pie(b.c[1][1].flatMap((x) => (x.t === 'Div' ? x.c[1] : [x]))))] : []];
      if (b.t === 'Table') {
        // Pandoc compone las figuras sin leyenda propia como una tabla de una celda.
        if (clave(b.c[0], 'custom-style') === 'FigureTable') { o.push(...nivel(celdas(b).flat().flatMap((c) => c.bloques), false)); continue; }
        b.c[1] = [null, pie(b.c[1][1]?.flatMap((x) => (x.t === 'Div' ? x.c[1] : [x]))).length ? [bloque('Plain', pie(b.c[1][1].flatMap((x) => (x.t === 'Div' ? x.c[1] : [x]))))] : []];
      }
      if (b.t === 'CodeBlock' && titulo) { b.c[0] = ['', [], [['titulo', titulo]]]; titulo = ''; }
      o.push(b);
    }
    return o;
  }
  arbol.blocks = nivel(arbol.blocks, true);
  // Pandoc deja el marcador de una ecuación en un párrafo vacío anterior. Aquí vuelve junto a ella.
  const soloMarcas = (b) => b?.t === 'Para' && b.c.length && b.c.every((x) => x.t === 'Span' && x.c[0][0] && !x.c[1].length);
  const unir = (l) => { for (let i = l.length - 2; i >= 0; i--) if (soloMarcas(l[i]) && l[i + 1].t === 'Para') { l[i + 1].c.unshift(...l[i].c); l.splice(i, 1); } };
  unir(arbol.blocks);
  recorrer(arbol.blocks, (n) => { if (n.t === 'Div') unir(n.c[1]); });
  if (resumen.length && !arbol.meta.abstract) arbol.meta.abstract = { t: 'MetaBlocks', c: resumen };
  // Los enlaces internos apuntan a marcadores. Cada marcador se asocia al título que le sigue.
  const xml = docx && extraer(docx, 'word/document.xml')?.toString('utf8');
  if (xml) {
    const titulos = arbol.blocks.filter((b) => b.t === 'Header');
    const figuras = []; // figura de cada imagen, en el orden del documento
    const reunir = (x, figura) => { if (Array.isArray(x)) x.forEach((y) => reunir(y, figura)); else if (x && typeof x === 'object') { if (x.t === 'Image') figuras.push(figura); reunir(x.c, x.t === 'Figure' ? x : figura); } };
    reunir(arbol.blocks, null);
    let desde = 0;
    for (const m of xml.matchAll(/<w:bookmarkStart\b[^>]*w:name="([^"]+)"/g)) {
      const parrafo = xml.slice(m.index, xml.indexOf('</w:p>', m.index)), p = parrafo.match(/<w:t[ >][^<]*|<w:t>[^<]*/g) || [];
      if (/<w:drawing\b/.test(parrafo)) {
        const figura = figuras[(xml.slice(0, m.index).match(/<w:drawing\b/g) || []).length];
        if (figura && !figura.c[0][0]) figura.c[0] = [m[1], ...figura.c[0].slice(1)];
      }
      const t = normal(p.map((x) => x.replace(/<w:t[^>]*>/, '')).join('').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
      const i = titulos.findIndex((h, k) => k >= desde && t && normal(plano(h)) === t);
      if (i < 0) { if (titulos[desde]) (titulos[desde].alias ||= []).push(m[1]); continue; } // una figura o ecuación: sirve la sección en que está
      titulos[i].c[1][0] = m[1].startsWith('_') ? titulos[i].c[1][0] : m[1];
      (titulos[i].alias ||= []).push(m[1]);
      desde = i;
    }
  }
}

// ───── árbol → definición ─────
export function aDefinicion(arbol, { slug, ficha = {} }) {
  const avisos = new Set();
  const avisar = (m) => avisos.add(m);
  const notas = [];
  const IDS = new WeakMap(); // bloque del diario → identificadores que contenía en el documento

  const e = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const attr = (t) => e(t).replace(/"/g, '&quot;');
  function html(inlines) {
    return (inlines || []).map((x) => {
      switch (x.t) {
        case 'Str': return e(x.c);
        case 'Space': case 'SoftBreak': return ' ';
        case 'LineBreak': return '<br>';
        case 'Strong': return `<strong>${html(x.c)}</strong>`;
        case 'Emph': return `<em>${html(x.c)}</em>`;
        case 'Underline': return `<u>${html(x.c)}</u>`;
        case 'Strikeout': return `<s>${html(x.c)}</s>`;
        case 'Superscript': return `<sup>${html(x.c)}</sup>`;
        case 'Subscript': return `<sub>${html(x.c)}</sub>`;
        case 'SmallCaps': return html(x.c);
        case 'Quoted': return x.c[0].t === 'SingleQuote' ? `‘${html(x.c[1])}’` : `“${html(x.c[1])}”`;
        case 'Code': return `<code>${e(x.c[1])}</code>`;
        case 'Math': return `<math>${e(x.c[1].trim())}</math>`;
        case 'Link': return x.c[2][0] ? `<a href="${attr(x.c[2][0])}">${html(x.c[1])}</a>` : html(x.c[1]);
        case 'Span': case 'Cite': return html(x.c[1]);
        case 'Note': notas.push(interior(x.c)); return `<sup>${notas.length}</sup>`;
        case 'Image': avisar('una imagen dentro de una frase se colocó después del párrafo'); return '';
        case 'RawInline': avisar(`un fragmento de ${x.c[0]} se conserva como código: ${x.c[1].slice(0, 60)}`); return `<code>${e(x.c[1])}</code>`;
        default: avisar(`elemento no admitido en el texto (${x.t})`); return e(texto(x));
      }
    }).join('');
  }
  const limpio = (inlines) => html(inlines).replace(/\s+/g, ' ').replace(/^(\s|<br>)+|(\s|<br>)+$/g, '');
  // Contenido de una celda o de un elemento de lista en una sola pieza de HTML mínimo.
  function interior(bloques) {
    return bloques.map((b, i) => {
      const sep = i && esParrafo(b) && esParrafo(bloques[i - 1]) ? '<br>' : '';
      if (esParrafo(b)) return sep + limpio(b.c);
      if (b.t === 'BulletList') return `<ul>${b.c.map((x) => `<li>${interior(x)}</li>`).join('')}</ul>`;
      if (b.t === 'OrderedList') return `<ol>${b.c[1].map((x) => `<li>${interior(x)}</li>`).join('')}</ol>`;
      if (b.t === 'CodeBlock') return `<br><code>${e(b.c[1]).replace(/\n/g, '<br>')}</code>`;
      if (b.t === 'Div' || b.t === 'BlockQuote') return interior(b.t === 'Div' ? b.c[1] : b.c);
      if (b.t === 'Header') return `<strong>${limpio(b.c[2])}</strong><br>`;
      const t = plano(b); if (t) avisar(`contenido simplificado dentro de una lista o tabla: ${t.slice(0, 60)}`);
      return e(t);
    }).join('');
  }

  const idsDe = (x) => {
    const ids = [...(x.alias || [])];
    recorrer([x], (n) => {
      const a = n.t === 'Header' ? n.c[1] : Array.isArray(n.c) && Array.isArray(n.c[0]) && Array.isArray(n.c[0][2]) ? n.c[0] : null;
      if (a?.[0]) ids.push(a[0]);
    });
    return ids;
  };

  function figura(img, pie) {
    const alt = texto(img.c[1]).trim() || clave(img.c[0], 'alt'), def = img.definicion;
    if (def?.t === 'diagrama') return { ...def, cfg: { ...def.cfg, pie: pie || def.cfg.pie } };
    if (def?.t === 'svg') return { ...def, pie: pie || def.pie };
    if (!img.archivo) { avisar(`falta la imagen «${img.c[2][0]}»`); return d.aviso('ojo', `Falta la imagen <code>${e(img.c[2][0])}</code>${pie ? `: ${e(pie)}` : '.'}`); }
    if (!alt && !pie) avisar(`la imagen «${img.archivo}» no tiene descripción: añade un pie o un texto alternativo`);
    return d.imagen({ src: img.archivo, alt: alt || pie || 'Imagen sin descripción', pie });
  }
  const formula = (tex) => { const n = tex.match(/^([^]*?)(?:\s*\\q?quad)+\s*\(([\w.]+)\)$/); return n ? d.formula(n[1], { n: n[2] }) : d.formula(tex); };
  const imagenes = (x) => { const o = []; recorrer([x], (n) => { if (n.t === 'Image') o.push(n); }); return o; };

  function tablaDe(b) {
    const filas = celdas(b), ncol = b.c[2].length, conCab = b.c[3][1].length > 0;
    const rejilla = filas.map(() => []);
    filas.forEach((f, i) => {
      let j = 0;
      for (const c of f) {
        while (rejilla[i][j] !== undefined) j += 1;
        if (c.filas > 1 || c.columnas > 1) avisar('una tabla con celdas combinadas quedó con celdas simples');
        for (let y = 0; y < c.filas && i + y < filas.length; y++) for (let x = 0; x < c.columnas; x++) rejilla[i + y][j + x] = y || x ? '' : interior(c.bloques);
        j += c.columnas;
      }
      for (let x = 0; x < ncol; x++) rejilla[i][x] ??= '';
    });
    const cab = conCab ? rejilla.shift() : [];
    const pie = limpio(b.c[1][1]?.[0]?.c);
    const igual = (tipo) => cab.length === CABECERAS[tipo].length && cab.every((x, i) => normal(x) === normal(CABECERAS[tipo][i])) && rejilla.length;
    const simbolo = Object.fromEntries(Object.entries(SIMBOLO).map(([k, v]) => [v, k]));
    if (!pie && igual('estados') && rejilla.every((f) => simbolo[f[0][0]])) return d.estados(rejilla.map((f) => ({ k: simbolo[f[0][0]], t: f[1], d: f[2], etiqueta: f[0].slice(1).trim() })));
    if (!pie && igual('riesgos') && rejilla.every((f) => /^(alto|medio|bajo)$/i.test(f[0]))) return d.riesgos(rejilla.map((f) => ({ nivel: f[0].toLowerCase(), html: f[1] })));
    if (!pie && igual('etapas') && rejilla.every((f) => /^<strong>/.test(f[0]))) {
      const sin = (h) => h.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
      const etapas = rejilla.map((f) => { const m = f[0].match(/^<strong>(.*?)<\/strong>(?:<br>)?(.*)$/); return { t: sin(m[1]), s: sin(m[2].trim()), d: f[1], falla: /^(—|---)$/.test(f[2]) ? '' : f[2], fin: f[2] === '' }; });
      const cierre = etapas.at(-1).fin ? etapas.pop() : null;
      if (etapas.length) return d.sim('proceso', { exitoT: cierre?.t || '', exito: cierre?.d || '', etapas: etapas.map(({ fin, ...x }) => x) });
    }
    return d.tabla({ cab, filas: rejilla, ...(pie ? { pie } : {}) });
  }

  // Convierte bloques del árbol en primitivas del diario.
  function convertir(bloques) {
    const o = [];
    const poner = (b, origen) => { if (!b) return; IDS.set(b, origen ? idsDe(origen) : []); o.push(b); };
    let trasDiagrama = false;
    for (const b of bloques) {
      const clase = claseDe(b);
      if (clase === 'leyenda' && trasDiagrama) continue; // el diagrama recuperado vuelve a dibujar su leyenda
      trasDiagrama = false;
      switch (b.t) {
        case 'Para': case 'Plain': {
          const imgs = imagenes(b), formulas = b.c.filter((x) => x.t === 'Math' && x.c[0].t === 'DisplayMath');
          if (!formulas.length) { const h = limpio(b.c.filter((x) => x.t !== 'Image')); if (h) poner(d.p(h), b); } else {
            let trozo = [];
            const ids = [];
            const cerrar = () => { const h = limpio(trozo); if (h) poner(d.p(h)); trozo = []; };
            for (const x of b.c) if (formulas.includes(x)) { cerrar(); poner(formula(x.c[1].trim()), bloque('Plain', ids.splice(0))); } else { if (x.t === 'Span' && !x.c[1].length) ids.push(x); trozo.push(x); }
            cerrar();
          }
          imgs.forEach((img) => { const f = figura(img, ''); poner(f, img); trasDiagrama = f.t === 'diagrama'; });
          break;
        }
        case 'Header': poner(d.sub(limpio(b.c[2])), b); break;
        case 'CodeBlock': poner(d.codigo(b.c[1] || ' ', { titulo: clave(b.c[0], 'titulo', 'label', 'title', 'caption') || 'Código' }), b); break;
        case 'BulletList': case 'OrderedList': {
          const orden = b.t === 'OrderedList', items = orden ? b.c[1] : b.c;
          const tareas = items.every((x) => /^[☐☒☑]/.test(plano(x[0] ? [x[0]] : [])));
          let desde = orden ? b.c[0][0] : 1, grupo = [], ids = [];
          const cerrar = () => {
            if (!grupo.length) return;
            const l = tareas ? d.checklist(grupo.map((x) => x.replace(/^[☐☒☑]\s*/, '')), { titulo: 'Comprobaciones' }) : orden ? d.numerada(grupo, desde > 1 ? { desde } : {}) : d.lista(grupo);
            desde += grupo.length; poner(l); IDS.set(l, ids); grupo = []; ids = [];
          };
          for (const item of items) {
            // Una figura, un código o una tabla dentro de un elemento salen a la hoja, justo después de él.
            const k = item.findIndex((x) => ['Figure', 'CodeBlock', 'Table'].includes(x.t) || claseDe(x) || (esParrafo(x) && imagenes(x).length));
            const texto1 = k < 0 ? item : item.slice(0, k);
            ids.push(...item.flatMap(idsDe));
            grupo.push(interior(texto1) || '…');
            if (k >= 0) { cerrar(); for (const x of convertir(item.slice(k))) o.push(x); }
          }
          cerrar();
          break;
        }
        case 'DefinitionList': poner(d.lista(b.c.map(([t, ds]) => `<strong>${limpio(t)}</strong>: ${ds.map(interior).join('<br>')}`)), b); break;
        case 'BlockQuote': {
          const ult = b.c.at(-1), autor = b.c.length > 1 && esParrafo(ult) && /^(—|---?)\s*/.test(plano(ult)) ? plano(ult).replace(/^(—|---?)\s*/, '') : '';
          poner(d.cita(interior(autor ? b.c.slice(0, -1) : b.c), autor), b); break;
        }
        case 'HorizontalRule': poner(d.orn()); break;
        case 'LineBlock': poner(d.p(b.c.map(limpio).join('<br>')), b); break;
        case 'Table': poner(tablaDe(b), b); break;
        case 'Figure': {
          const imgs = imagenes(b.c[2]), pie = plano(b.c[1][1] || []);
          if (!imgs.length) { convertir(b.c[2]).forEach((x) => o.push(x)); if (pie) poner(d.p(`<em>${limpio(b.c[1][1][0].c)}</em>`), b); break; }
          imgs.forEach((img, i) => { const f = figura(img, i === imgs.length - 1 ? pie : ''); poner(f, i ? img : b); trasDiagrama = f.t === 'diagrama'; });
          break;
        }
        case 'RawBlock': avisar(`un fragmento de ${b.c[0]} se conserva como código`); poner(d.codigo(b.c[1], { titulo: `Fragmento de ${b.c[0]}` })); break;
        case 'Div': {
          const dentro = b.c[1];
          if (TIPO_AVISO[clase]) poner(d.aviso(TIPO_AVISO[clase], interior(dentro)), b);
          else if (clase === 'nota') poner(d.nota(interior(dentro)), b);
          else if (clase === 'comprobacion') {
            const lista = dentro.find((x) => x.t === 'BulletList' || x.t === 'OrderedList');
            if (!lista) { convertir(dentro).forEach((x) => o.push(x)); break; }
            const titulo = dentro[0] !== lista ? plano(dentro[0]) : '';
            poner(d.checklist((lista.t === 'BulletList' ? lista.c : lista.c[1]).map(interior), titulo ? { titulo } : { titulo: 'Comprobaciones' }), b);
          } else { const r = convertir(dentro); if (r[0] && b.c[0][0]) IDS.get(r[0])?.push(b.c[0][0]); r.forEach((x) => o.push(x)); }
          break;
        }
        default: { const t = plano(b); if (t) { avisar(`bloque simplificado (${b.t})`); poner(d.p(e(t)), b); } }
      }
    }
    return o;
  }

  // ───── datos generales ─────
  const meta = arbol.meta, m = (x) => (!x ? '' : x.t === 'MetaString' ? x.c : x.t === 'MetaList' ? x.c.map(m).filter(Boolean).join(' · ') : x.t === 'MetaBlocks' ? x.c.map((b) => plano(b)).join(' ') : plano(x.c));
  let bloques = arbol.blocks;
  const cuenta = (n) => bloques.filter((b) => b.t === 'Header' && b.c[0] === n).length;
  let titulo = m(meta.title);
  if (!titulo && cuenta(1) === 1 && bloques[0]?.t === 'Header' && bloques[0].c[0] === 1) { titulo = plano(bloques[0]); bloques = bloques.slice(1); }
  const minimo = Math.min(...bloques.filter((b) => b.t === 'Header').map((b) => b.c[0]));
  if (Number.isFinite(minimo) && minimo > 1) bloques = bloques.map((b) => (b.t === 'Header' ? { ...b, c: [b.c[0] - minimo + 1, b.c[1], b.c[2]] } : b));
  titulo ||= ficha.titulo || slug;
  const lead = meta.abstract ? (meta.abstract.t === 'MetaBlocks' ? interior(meta.abstract.c) : limpio(meta.abstract.c)) : '';

  // ───── capítulos ─────
  const secciones = [{ h: null, bloques: [] }];
  for (const b of bloques) if (b.t === 'Header' && b.c[0] === 1) secciones.push({ h: b, bloques: [] }); else secciones.at(-1).bloques.push(b);
  if (!secciones[0].bloques.length) secciones.shift(); else secciones[0].h = bloque('Header', [1, ['', [], []], [{ t: 'Str', c: 'Presentación' }]]);
  const destinos = new Map(); // identificador del documento → hoja del diario
  const usados = new Set(['portada', 'indice', 'rutas', 'ficha']);
  const def = { slug, marca: ficha.marca || m(meta.subtitle) || titulo, titulo, emblema: ficha.emblema || 'libro', descripcion: '', portada: { sup: m(meta.author), lead }, capitulos: [] };
  if (m(meta.date)) def.portada.edicion = m(meta.date);
  let guia = null;
  const recordados = [...(ficha.capitulos || [])];

  function identidad(h) {
    const t = plano(h), i = recordados.findIndex((x) => normal(x.titulo) === normal(t)), previo = i < 0 ? {} : recordados.splice(i, 1)[0];
    const auto = h.c[1][0], base = previo.id || kebab(/^[\w:.-]+$/.test(auto) ? auto : t) || kebab(t) || 'capitulo';
    let id = base;
    for (let n = 2; usados.has(id) || [...usados].some((u) => id.startsWith(`${u}-`) && /^\d+$/.test(id.slice(u.length + 1))); n++) id = `${base}-${String.fromCharCode(95 + n)}`;
    usados.add(id);
    const corto = t.length <= 18 ? t : `${t.slice(0, 17).replace(/\s+\S*$/, '')}`.slice(0, 18);
    return { id, posit: previo.posit || corto || 'Capítulo', etiqueta: previo.etiqueta };
  }
  const anotar = (ids, hoja) => ids.forEach((x) => { if (!destinos.has(x)) destinos.set(x, hoja); });
  const idsBloque = (b) => [...(IDS.get(b) || [])];

  // Reparte los bloques en hojas de lectura cómoda. Un subtítulo acompaña a lo que presenta.
  const peso = (b) => (b.t === 'diagrama' || b.t === 'svg' ? 1300 : b.t === 'imagen' ? 900 : JSON.stringify(b).replace(/<[^>]*>/g, '').length);
  function repartir(lista) {
    const hojas = [[]];
    let total = 0;
    lista.forEach((b, i) => {
      const p = peso(b) + (b.t === 'sub' && lista[i + 1] ? Math.min(peso(lista[i + 1]), 900) : 0);
      const otroDiagrama = b.t === 'diagrama' && hojas.at(-1).some((x) => x.t === 'diagrama');
      if (hojas.at(-1).length && (total + p > 2500 || otroDiagrama)) { hojas.push([]); total = 0; }
      hojas.at(-1).push(b); total += peso(b);
    });
    return hojas;
  }

  for (const s of secciones) {
    const t = plano(s.h);
    // Guía de consulta y ficha del proyecto vuelven a su lugar en el diario.
    if (normal(t) === normal(GUIA) && !guia) {
      const l = s.bloques.filter((b) => b.t === 'OrderedList');
      const items = l.flatMap((x) => x.c[1]).map((x) => { const [pri, ...resto] = x; const [link, ...cola] = esParrafo(pri) ? pri.c : []; return link?.t === 'Link' && link.c[2][0].startsWith('#') ? { cap: link.c[2][0].slice(1), t: limpio(link.c[1]), d: limpio(cola) || interior(resto) } : null; });
      if (l.length && l.length === s.bloques.length && items.every(Boolean)) { guia = items; anotar(idsDe(s.h), 'rutas'); continue; }
    }
    if (normal(t) === normal(FICHA) && !def.portada.chips && s.bloques.every((b) => esParrafo(b) || claseDe(b) === 'nota')) {
      let ajeno = false; const f = {};
      const simbolo = Object.fromEntries(Object.entries(SIMBOLO).map(([k, v]) => [v, k]));
      for (const b of s.bloques) {
        const linea = plano(b);
        if (claseDe(b) === 'nota') f.pie = interior(b.c[1]);
        else if (simbolo[linea[0]]) f.chips = limpio(b.c).split('<br>').map((x) => ({ k: simbolo[x.trim()[0]] || 'pend', t: x.trim().replace(/^[●◐○]\s*/, '') }));
        else if (linea.includes(' → ')) f.ruta = linea.split(/\s*→\s*/);
        else ajeno = true;
      }
      if (!ajeno) { if (f.pie) def.pie = f.pie; if (f.ruta) def.portada.ruta = f.ruta; if (f.chips) def.portada.chips = f.chips; anotar(idsDe(s.h), 'ficha'); continue; }
    }

    const cab = identidad(s.h);
    anotar(idsDe(s.h), cab.id);
    const partes = [{ h: null, bloques: [] }];
    for (const b of s.bloques) if (b.t === 'Header' && b.c[0] === 2) partes.push({ h: b, bloques: [] }); else partes.at(-1).bloques.push(b);
    const intro = partes.shift();
    const tomar = (lista, clase) => { const i = lista.findIndex((b) => claseDe(b) === clase); return i === 0 ? interior(lista.splice(i, 1)[0].c[1]) : ''; };
    const bajada = tomar(intro.bloques, 'entradilla'), nota = bajada ? tomar(intro.bloques, 'nota') : '';
    const primeraNota = notas.length;
    const pie = () => { const n = notas.slice(primeraNota); return n.length ? d.lista(n.map((x, i) => `<sup>${primeraNota + i + 1}</sup> ${x}`)) : null; };

    if (partes.some((p) => p.bloques.some((b) => claseDe(b) === 'contexto'))) {
      // ── procedimiento ──
      const c = { ...cab, etiqueta: cab.etiqueta || 'Procedimiento', titulo: t, bajada, nota, antes: convertir(intro.bloques), pasos: [] };
      c.antes.forEach((b) => anotar(idsBloque(b), cab.id));
      partes.forEach((p, i) => {
        const hoja = `${cab.id}-${i + 2}`, paso = { titulo: plano(p.h) };
        const cierre = i === partes.length - 1 ? p.bloques.findIndex((b) => claseDe(b) === 'cierre') : -1;
        if (cierre >= 0) {
          const [z] = p.bloques.splice(cierre, 1), pri = z.c[1][0], lista = z.c[1].find((b) => b.t === 'BulletList');
          if (esParrafo(pri) && pri.c[0]?.t === 'Strong') { c.final = plano(pri.c[0]).replace(/\.$/, ''); c.finalTexto = limpio(pri.c.slice(1)); } else c.finalTexto = interior(z.c[1].filter((b) => b !== lista));
          if (lista) c.resumenFinal = lista.c.map(interior);
        }
        const k = p.bloques.findIndex((b) => claseDe(b) === 'contexto');
        if (k >= 0) {
          const linea = plano(p.bloques.splice(k, 1)[0]), corte = linea.search(/(^|·\s*)fase\b/i); // la fase va al final y puede llevar «·»
          if (corte >= 0) paso.fase = linea.slice(corte).replace(/^·\s*/, '').replace(/^fase:\s*/i, '');
          for (const trozo of (corte < 0 ? linea : linea.slice(0, corte)).split(/\s+·\s*/).filter(Boolean)) {
            const actor = Object.entries(ACTORES).find(([, [n]]) => normal(n) === normal(trozo));
            if (actor) [paso.donde] = actor;
            else if (normal(trozo) === 'opcional') paso.opcional = true;
            else if (/^[~≈<>]?\s*\d/.test(trozo) || paso.donde) paso.tiempo = paso.tiempo ? `${paso.tiempo} · ${trozo}` : trozo;
            else paso.donde = trozo;
          }
        }
        anotar([...idsDe(p.h), ...p.bloques.flatMap(idsDe)], hoja);
        const l = convertir(p.bloques);
        if (l[0]?.t === 'p') paso.resumen = l.shift().html;
        if (l[0]?.t === 'lista' && !l[0].orden) paso.puntos = l.shift().items;
        while (l[0]?.t === 'codigo') { const x = l.shift(); (paso.cmds ||= []).push({ t: x.titulo, c: x.c }); }
        if (l[0]?.t === 'aviso') { const x = l.shift(); paso.aviso = { tipo: x.tipo, texto: x.html }; }
        if (l.at(-1)?.t === 'checklist' && /^listo cuando/i.test(l.at(-1).titulo)) paso.listo = l.pop().items;
        const n = i === partes.length - 1 ? pie() : null;
        if (n) l.push(n);
        if (l.length) paso.bloques = l;
        c.pasos.push(paso);
      });
      def.capitulos.push(d.pasos(c));
      continue;
    }
    // ── capítulo de lectura o consulta ──
    const hojas = [];
    const agregar = (tit, lista, ids) => repartir(lista).forEach((bl, i) => {
      const id = hojas.length ? `${cab.id}-${hojas.length + 1}` : cab.id;
      if (!i) anotar(ids, id);
      bl.forEach((b) => anotar(idsBloque(b), id));
      hojas.push(d.hoja({ titulo: tit, bloques: bl, ...(i || (!tit && hojas.length) ? { continua: true } : {}) }));
    });
    const inicio = convertir(intro.bloques);
    if (inicio.length) agregar('', inicio, []);
    for (const p of partes) {
      const l = convertir(p.bloques);
      agregar(limpio(p.h.c[2]), l.length ? l : [d.p('<em>Sección sin contenido.</em>')], idsDe(p.h));
    }
    if (!hojas.length) agregar('', [d.p('<em>Sección sin contenido.</em>')], []);
    const n = pie(); if (n) hojas.at(-1).bloques.push(n);
    def.capitulos.push(d.capitulo({ ...cab, etiqueta: cab.etiqueta || 'Documentación', titulo: limpio(s.h.c[2]), bajada, nota, hojas }));
  }
  if (!def.capitulos.length) throw new Error('El documento no tiene contenido que mostrar.');

  // ───── enlaces internos ─────
  const capitulos = new Set(def.capitulos.map((c) => c.id));
  if (guia) def.situaciones = guia.map((s) => ({ ...s, cap: destinos.get(s.cap) || s.cap })).filter((s) => { const hay = [...capitulos].some((c) => s.cap === c || s.cap.startsWith(`${c}-`)); if (!hay) avisar(`la guía apunta a una sección que no existe: ${s.t}`); return hay; });
  const enlazar = (v) => {
    if (typeof v === 'string') {
      return v.replace(/<a href="#([^"]*)">([\s\S]*?)<\/a>/g, (x, id, dentro) => {
        const hoja = destinos.get(id) || destinos.get(decodeURIComponent(id));
        if (!hoja) avisar(`enlace interno sin destino: ${dentro.replace(/<[^>]*>/g, '')}`);
        return hoja ? `<a href="#${hoja}">${dentro}</a>` : dentro;
      });
    }
    if (Array.isArray(v)) return v.map(enlazar);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'cfg' ? x : enlazar(x)]));
    return v;
  };
  const final = enlazar(def);
  const corta = lead.replace(/<[^>]*>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  final.descripcion = ficha.descripcion || (corta.length > 170 ? `${corta.slice(0, 165).replace(/\s+\S*$/, '')}…` : corta) || titulo;
  return { def: final, avisos: [...avisos] };
}

// Lo que un documento no guarda y el diario necesita al volver. Se escribe en ficha.json al convertir.
export const fichaDe = (def) => ({
  marca: def.marca, emblema: def.emblema, descripcion: def.descripcion,
  capitulos: def.capitulos.map(({ id, titulo, posit, etiqueta }) => ({ id, titulo: titulo.replace(/<[^>]*>/g, ''), posit, etiqueta })),
});
