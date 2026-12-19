// Vida útil, margen de riesgo y semáforo (funciones puras).
import type { Configuracion, Contenedor, Semaforo } from './tipos';
import { aFecha, diasEntre, sumarDias } from './fechas';

export interface VidaUtilEfectiva {
  dias: number;
  /** true si se usó el valor por defecto del producto (SUPUESTO). */
  esSupuesto: boolean;
}

export function vidaUtilEfectiva(c: Contenedor, cfg: Configuracion): VidaUtilEfectiva {
  if (c.vidaUtilDias != null && c.vidaUtilDias > 0) return { dias: c.vidaUtilDias, esSupuesto: false };
  return { dias: cfg.vidaUtilDias[c.producto], esSupuesto: true };
}

/** Fecha en que la fruta deja de ser comercializable. null si falta la fecha de cosecha. */
export function finVidaUtil(c: Contenedor, cfg: Configuracion): Date | null {
  if (!c.fechaCosecha) return null;
  return sumarDias(aFecha(c.fechaCosecha), vidaUtilEfectiva(c, cfg).dias);
}

/** Vida útil restante = vida útil estimada − días desde la cosecha. */
export function vidaUtilRestante(c: Contenedor, ahora: Date, cfg: Configuracion): number | null {
  if (!c.fechaCosecha) return null;
  return vidaUtilEfectiva(c, cfg).dias - diasEntre(aFecha(c.fechaCosecha), ahora);
}

/** Margen de riesgo = fin de vida útil − ETA calculada (en días). */
export function margenRiesgo(finVida: Date, eta: Date): number {
  return diasEntre(eta, finVida);
}

/**
 * Semáforo: VERDE margen > umbralVerde · AMARILLO entre umbralAmarillo y umbralVerde ·
 * ROJO < umbralAmarillo · NEGRO si la ETA supera el fin de la vida útil (margen < 0).
 */
export function clasificarSemaforo(margenDias: number, cfg: Pick<Configuracion, 'umbralVerdeDias' | 'umbralAmarilloDias'>): Semaforo {
  if (margenDias < 0) return 'negro';
  if (margenDias < cfg.umbralAmarilloDias) return 'rojo';
  if (margenDias <= cfg.umbralVerdeDias) return 'amarillo';
  return 'verde';
}

const ORDEN: Record<Semaforo, number> = { verde: 0, amarillo: 1, rojo: 2, negro: 3 };
export const gravedadSemaforo = (s: Semaforo) => ORDEN[s];
export const peorSemaforo = (lista: Semaforo[]): Semaforo =>
  lista.reduce<Semaforo>((peor, s) => (ORDEN[s] > ORDEN[peor] ? s : peor), 'verde');
export const enRiesgo = (s: Semaforo) => s !== 'verde';
