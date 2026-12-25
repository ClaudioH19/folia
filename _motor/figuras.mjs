// Figuras para PDF, Word y LaTeX. Dibuja SVG y otras imágenes con el navegador del equipo (Edge, Chrome o Chromium)
// y guarda dentro de cada PNG la definición de la que salió. Así un diagrama que viajó a Word o a LaTeX vuelve editable.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { conCarpetaTemporal } from './pandoc.mjs';
import { crc32 } from './zip.mjs';

// ───── definición dentro del PNG (bloque iTXt con la clave «folia») ─────
const FIRMA = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const CLAVE = Buffer.from('folia\0\0\0\0\0', 'latin1'); // clave, sin comprimir, sin idioma ni traducción
export function guardarDefinicion(png, definicion) {
  const cuerpo = Buffer.concat([Buffer.from('iTXt'), CLAVE, Buffer.from(JSON.stringify(definicion), 'utf8')]);
  const trozo = Buffer.alloc(cuerpo.length + 8);
  trozo.writeUInt32BE(cuerpo.length - 4, 0); cuerpo.copy(trozo, 4); trozo.writeUInt32BE(crc32(cuerpo), cuerpo.length + 4);
  const fin = FIRMA.length + 12 + png.readUInt32BE(FIRMA.length); // tras la cabecera IHDR
  return Buffer.concat([png.subarray(0, fin), trozo, png.subarray(fin)]);
}
export function leerDefinicion(png) {
  if (!png.subarray(0, 8).equals(FIRMA)) return null;
  for (let i = 8; i + 8 <= png.length;) {
    const largo = png.readUInt32BE(i), tipo = png.toString('latin1', i + 4, i + 8), datos = png.subarray(i + 8, i + 8 + largo);
    if (tipo === 'iTXt' && datos.subarray(0, CLAVE.length).equals(CLAVE)) {
      try { return JSON.parse(datos.toString('utf8', CLAVE.length)); } catch { return null; }
    }
    i += largo + 12;
  }
  return null;
}
const definicionDe = (ruta) => { try { return leerDefinicion(readFileSync(ruta)); } catch { return null; } };

