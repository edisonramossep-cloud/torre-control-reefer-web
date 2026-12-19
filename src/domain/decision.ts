import { dec } from './fechas';
// Motor de decisión: opciones cuantificadas en USD y punto de no retorno de cada alternativa.
// Todas las cifras son estimaciones con supuestos visibles; no reemplazan el juicio comercial.
import type { MercadoAlternativo, ParametrosDecision, Poliza } from './tipos';
import { diasEntre, sumarDias, sumarHoras } from './fechas';

export type IdOpcion = 'esperar' | 'transbordo' | 'redestinar' | 'venta' | 'seguro';

export interface ContextoDecision {
  ahora: Date;
  valorTotalUsd: number;
  nContenedores: number;
  /** Fin de vida útil del contenedor más comprometido (peor caso). */
  finVidaUtil: Date;
  /** Días de navegación que faltan hasta el destino original, a velocidad de servicio. */
  diasNavegacionRestante: number;
  detenido: boolean;
  /** Inicio del evento (falla/detención) que origina la contingencia. */
  inicioEvento: Date | null;
  diasMinimosComercializacion: number;
  poliza: Poliza | undefined;
  mercados: MercadoAlternativo[];
  params: ParametrosDecision;
}

export interface OpcionDecision {
  id: IdOpcion;
  titulo: string;
  descripcion: string;
  usdRecuperables: number;
  costoUsd: number;
  netoUsd: number;
  /** Última fecha en que la opción todavía se puede ejecutar. */
  puntoNoRetorno: Date | null;
  /** true si aún no se pasa el punto de no retorno. */
  vigente: boolean;
  /** Pérdida en el peor escenario de esta opción. */
  peorCasoUsd: number;
  supuestos: string[];
  advertencia?: string;
  /** Solo para redestinar: el mercado evaluado. */
  mercado?: MercadoAlternativo;
  /** Opción complementaria (no excluyente), como el reclamo al seguro. */
  complementaria?: boolean;
}

const fmtUsd = (n: number) => `US$ ${Math.round(n).toLocaleString('es-CL')}`;

/**
 * Punto de no retorno genérico: última fecha para iniciar una alternativa que tarda `diasEjecucion`
 * en dejar la fruta en destino con al menos `diasMinimos` de vida útil.
 */
export function puntoNoRetorno(finVidaUtil: Date, diasEjecucion: number, diasMinimos: number): Date {
  return sumarDias(finVidaUtil, -(diasEjecucion + diasMinimos));
}

/** Días (con decimales) que faltan para una fecha límite; negativo si ya pasó. */
export function diasHasta(ahora: Date, limite: Date | null): number | null {
  return limite ? diasEntre(ahora, limite) : null;
}

export function opcionEsperar(ctx: ContextoDecision): OpcionDecision {
  const p = ctx.params;
  const pnr = puntoNoRetorno(ctx.finVidaUtil, ctx.diasNavegacionRestante, ctx.diasMinimosComercializacion);
  const vigente = ctx.ahora < pnr;
  const prob = ctx.detenido ? p.probReparacionATiempoPct / 100 : 1;
  const usd = vigente ? ctx.valorTotalUsd * prob : 0;
  return {
    id: 'esperar',
    titulo: ctx.detenido ? 'Esperar la reparación' : 'Continuar el viaje',
    descripcion: ctx.detenido
      ? 'Mantener la carga a bordo hasta que la naviera repare el motor. El punto de no retorno es la última fecha en que el buque debe reanudar la navegación.'
      : 'Mantener el plan original y monitorear.',
    usdRecuperables: usd,
    costoUsd: 0,
    netoUsd: usd,
    puntoNoRetorno: pnr,
    vigente,
    peorCasoUsd: ctx.valorTotalUsd,
    supuestos: [
      ctx.detenido
        ? `Probabilidad de que la reparación termine antes del punto de no retorno: ${p.probReparacionATiempoPct} % (SUPUESTO; valor esperado).`
        : 'El buque mantiene la velocidad de servicio.',
      `Navegación restante: ${dec(ctx.diasNavegacionRestante, 1)} días a velocidad de servicio.`,
      `Se exigen ${ctx.diasMinimosComercializacion} días de vida útil al arribo para comercializar.`,
    ],
    advertencia: ctx.detenido
      ? `Si la reparación se atrasa más allá del punto de no retorno, la pérdida puede ser total (${fmtUsd(ctx.valorTotalUsd)}). Caso Kriti Rex (1991): se esperó la reparación y se perdió toda la carga.`
      : undefined,
  };
}

