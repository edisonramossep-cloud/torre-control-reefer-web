// Configuración por defecto. Los valores marcados como SUPUESTO deben validarse con datos reales.
import type { Configuracion } from './tipos';

export const CONFIG_POR_DEFECTO: Configuracion = {
  umbralVerdeDias: 7,
  umbralAmarilloDias: 3,
  // SUPUESTO: vida útil comercial desde la cosecha, en días.
  vidaUtilDias: { cereza: 40, arandano: 50 },
  rangoTemperatura: {
    cereza: { min: -0.5, max: 1 },
    arandano: { min: -0.5, max: 1.5 },
  },
  discrepanciaEtaHoras: 24,
  sinSenalHoras: 6,
  concentracionMaxPct: 25,
  diasReparacionSupuestos: 7, // SUPUESTO
  diasMinimosComercializacion: 3, // SUPUESTO
  decision: {
    probReparacionATiempoPct: 50, // SUPUESTO
    diasMovilizacionTransbordo: 3, // SUPUESTO
    diasOperacionTransbordo: 2, // SUPUESTO
    costoTransbordoBaseUsd: 150_000, // SUPUESTO
    costoTransbordoPorContenedorUsd: 4_500, // SUPUESTO
    mermaTransbordoPct: 10, // SUPUESTO
    descuentoVentaAnticipadaPct: 45, // SUPUESTO
    diasVidaMinimaComprador: 10, // SUPUESTO
    gastosVentaAnticipadaPct: 2, // SUPUESTO
  },
};

/** Mezcla una configuración guardada (posiblemente incompleta o antigua) con los valores por defecto. */
export function normalizarConfiguracion(parcial: unknown): Configuracion {
  const p = (parcial && typeof parcial === 'object' ? parcial : {}) as Partial<Configuracion>;
  const d = CONFIG_POR_DEFECTO;
  return {
    ...d,
    ...p,
    vidaUtilDias: { ...d.vidaUtilDias, ...(p.vidaUtilDias ?? {}) },
    rangoTemperatura: {
      cereza: { ...d.rangoTemperatura.cereza, ...(p.rangoTemperatura?.cereza ?? {}) },
      arandano: { ...d.rangoTemperatura.arandano, ...(p.rangoTemperatura?.arandano ?? {}) },
    },
    decision: { ...d.decision, ...(p.decision ?? {}) },
  };
}