// ───── navegador ─────
function navegador() {
  const { FOLIA_NAVEGADOR, PROGRAMFILES, LOCALAPPDATA } = process.env;
  const x86 = process.env['PROGRAMFILES(X86)'];
  const rutas = [
    FOLIA_NAVEGADOR,
    x86 && join(x86, 'Microsoft/Edge/Application/msedge.exe'), PROGRAMFILES && join(PROGRAMFILES, 'Microsoft/Edge/Application/msedge.exe'),
    PROGRAMFILES && join(PROGRAMFILES, 'Google/Chrome/Application/chrome.exe'), LOCALAPPDATA && join(LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/microsoft-edge',
  ];
  const ruta = rutas.find((r) => r && existsSync(r));
  if (!ruta) throw new Error('Para dibujar las figuras hace falta Edge, Chrome o Chromium. Si está en otra ruta, indícala en la variable FOLIA_NAVEGADOR.');
  return ruta;
}

async function conNavegador(tarea) {
  await conCarpetaTemporal(async (perfil) => {
    const p = spawn(navegador(), ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--remote-debugging-pipe', `--user-data-dir=${perfil}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], windowsHide: true });
    const pendientes = new Map();
    let n = 0, resto = '';
    const cerrar = (motivo) => { for (const [, mal] of pendientes.values()) mal(new Error(motivo)); pendientes.clear(); };
    const salida = new Promise((r) => { p.once('exit', r); p.once('error', r); });
    salida.then(() => cerrar('El navegador se cerró antes de terminar las figuras.'));
    p.stdio[3].on('error', () => {});
    p.stdio[4].setEncoding('utf8');
    p.stdio[4].on('data', (s) => {
      resto += s;
      for (let i; (i = resto.indexOf('\0')) >= 0; resto = resto.slice(i + 1)) {
        const m = JSON.parse(resto.slice(0, i));
        const espera = pendientes.get(m.id);
        if (!espera) continue;
        pendientes.delete(m.id);
        if (m.error) espera[1](new Error(m.error.message)); else espera[0](m.result);
      }
    });
    const orden = (method, params = {}, sessionId) => new Promise((bien, mal) => { n += 1; pendientes.set(n, [bien, mal]); p.stdio[3].write(`${JSON.stringify({ id: n, method, params, sessionId })}\0`); });
    const limite = setTimeout(() => p.kill(), 90_000);
    try {
      const { targetId } = await orden('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await orden('Target.attachToTarget', { targetId, flatten: true });
      const { frameTree } = await orden('Page.getFrameTree', {}, sessionId);
      await tarea({ orden: (m, x) => orden(m, x, sessionId), frameId: frameTree.frame.id });
    } finally {
      orden('Browser.close').catch(() => {});
      const forzar = setTimeout(() => p.kill(), 4000);
      await salida; clearTimeout(forzar); clearTimeout(limite);
    }
  });
}

const TIPOS = { svg: 'image/svg+xml', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', bmp: 'image/bmp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };

// Un SVG que solo declara viewBox no tiene tamaño propio: se toma de ahí.
function medidas(svg) {
  const raiz = svg.match(/<svg\b[^>]*>/)?.[0] || '';
  if (/\swidth="[\d.]+(px)?"/.test(raiz) && /\sheight="[\d.]+(px)?"/.test(raiz)) return '';
  const v = raiz.match(/viewBox="([^"]+)"/)?.[1].trim().split(/[\s,]+/).map(Number);
  return v?.length === 4 && v.every(Number.isFinite) ? ` width="${v[2]}" height="${v[3]}"` : ' width="600"';
}

// trabajos: [{ base: ruta sin extensión, svg | archivo, vectorial, definicion }]. Deja base.png y, si es vectorial, base.pdf.
// Una figura que ya existe con la misma definición y el mismo aspecto se reutiliza. «fondo» es el color de la hoja.
export async function dibujar(trabajos, fondo) {
  trabajos.forEach((t) => { t.definicion = { ...t.definicion, aspecto: crc32(Buffer.from(`${fondo}${t.svg || ''}`)) }; });
  const pendientes = trabajos.filter((t) => {
    const previa = definicionDe(`${t.base}.png`);
    return !(previa && JSON.stringify(previa) === JSON.stringify(t.definicion) && (!t.vectorial || existsSync(`${t.base}.pdf`)));
  });
  if (!pendientes.length) return;
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(fondo.slice(i, i + 2), 16));
  await conNavegador(async ({ orden, frameId }) => {
    // El PNG lleva el color de la hoja. El PDF queda transparente y toma el del documento.
    await orden('Emulation.setDefaultBackgroundColorOverride', { color: { r, g, b, a: 1 } });
    for (const t of pendientes) {
      const extension = t.archivo?.split('.').pop().toLowerCase();
      const cuerpo = t.svg || `<img${extension === 'svg' ? medidas(readFileSync(t.archivo, 'utf8')) : ''} src="data:${TIPOS[extension] || 'image/png'};base64,${readFileSync(t.archivo).toString('base64')}">`;
      await orden('Page.setDocumentContent', { frameId, html: `<!doctype html><style>*{margin:0}html,body{width:max-content;color-scheme:light}svg,img{display:block}@page{margin:0}</style>${cuerpo}` });
      const { result } = await orden('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async()=>{const e=document.querySelector('svg,img');if(e.decode)await e.decode();const r=e.getBoundingClientRect();return [Math.ceil(r.width),Math.ceil(r.height)]})()` });
      const [w, h] = result.value || [];
      if (!w || !h) throw new Error(`No se pudo dibujar ${t.archivo || t.base}.`);
      const { data } = await orden('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: h, scale: t.vectorial ? Math.min(3, 4000 / w) : 1 } });
      writeFileSync(`${t.base}.png`, guardarDefinicion(Buffer.from(data, 'base64'), t.definicion));
      if (t.vectorial) {
        const pdf = await orden('Page.printToPDF', { paperWidth: w / 96, paperHeight: (h + 1) / 96, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0, printBackground: true, pageRanges: '1' });
        writeFileSync(`${t.base}.pdf`, Buffer.from(pdf.data, 'base64'));
      }
    }
  });
}
