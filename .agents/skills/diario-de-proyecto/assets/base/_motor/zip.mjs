// ZIP mínimo para entregar el paquete LaTeX, y el CRC-32 que también usan las figuras PNG. Sin dependencias.
import { deflateRawSync, inflateRawSync } from 'node:zlib';

const TABLA = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export function crc32(datos) {
  let c = 0xffffffff;
  for (const b of datos) c = TABLA[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// archivos: [{ nombre: 'carpeta/archivo.tex', datos: Buffer }]
export function comprimir(archivos) {
  const partes = [], indice = [];
  let posicion = 0;
  for (const { nombre, datos } of archivos) {
    const n = Buffer.from(nombre.replaceAll('\\', '/'), 'utf8'), z = deflateRawSync(datos);
    const comun = Buffer.alloc(26); // desde «versión necesaria» hasta «longitud del campo extra»
    comun.writeUInt16LE(20, 0); comun.writeUInt16LE(0x0800, 2); comun.writeUInt16LE(8, 4);
    comun.writeUInt16LE(0, 6); comun.writeUInt16LE(0x5a21, 8); // fecha fija (2025-01-01): el paquete es reproducible
    comun.writeUInt32LE(crc32(datos), 10); comun.writeUInt32LE(z.length, 14); comun.writeUInt32LE(datos.length, 18); comun.writeUInt16LE(n.length, 22);
    const local = Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), comun, n, z]);
    const cola = Buffer.alloc(14); cola.writeUInt32LE(posicion, 10);
    indice.push(Buffer.concat([Buffer.from([0x50, 0x4b, 1, 2, 20, 0]), comun, cola, n]));
    partes.push(local); posicion += local.length;
  }
  const central = Buffer.concat(indice), fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(archivos.length, 8); fin.writeUInt16LE(archivos.length, 10);
  fin.writeUInt32LE(central.length, 12); fin.writeUInt32LE(posicion, 16);
  return Buffer.concat([...partes, central, fin]);
}

// Lee los archivos de un ZIP, como los que forman un .docx: [{ nombre, datos }]. «solo» limita la lectura a un nombre.
export function abrir(zip, solo) {
  const archivos = [];
  let fin = zip.length - 22;
  while (fin >= 0 && zip.readUInt32LE(fin) !== 0x06054b50) fin -= 1;
  if (fin < 0) return archivos;
  for (let i = zip.readUInt32LE(fin + 16), n = zip.readUInt16LE(fin + 10); n > 0; n -= 1) {
    const [metodo, largo, nom, extra, nota, local] = [zip.readUInt16LE(i + 10), zip.readUInt32LE(i + 20), zip.readUInt16LE(i + 28), zip.readUInt16LE(i + 30), zip.readUInt16LE(i + 32), zip.readUInt32LE(i + 42)];
    const nombre = zip.toString('utf8', i + 46, i + 46 + nom);
    if (!nombre.endsWith('/') && (!solo || nombre === solo)) {
      const desde = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28), datos = zip.subarray(desde, desde + largo);
      archivos.push({ nombre, datos: metodo === 8 ? inflateRawSync(datos) : datos });
    }
    i += 46 + nom + extra + nota;
  }
  return archivos;
}
export const extraer = (zip, nombre) => abrir(zip, nombre)[0]?.datos ?? null;
