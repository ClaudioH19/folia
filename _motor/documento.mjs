// Diario → documento. Convierte una definición de diario en el árbol de Pandoc: títulos, párrafos, tablas, figuras y
// recuadros con nombre (aviso, precaucion, alerta, contexto…). Desde ese árbol escritores.mjs produce LaTeX, Word y PDF.
import { ACTORES } from './iconos.mjs';
import { esc, renderDiagrama } from './diagrama.mjs';
import { clave, leerArbol, recorrer, texto } from './pandoc.mjs';

export const SIMBOLO = { ok: '●', pend: '◐', no: '○' };
export const ESTADO = { ok: 'Verificado', pend: 'Sin verificar o inactivo', no: 'Pendiente' };
export const CLASE_AVISO = { info: 'aviso', ojo: 'precaucion', alerta: 'alerta' };
export const CABECERAS = {
  estados: ['Estado', 'Elemento', 'Detalle'],
  riesgos: ['Nivel', 'Riesgo'],
  etapas: ['Etapa', 'Qué ocurre', 'Si falla'],
};
export const GUIA = 'Guía de consulta', FICHA = 'Ficha del proyecto';

const formula = (tex, destacada) => `<code class="folia-formula${destacada ? ' destacada' : ''}">${esc(tex)}</code>`;
const caja = (clase, html) => `<div class="${clase}">${html}</div>`;
const parrafo = (html) => (html ? `<p>${html}</p>` : '');
const lista = (items, tipo = 'ul', extra = '') => `<${tipo}${extra}>${items.map((x) => `<li>${x}</li>`).join('')}</${tipo}>`;
const tabla = (cab, filas, pie = '') => `<table>${pie ? `<caption>${pie}</caption>` : ''}${cab.length ? `<thead><tr>${cab.map((x) => `<th>${x}</th>`).join('')}</tr></thead>` : ''}<tbody>${filas.map((f) => `<tr>${f.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

// Devuelve { arbol, figuras }. Cada figura es el bloque del diario que hay que dibujar o copiar; en el árbol queda
// una imagen con destino «folia:N». Con entrega = true los enlaces a archivos sueltos se escriben como texto.
export async function aArbol(def, { entrega = false } = {}) {
  const figuras = [];
  let nota = 0;

  function figura(b) {
    figuras.push(b);
    const alt = b.t === 'diagrama' ? b.cfg.alt || b.cfg.pie || 'Diagrama' : b.alt;
    const pie = b.t === 'diagrama' ? b.cfg.pie || '' : b.pie || (b.t === 'svg' ? b.alt : '');
    let o = `<figure><img src="folia:${figuras.length - 1}" alt="${esc(alt)}"><figcaption>${esc(pie)}</figcaption></figure>`;
    if (b.t === 'diagrama') {
      nota += 1;
      const g = renderDiagrama(b.cfg, `x${nota}`);
      const leyenda = g.numerados.map((x) => parrafo(`<strong>${x.n}. ${esc(x.t)}.</strong> ${esc(x.info)}`)).join('') + (g.estilos.length ? parrafo(`${g.estilos.map((e) => esc(e.texto)).join(' · ')}.`) : '');
      if (leyenda) o += caja('leyenda', leyenda);
    }
    return o;
  }
  const codigo = (c, titulo = 'Terminal') => `<pre${titulo === 'Código' ? '' : ` data-titulo="${esc(titulo)}"`}><code>${esc(c)}</code></pre>`;
  const comprobacion = (items, titulo) => caja('comprobacion', parrafo(`<strong>${esc(titulo)}</strong>`) + lista(items));

  function bloque(b) {
    switch (b.t) {
      case 'p': return parrafo(b.html);
      case 'sub': return `<h3>${b.html}</h3>`;
      case 'lista': return lista(b.items, b.orden ? 'ol' : 'ul', b.orden && b.desde > 1 ? ` start="${b.desde}"` : '');
      case 'aviso': return caja(CLASE_AVISO[b.tipo], parrafo(b.html));
      case 'nota': return caja('nota', parrafo(b.html));
      case 'cita': return `<blockquote>${parrafo(b.html)}${b.autor ? parrafo(`— ${esc(b.autor)}`) : ''}</blockquote>`;
      case 'orn': return '<hr>';
      case 'formula': return parrafo(formula(b.n ? `${b.tex} \\qquad (${b.n})` : b.tex, true));
      case 'codigo': return codigo(b.c, b.titulo);
      case 'checklist': return comprobacion(b.items, b.titulo);
      case 'tabla': return tabla(b.cab, b.filas, b.pie);
      case 'diagrama': case 'svg': case 'imagen': return figura(b);
      case 'estados': return tabla(CABECERAS.estados, b.items.map((e) => [`${SIMBOLO[e.k] || ''}\u00a0${esc(e.etiqueta || ESTADO[e.k])}`, e.t, e.d]));
      case 'resumenEstados': return ''; // recuento derivado de la tabla de estados
      case 'datos': {
        const filas = (items) => tabla(['Dato', 'Cómo se guarda'], items.map((x) => [x.t, x.d]));
        if (!b.grupos) return filas(b.items);
        return Object.entries(b.grupos).map(([k, t]) => { const its = b.items.filter((x) => x.k === k); return its.length ? `<h3>${t}</h3>${filas(its)}` : ''; }).join('');
      }
      case 'riesgos': return tabla(CABECERAS.riesgos, b.items.map((r) => [r.nivel[0].toUpperCase() + r.nivel.slice(1), r.html]));
      case 'archivos': return lista(b.items.map((a) => `<a href="${esc(a.href)}">${esc(a.nombre)}</a>. ${a.desc || ''}`));
      case 'sim': {
        const filas = b.cfg.etapas.map((e) => [`<strong>${esc(e.t)}</strong>${e.s ? `<br>${esc(e.s)}` : ''}`, e.d || '', e.falla || '—']);
        if (b.cfg.exito) filas.push([`<strong>${esc(b.cfg.exitoT || 'Resultado')}</strong>`, b.cfg.exito, '']);
        return tabla(CABECERAS.etapas, filas);
      }
      case 'par': return bloque(b.a) + bloque(b.b);
      default: throw new Error(`bloque desconocido «${b.t}»`);
    }
  }

  function paso(p, id) {
    const contexto = [p.donde && esc(ACTORES[p.donde]?.[0] || p.donde), p.tiempo && esc(p.tiempo), p.opcional && 'Opcional', p.fase && (/^fase\b/i.test(p.fase) ? esc(p.fase) : `Fase: ${esc(p.fase)}`)].filter(Boolean).join(' · ');
    return `<h2${id ? ` id="${id}"` : ''}>${esc(p.titulo)}</h2>${contexto ? caja('contexto', parrafo(contexto)) : ''}${parrafo(p.resumen)}${p.puntos ? lista(p.puntos) : ''}`
      + (p.cmds || []).map((c) => codigo(c.c, c.t)).join('')
      + (p.aviso ? caja(CLASE_AVISO[p.aviso.tipo || 'info'], parrafo(p.aviso.texto)) : '')
      + (p.bloques || []).map(bloque).join('')
      + (p.listo?.length ? comprobacion(p.listo, 'Listo cuando…') : '');
  }

  function capitulo(c) {
    let o = `<h1 id="${c.id}">${c.tipo === 'pasos' ? esc(c.titulo) : c.titulo}</h1>`;
    if (c.bajada) o += caja('entradilla', parrafo(c.bajada));
    if (c.nota) o += caja('nota', parrafo(c.nota));
    if (c.tipo === 'pasos') {
      const grupo = Math.max(1, c.porHoja || 1);
      o += (c.antes || []).map(bloque).join('');
      // La primera hoja es el resumen. Cada paso, o grupo de pasos, ocupa la siguiente.
      o += c.pasos.map((p, i) => paso(p, i % grupo ? '' : `${c.id}-${2 + i / grupo}`)).join('');
      if (c.finalTexto || c.resumenFinal?.length) {
        o += caja('cierre', parrafo(`<strong>${esc(c.final)}${/[.!?…]$/.test(c.final) ? '' : '.'}</strong> ${c.finalTexto || ''}`) + (c.resumenFinal?.length ? lista(c.resumenFinal) : ''));
      }
      return o;
    }
    c.hojas.forEach((h, k) => {
      if (h.titulo && !h.continua && !(k === 0 && h.titulo === c.titulo)) o += `<h2${k ? ` id="${c.id}-${k + 1}"` : ''}>${h.titulo}</h2>`;
      else if (k) o += `<span id="${c.id}-${k + 1}"></span>`;
      o += h.bloques.map(bloque).join('');
    });
    return o;
  }

  const pt = def.portada;
  let html = caja('folia-resumen', parrafo(pt.lead));
  if (def.situaciones?.length) html += `<h1 id="rutas" class="unnumbered">${GUIA}</h1>${lista(def.situaciones.map((s) => `<p><a href="#${esc(s.cap)}">${s.t}</a></p>${parrafo(s.d)}`), 'ol')}`;
  if (pt.ruta?.length || pt.chips?.length || def.pie) {
    html += `<h1 id="ficha" class="unnumbered">${FICHA}</h1>${pt.ruta?.length ? parrafo(pt.ruta.map(esc).join(' → ')) : ''}`
      + (pt.chips?.length ? parrafo(pt.chips.map((c) => `${SIMBOLO[c.k] || ''} ${esc(c.t)}`).join('<br>')) : '') + (def.pie ? caja('nota', parrafo(def.pie)) : '');
  }
  html += def.capitulos.map(capitulo).join('\n');
  html = html.replace(/<math>([\s\S]*?)<\/math>/g, (m, tex) => `<code class="folia-formula">${tex}</code>`);

  const { arbol, avisos } = await leerArbol('html', { entrada: `<!doctype html><html lang="es"><body>${html}</body></html>` });
  recorrer(arbol.blocks, (n) => {
    if (n.t === 'Code' && n.c[0][1].includes('folia-formula')) {
      const destacada = n.c[0][1].includes('destacada');
      n.t = 'Math'; n.c = [{ t: destacada ? 'DisplayMath' : 'InlineMath' }, n.c[1]];
    } else if (n.t === 'CodeBlock') n.c[0] = ['', [], [['titulo', clave(n.c[0], 'titulo')]]];
    // Un archivo enlazado vive junto al diario. En un documento que se entrega suelto ese enlace no abriría nada.
    else if (entrega && n.t === 'Link' && !/^(#|[a-z]+:)/i.test(n.c[2][0])) { n.t = 'Code'; n.c = [['', [], []], texto(n.c[1])]; }
  });
  const linea = (t) => ({ t: 'MetaInlines', c: String(t).split(/( )/).filter(Boolean).map((x) => (x === ' ' ? { t: 'Space' } : { t: 'Str', c: x })) });
  const resumen = arbol.blocks.shift();
  arbol.meta = { title: linea(def.titulo), lang: linea('es') };
  if (def.marca && def.marca !== def.titulo) arbol.meta.subtitle = linea(def.marca);
  if (pt.sup) arbol.meta.author = { t: 'MetaList', c: [linea(pt.sup)] };
  if (pt.edicion) arbol.meta.date = linea(pt.edicion);
  if (resumen.c[1].length) arbol.meta.abstract = { t: 'MetaBlocks', c: resumen.c[1] };
  return { arbol, figuras, avisos };
}