export function opcionTransbordo(ctx: ContextoDecision): OpcionDecision {
  const p = ctx.params;
  const dias = p.diasMovilizacionTransbordo + p.diasOperacionTransbordo + ctx.diasNavegacionRestante;
  const pnr = puntoNoRetorno(ctx.finVidaUtil, dias, ctx.diasMinimosComercializacion);
  const vigente = ctx.ahora < pnr;
  const costo = p.costoTransbordoBaseUsd + p.costoTransbordoPorContenedorUsd * ctx.nContenedores;
  const usd = vigente ? ctx.valorTotalUsd * (1 - p.mermaTransbordoPct / 100) : 0;
  return {
    id: 'transbordo',
    titulo: 'Transbordo a otro buque / puerto de refugio',
    descripcion: 'Remolque o desvío a un puerto de refugio y transbordo de los contenedores a un buque de reemplazo con enchufes reefer.',
    usdRecuperables: usd,
    costoUsd: costo,
    netoUsd: usd - (vigente ? costo : 0),
    puntoNoRetorno: pnr,
    vigente,
    peorCasoUsd: costo,
    supuestos: [
      `Movilización del remolcador/buque de reemplazo: ${p.diasMovilizacionTransbordo} días (SUPUESTO).`,
      `Operación de transbordo: ${p.diasOperacionTransbordo} días (SUPUESTO).`,
      `Costo: ${fmtUsd(p.costoTransbordoBaseUsd)} fijo + ${fmtUsd(p.costoTransbordoPorContenedorUsd)} por contenedor (SUPUESTO).`,
      `Merma de calidad/precio por manipulación: ${p.mermaTransbordoPct} % (SUPUESTO).`,
      `Tiempo total hasta destino: ${dec(dias, 1)} días.`,
    ],
  };
}

export function opcionesRedestino(ctx: ContextoDecision): OpcionDecision[] {
  const p = ctx.params;
  return ctx.mercados.map((m) => {
    const diasPrevios = ctx.detenido ? p.diasMovilizacionTransbordo + p.diasOperacionTransbordo : 0;
    const dias = Math.max(0, diasPrevios + ctx.diasNavegacionRestante + m.diasTransitoDelta);
    const pnr = puntoNoRetorno(ctx.finVidaUtil, dias, ctx.diasMinimosComercializacion);
    const vigente = ctx.ahora < pnr;
    const costoTransbordo = ctx.detenido ? p.costoTransbordoBaseUsd + p.costoTransbordoPorContenedorUsd * ctx.nContenedores : 0;
    const costo = m.costoDesvioUsdPorContenedor * ctx.nContenedores + costoTransbordo;
    const merma = ctx.detenido ? p.mermaTransbordoPct / 100 : 0;
    const usd = vigente ? ctx.valorTotalUsd * (m.precioRelativoPct / 100) * (1 - merma) : 0;
    return {
      id: 'redestinar' as const,
      titulo: `Redestinar a ${m.puerto} (${m.pais})`,
      descripcion: m.notas,
      usdRecuperables: usd,
      costoUsd: costo,
      netoUsd: usd - (vigente ? costo : 0),
      puntoNoRetorno: pnr,
      vigente,
      peorCasoUsd: costo,
      mercado: m,
      supuestos: [
        `Precio relativo al destino original: ${m.precioRelativoPct} % (SUPUESTO de mercado).`,
        `Tránsito: ${m.diasTransitoDelta >= 0 ? '+' : ''}${m.diasTransitoDelta} días respecto del destino original.`,
        `Costo de desvío: ${fmtUsd(m.costoDesvioUsdPorContenedor)} por contenedor${ctx.detenido ? ' + costo de transbordo (buque detenido)' : ''}.`,
        `Tiempo total hasta el mercado: ${dec(dias, 1)} días.`,
      ],
    };
  });
}

