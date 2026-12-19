// Hitos de la línea de tiempo de un embarque (compartido por detalle y modo demo).
import type { EvaluacionEmbarque } from '../domain/motor';
import { aFecha } from '../domain/fechas';
import type { Hito } from './LineaTiempo';

export function hitosEmbarque(ev: EvaluacionEmbarque, ahora: Date): Hito[] {
  const emb = ev.embarque;
  const etaOriginal = aFecha(emb.etasNaviera[0].eta);
  const hitos: Hito[] = [
    { fecha: aFecha(emb.fechaZarpe), etiqueta: 'Zarpe', color: '#334155' },
    { fecha: ahora, etiqueta: 'Hoy', color: '#0369a1', fuerte: true },
    { fecha: etaOriginal, etiqueta: 'ETA original', color: '#64748b' },
  ];
  if (Math.abs(ev.etaNaviera.getTime() - etaOriginal.getTime()) > 3.6e6) hitos.push({ fecha: ev.etaNaviera, etiqueta: 'ETA naviera actual', color: '#a16207' });
  if (Math.abs(ev.eta.etaCalculada.getTime() - etaOriginal.getTime()) > 3.6e6 || ev.nav.estado === 'detenido')
    hitos.push({ fecha: ev.eta.etaCalculada, etiqueta: ev.nav.estado === 'arribado' ? 'Arribo' : 'ETA calculada (nueva)', color: '#c2410c', fuerte: true });
  if (ev.finVidaPeor) hitos.push({ fecha: ev.finVidaPeor, etiqueta: 'Fin vida útil', color: '#111827', fuerte: true });
  if (ev.requiereDecision && ev.proximoPnr?.puntoNoRetorno) hitos.push({ fecha: ev.proximoPnr.puntoNoRetorno, etiqueta: 'Punto de no retorno', color: '#dc2626', fuerte: true });
  if (ev.inicioEvento) hitos.push({ fecha: ev.inicioEvento, etiqueta: 'Falla', color: '#b91c1c' });
  return hitos;
}
