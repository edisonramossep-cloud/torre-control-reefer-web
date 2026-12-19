// Validación de datos de entrada: ETA, señal, temperatura y campos faltantes (funciones puras).
import type { Configuracion, Contenedor, Embarque, Producto } from './tipos';
import { horasEntre } from './fechas';

export interface ResultadoEta {
  discrepanciaHoras: number;
  hayDiscrepancia: boolean;
}

/** Compara la ETA de la naviera con la calculada por posición y velocidad. */
export function validarEta(etaNaviera: Date, etaCalculada: Date, umbralHoras: number): ResultadoEta {
  const discrepanciaHoras = Math.abs(horasEntre(etaNaviera, etaCalculada));
  return { discrepanciaHoras, hayDiscrepancia: discrepanciaHoras > umbralHoras };
}

export interface ResultadoSenal {
  horasSinSenal: number;
  sinSenal: boolean;
}

/** Alerta "sin señal" si la última lectura tiene más de `umbralHoras`. Sin lecturas = sin señal. */
export function validarSenal(ultimaSenal: Date | null, ahora: Date, umbralHoras: number): ResultadoSenal {
  if (!ultimaSenal) return { horasSinSenal: Infinity, sinSenal: true };
  const horasSinSenal = Math.max(0, horasEntre(ultimaSenal, ahora));
  return { horasSinSenal, sinSenal: horasSinSenal > umbralHoras };
}

export interface ResultadoTemperatura {
  fueraRango: boolean;
  /** Grados fuera del rango (positivo = sobre el máximo, negativo = bajo el mínimo). */
  desvioC: number;
}

export function validarTemperatura(tempC: number, producto: Producto, cfg: Pick<Configuracion, 'rangoTemperatura'>): ResultadoTemperatura {
  const { min, max } = cfg.rangoTemperatura[producto];
  if (tempC > max) return { fueraRango: true, desvioC: tempC - max };
  if (tempC < min) return { fueraRango: true, desvioC: tempC - min };
  return { fueraRango: false, desvioC: 0 };
}

const vacio = (v: unknown) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '');

/** Lista de campos obligatorios ausentes en un contenedor. */
export function camposFaltantesContenedor(c: Contenedor): string[] {
  const faltan: string[] = [];
  if (vacio(c.fechaCosecha)) faltan.push('fecha de cosecha');
  if (vacio(c.valorFobUsd)) faltan.push('valor FOB');
  if (vacio(c.importador)) faltan.push('importador');
  if (vacio(c.precioDestinoUsdCaja)) faltan.push('precio de destino');
  if (!c.cajas || c.cajas <= 0) faltan.push('cajas');
  return faltan;
}

/** Lista de campos obligatorios ausentes en un embarque. */
export function camposFaltantesEmbarque(e: Embarque): string[] {
  const faltan: string[] = [];
  if (vacio(e.buque)) faltan.push('buque');
  if (vacio(e.naviera)) faltan.push('naviera');
  if (vacio(e.fechaZarpe)) faltan.push('fecha de zarpe');
  if (!e.etasNaviera?.length) faltan.push('ETA naviera');
  if (!e.ruta || e.ruta.length < 2) faltan.push('ruta');
  if (vacio(e.polizaId)) faltan.push('póliza');
  return faltan;
}
