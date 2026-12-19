// Bitácora de evidencia: entradas con sello de tiempo, encadenadas por hash, exportables a CSV.
export type TipoEntrada = 'alerta' | 'telemetria' | 'comunicacion' | 'decision' | 'protocolo' | 'gestion' | 'sistema';

export interface EntradaBitacora {
  id: string;
  /** Sello de tiempo ISO (reloj de simulación). */
  fecha: string;
  tipo: TipoEntrada;
  embarqueId?: string;
  descripcion: string;
  autor: string;
  /** Hash encadenado con la entrada anterior (integridad básica de la evidencia). */
  hash?: string;
}

/** Hash FNV-1a de 32 bits en hexadecimal (no criptográfico; suficiente para el prototipo). */
export function hashTexto(texto: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Ordena por fecha y encadena el hash de cada entrada con el de la anterior. */
export function encadenar(entradas: EntradaBitacora[]): EntradaBitacora[] {
  const orden = [...entradas].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
  let previo = '00000000';
  return orden.map((e) => {
    const hash = hashTexto(`${previo}|${e.fecha}|${e.tipo}|${e.embarqueId ?? ''}|${e.descripcion}|${e.autor}`);
    previo = hash;
    return { ...e, hash };
  });
}

/** Verifica que la cadena de hashes no haya sido alterada. */
export function verificarCadena(entradas: EntradaBitacora[]): boolean {
  const recalculada = encadenar(entradas.map(({ hash: _h, ...resto }) => resto));
  const orden = [...entradas].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
  return orden.every((e, i) => e.hash === recalculada[i].hash);
}

const celda = (v: string) => `"${v.replace(/"/g, '""')}"`;

/** Exporta a CSV (separador ";" para Excel en español, con BOM UTF-8). */
export function aCsv(entradas: EntradaBitacora[]): string {
  const encabezado = ['Fecha (UTC)', 'Tipo', 'Embarque', 'Descripción', 'Autor', 'Hash'];
  const filas = entradas.map((e) => [e.fecha, e.tipo, e.embarqueId ?? '', e.descripcion, e.autor, e.hash ?? ''].map(celda).join(';'));
  return '\uFEFF' + [encabezado.map(celda).join(';'), ...filas].join('\r\n');
}
