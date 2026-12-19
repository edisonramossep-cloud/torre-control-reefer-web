// USD expuestos y concentración de riesgo (funciones puras).
import type { Semaforo } from './tipos';
import { enRiesgo } from './vidaUtil';

export interface ItemValor {
  embarqueId: string;
  importador: string;
  valorUsd: number;
  semaforo: Semaforo;
}

export interface Exposicion {
  totalUsd: number;
  porEmbarque: Record<string, number>;
  porImportador: Record<string, number>;
}

/** Suma el valor de los contenedores en riesgo (semáforo distinto de verde). */
export function calcularExposicion(items: ItemValor[]): Exposicion {
  const res: Exposicion = { totalUsd: 0, porEmbarque: {}, porImportador: {} };
  for (const it of items) {
    if (!enRiesgo(it.semaforo)) continue;
    res.totalUsd += it.valorUsd;
    res.porEmbarque[it.embarqueId] = (res.porEmbarque[it.embarqueId] ?? 0) + it.valorUsd;
    const imp = it.importador || 'Sin importador';
    res.porImportador[imp] = (res.porImportador[imp] ?? 0) + it.valorUsd;
  }
  return res;
}

export interface ConcentracionBuque {
  buque: string;
  embarqueId: string;
  valorUsd: number;
  porcentaje: number;
  excede: boolean;
}

/** % del valor de la temporada en cada buque; marca los que superan el umbral. */
export function calcularConcentracion(
  valores: { embarqueId: string; buque: string; valorUsd: number }[],
  umbralPct: number,
): ConcentracionBuque[] {
  const total = valores.reduce((s, v) => s + v.valorUsd, 0);
  const porBuque = new Map<string, ConcentracionBuque>();
  for (const v of valores) {
    const actual = porBuque.get(v.buque) ?? { buque: v.buque, embarqueId: v.embarqueId, valorUsd: 0, porcentaje: 0, excede: false };
    actual.valorUsd += v.valorUsd;
    porBuque.set(v.buque, actual);
  }
  return [...porBuque.values()]
    .map((c) => {
      const porcentaje = total > 0 ? (c.valorUsd / total) * 100 : 0;
      return { ...c, porcentaje, excede: porcentaje > umbralPct };
    })
    .sort((a, b) => b.porcentaje - a.porcentaje);
}