export function opcionVentaAnticipada(ctx: ContextoDecision): OpcionDecision {
  const p = ctx.params;
  // El comprador exige recibir fruta con al menos N días de vida útil al firmar.
  const pnr = sumarDias(ctx.finVidaUtil, -p.diasVidaMinimaComprador);
  const vigente = ctx.ahora < pnr;
  const usd = vigente ? ctx.valorTotalUsd * (1 - p.descuentoVentaAnticipadaPct / 100) : 0;
  const costo = vigente ? ctx.valorTotalUsd * (p.gastosVentaAnticipadaPct / 100) : 0;
  return {
    id: 'venta',
    titulo: 'Venta anticipada con descuento',
    descripcion: 'Vender la carga en tránsito a un trader o al mismo importador con descuento, traspasando el riesgo del retraso.',
    usdRecuperables: usd,
    costoUsd: costo,
    netoUsd: usd - costo,
    puntoNoRetorno: pnr,
    vigente,
    peorCasoUsd: ctx.valorTotalUsd * (p.descuentoVentaAnticipadaPct / 100),
    supuestos: [
      `Descuento exigido por el comprador: ${p.descuentoVentaAnticipadaPct} % (SUPUESTO).`,
      `El comprador exige al menos ${p.diasVidaMinimaComprador} días de vida útil restante al cerrar (SUPUESTO).`,
      `Gastos legales/comerciales: ${p.gastosVentaAnticipadaPct} % (SUPUESTO).`,
    ],
  };
}

export function opcionSeguro(ctx: ContextoDecision): OpcionDecision {
  const pol = ctx.poliza;
  const base = ctx.inicioEvento ?? ctx.ahora;
  const pnr = pol ? sumarHoras(base, pol.plazoAvisoHoras) : null;
  const vigente = pnr ? ctx.ahora < pnr : false;
  const cubre = pol && !pol.excluyeRetraso;
  const usd = cubre && vigente ? Math.max(0, (ctx.valorTotalUsd * pol.coberturaPct) / 100 - pol.deducibleUsd) : 0;
  return {
    id: 'seguro',
    titulo: 'Activar el reclamo al seguro',
    descripcion: pol ? `${pol.aseguradora} · ${pol.cobertura}` : 'Sin póliza asociada.',
    usdRecuperables: usd,
    costoUsd: 0,
    netoUsd: usd,
    puntoNoRetorno: pnr,
    vigente,
    peorCasoUsd: ctx.valorTotalUsd,
    complementaria: true,
    supuestos: pol
      ? [
          `Plazo de aviso a la aseguradora: ${pol.plazoAvisoHoras} h desde el evento.`,
          `Cobertura ${pol.coberturaPct} %, deducible ${fmtUsd(pol.deducibleUsd)}.`,
          'Es complementaria: se avisa siempre, junto con la opción operativa elegida.',
        ]
      : ['No hay póliza registrada para este embarque.'],
    advertencia: pol?.excluyeRetraso
      ? 'ATENCIÓN: la póliza EXCLUYE las pérdidas causadas por retraso (p. ej. cláusula 4.5 de las Institute Cargo Clauses). Un reclamo por deterioro debido a la demora probablemente será rechazado. Igual hay que avisar dentro del plazo para preservar derechos (daño físico, avería gruesa).'
      : undefined,
  };
}

/** Evalúa todas las opciones. Las operativas se ordenan por USD netos (vigentes primero). */
export function evaluarOpciones(ctx: ContextoDecision): OpcionDecision[] {
  const redestinos = opcionesRedestino(ctx).sort((a, b) => b.netoUsd - a.netoUsd);
  const operativas = [opcionEsperar(ctx), opcionTransbordo(ctx), ...(redestinos.length ? [redestinos[0]] : []), opcionVentaAnticipada(ctx)];
  operativas.sort((a, b) => Number(b.vigente) - Number(a.vigente) || b.netoUsd - a.netoUsd);
  return [...operativas, opcionSeguro(ctx)];
}

/** Mejor opción operativa vigente (por USD netos), o null si ya no queda ninguna. */
export function mejorOpcion(opciones: OpcionDecision[]): OpcionDecision | null {
  const vigentes = opciones.filter((o) => o.vigente && !o.complementaria);
  return vigentes.length ? vigentes.reduce((a, b) => (b.netoUsd > a.netoUsd ? b : a)) : null;
}

/** Punto de no retorno más próximo entre las opciones operativas todavía vigentes. */
export function proximoPuntoNoRetorno(opciones: OpcionDecision[]): OpcionDecision | null {
  const vigentes = opciones.filter((o) => o.vigente && o.puntoNoRetorno);
  if (!vigentes.length) return null;
  return vigentes.reduce((a, b) => (b.puntoNoRetorno!.getTime() < a.puntoNoRetorno!.getTime() ? b : a));
}
