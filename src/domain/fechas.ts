// Utilidades de fechas y geografía (funciones puras).

export const MS_HORA = 3_600_000;
export const MS_DIA = 24 * MS_HORA;

export const aFecha = (v: string | Date): Date => (v instanceof Date ? v : new Date(v));
export const sumarHoras = (f: Date, h: number): Date => new Date(f.getTime() + h * MS_HORA);
export const sumarDias = (f: Date, d: number): Date => new Date(f.getTime() + d * MS_DIA);
export const diasEntre = (desde: Date, hasta: Date): number => (hasta.getTime() - desde.getTime()) / MS_DIA;
export const horasEntre = (desde: Date, hasta: Date): number => (hasta.getTime() - desde.getTime()) / MS_HORA;
export const minFecha = (...f: Date[]): Date => new Date(Math.min(...f.map((x) => x.getTime())));
export const maxFecha = (...f: Date[]): Date => new Date(Math.max(...f.map((x) => x.getTime())));

/** Redondea hacia abajo a la hora completa. */
export const truncarHora = (f: Date): Date => new Date(Math.floor(f.getTime() / MS_HORA) * MS_HORA);

const R_MILLAS_NAUTICAS = 3440.065;
const rad = (g: number) => (g * Math.PI) / 180;

/** Distancia ortodrómica en millas náuticas. */
export function distanciaMn(a: [number, number], b: [number, number]): number {
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R_MILLAS_NAUTICAS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Número con decimales en formato chileno (coma decimal). */
export const dec = (n: number, d = 1): string =>
  n.toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d });
