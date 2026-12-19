import { dec } from '../domain/fechas';
// Tabla resumen de embarques con semáforo, ETA y exposición.
import { Link } from 'react-router-dom';
import type { EvaluacionEmbarque } from '../domain/motor';
import { BadgeSemaforo } from './Semaforo';
import { fmtDias, fmtFecha, fmtUsdCorto } from './formato';

const ESTADO: Record<string, string> = {
  navegando: '⛴ Navegando',
  detenido: '⚓ Detenido',
  desviado: '↪ Desviado',
  arribado: '✔ Arribado',
};

export function TablaEmbarques({ embarques, umbralDiscrepanciaH }: { embarques: EvaluacionEmbarque[]; umbralDiscrepanciaH: number }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
            <th className="py-2 pr-3">Buque</th>
            <th className="pr-3">Ruta</th>
            <th className="pr-3">Estado</th>
            <th className="pr-3">ETA naviera</th>
            <th className="pr-3">ETA calculada</th>
            <th className="pr-3">Fin vida útil*</th>
            <th className="pr-3 text-right">Margen</th>
            <th className="pr-3">Semáforo</th>
            <th className="pr-3 text-right">Valor FOB</th>
            <th className="text-right">En riesgo</th>
          </tr>
        </thead>
        <tbody>
          {embarques.map((ev) => {
            const disc = ev.activo && ev.discrepanciaHoras > umbralDiscrepanciaH;
            return (
              <tr key={ev.embarque.id} className="border-b border-slate-100 hover:bg-sky-50/50">
                <td className="py-2 pr-3">
                  <Link className="font-semibold text-sky-800 hover:underline" to={`/embarque/${ev.embarque.id}`}>{ev.embarque.buque}</Link>
                  <div className="text-xs text-slate-500">{ev.embarque.naviera} · {ev.contenedores.length} cont.</div>
                </td>
                <td className="pr-3 text-xs">{ev.embarque.puertoOrigen} → {ev.embarque.puertoDestino}</td>
                <td className={`pr-3 whitespace-nowrap ${ev.nav.estado === 'detenido' ? 'font-bold text-red-700' : ''}`}>{ESTADO[ev.nav.estado]}</td>
                <td className="pr-3 whitespace-nowrap tabular-nums">{fmtFecha(ev.etaNaviera)}</td>
                <td className={`pr-3 whitespace-nowrap tabular-nums ${disc ? 'font-bold text-red-700' : ''}`}>
                  {fmtFecha(ev.eta.etaCalculada)}
                  {disc && <div className="text-xs">⚠ Δ {dec((ev.discrepanciaHoras / 24), 1)} d vs naviera</div>}
                </td>
                <td className="pr-3 whitespace-nowrap tabular-nums">{fmtFecha(ev.finVidaPeor, false)}</td>
                <td className="pr-3 text-right tabular-nums">{fmtDias(ev.margenDias)}</td>
                <td className="pr-3"><BadgeSemaforo s={ev.semaforo} /></td>
                <td className="pr-3 text-right tabular-nums">{fmtUsdCorto(ev.valorTotalUsd)}</td>
                <td className="text-right tabular-nums">{ev.valorEnRiesgoUsd > 0 ? fmtUsdCorto(ev.valorEnRiesgoUsd) : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-slate-500">* Fin de vida útil del contenedor más comprometido (peor caso). Margen = fin de vida útil − ETA calculada.</p>
    </div>
  );
}
