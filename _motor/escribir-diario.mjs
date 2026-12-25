// Escribe una definición de diario como código fuente (diario.mjs) con las primitivas d.*, lista para editar a mano.
const texto = (s) => (/['\\\n]/.test(s) && !/[`\\]|\$\{/.test(s) ? `\`${s}\`` : `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '')}'`);
const llave = (k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : texto(k));
const vacio = (v) => v === undefined || v === '' || v === null || v === false || (Array.isArray(v) && !v.length);

function valor(v, s = '') {
  if (typeof v === 'string') return texto(v);
  if (v === null || typeof v !== 'object') return String(v);
  if (esBloque(v)) return BLOQUES[v.t](v, s);
  const m = `${s}  `;
  const partes = Array.isArray(v) ? v.map((x) => valor(x, m)) : Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => `${llave(k)}: ${valor(x, m)}`);
  const [a, b] = Array.isArray(v) ? ['[', ']'] : ['{ ', ' }'];
  if (!partes.length) return Array.isArray(v) ? '[]' : '{}';
  const linea = a + partes.join(', ') + b;
  if (linea.length + s.length <= 150 && !linea.includes('\n')) return linea;
  return `${a.trim()}\n${partes.map((p) => m + p).join(',\n')},\n${s}${b.trim()}`;
}
const opciones = (o, s) => { const x = Object.fromEntries(Object.entries(o).filter(([, v]) => !vacio(v))); return Object.keys(x).length ? `, ${valor(x, s)}` : ''; };
const sin = (b, ...claves) => Object.fromEntries(Object.entries(b).filter(([k]) => k !== 't' && !claves.includes(k)));

const BLOQUES = {
  p: (b, s) => `d.p(${texto(b.html)}${opciones(sin(b, 'html'), s)})`,
  sub: (b, s) => `d.sub(${texto(b.html)}${opciones(sin(b, 'html'), s)})`,
  lista: (b, s) => `d.${b.orden ? 'numerada' : 'lista'}(${valor(b.items, s)}${opciones(sin(b, 'items', 'orden'), s)})`,
  aviso: (b, s) => `d.aviso(${texto(b.tipo)}, ${texto(b.html)}${opciones(sin(b, 'tipo', 'html'), s)})`,
  nota: (b, s) => `d.nota(${texto(b.html)}${opciones(sin(b, 'html'), s)})`,
  cita: (b, s) => `d.cita(${texto(b.html)}${b.autor ? `, ${texto(b.autor)}` : ''}${b.autor ? opciones(sin(b, 'html', 'autor'), s) : ''})`,
  orn: () => 'd.orn()',
  formula: (b, s) => `d.formula(${/\\/.test(b.tex) && !/`|\$\{|\\$/.test(b.tex) ? `String.raw\`${b.tex}\`` : texto(b.tex)}${opciones(sin(b, 'tex'), s)})`,
  codigo: (b, s) => `d.codigo(${texto(b.c)}${opciones(sin(b, 'c'), s)})`,
  checklist: (b, s) => `d.checklist(${valor(b.items, s)}${opciones(sin(b, 'items'), s)})`,
  tabla: (b, s) => `d.tabla(${valor({ ...sin(b, 'ancho'), ...(b.ancho === false ? { ancho: false } : {}) }, s)})`,
  diagrama: (b, s) => `d.diagrama(${valor(b.cfg, s)})`,
  svg: (b, s) => `d.svg(${valor(sin(b), s)})`,
  imagen: (b, s) => `d.imagen(${valor(Object.fromEntries(Object.entries(sin(b)).filter(([, v]) => !vacio(v))), s)})`,
  estados: (b, s) => `d.estados(${valor(b.items, s)}${opciones(sin(b, 'items'), s)})`,
  datos: (b, s) => `d.datos(${valor(b.items, s)}${opciones(sin(b, 'items'), s)})`,
  riesgos: (b, s) => `d.riesgos(${valor(b.items, s)}${opciones(sin(b, 'items'), s)})`,
  archivos: (b, s) => `d.archivos(${valor(b.items, s)}${opciones(sin(b, 'items'), s)})`,
  resumenEstados: () => 'd.resumenEstados()',
  sim: (b, s) => `d.sim(${texto(b.id)}, ${valor(b.cfg, s)})`,
  par: (b, s) => `d.par(${valor(b.a, s)}, ${valor(b.b, s)})`,
  posit: () => 'd.posit()', subrayado: () => 'd.destacado()',
};
// Un comando o una tarjeta también tienen un campo «t» (su título). El segundo campo distingue a los bloques.
const FIRMA = { p: 'html', sub: 'html', aviso: 'html', nota: 'html', cita: 'html', lista: 'items', checklist: 'items', estados: 'items', datos: 'items', riesgos: 'items', archivos: 'items', codigo: 'titulo', tabla: 'filas', diagrama: 'cfg', sim: 'cfg', svg: 'viewBox', imagen: 'src', formula: 'tex', par: 'a' };
const esBloque = (v) => Boolean(BLOQUES[v.t]) && (FIRMA[v.t] ? FIRMA[v.t] in v : Object.keys(v).length === 1);

function hoja(h, s) {
  const { titulo, bloques, ...resto } = h, m = `${s}  `;
  const cab = Object.fromEntries(Object.entries({ titulo, ...resto }).filter(([k, v]) => !vacio(v) && !(k === 'cols' && v === 1)));
  const inicio = Object.entries(cab).map(([k, v]) => `${k}: ${valor(v, m)}, `).join('');
  return `d.hoja({ ${inicio}bloques: [\n${bloques.map((b) => `${m}${valor(b, m)},\n`).join('')}${s}] })`;
}

function capitulo(c) {
  const { tipo, hojas, ...resto } = c;
  const campos = Object.entries(resto).filter(([k, v]) => !vacio(v) && !((k === 'porHoja' || k === 'cols') && v === 1));
  let o = `    d.${tipo === 'pasos' ? 'pasos' : 'capitulo'}({\n${campos.map(([k, v]) => `      ${k}: ${valor(v, '      ')},\n`).join('')}`;
  if (hojas) o += `      hojas: [\n${hojas.map((h) => `        ${hoja(h, '        ')},\n`).join('')}      ],\n`;
  return `${o}    }),\n`;
}

export function escribirDiario(def) {
  const { capitulos, ...datos } = def;
  return `import { d } from '../../_motor/bloques.mjs';

export default {
${Object.entries(datos).filter(([, v]) => !vacio(v)).map(([k, v]) => `  ${k}: ${valor(v, '  ')},\n`).join('')}  capitulos: [
${capitulos.map(capitulo).join('')}  ],
};
`;
}
