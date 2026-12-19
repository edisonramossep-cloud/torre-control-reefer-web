// Línea de tiempo del embarque: zarpe → hoy → ETA original → ETA nueva → fin de vida útil.
import { fmtFechaCorta } from './formato';

export interface Hito {
  fecha: Date;
  etiqueta: string;
  color: string;
  /** Marca destacada (línea más gruesa). */
  fuerte?: boolean;
}

const EJE = 96; // posición vertical del eje (px)
// Carriles de etiquetas: arriba-cerca, abajo-cerca, arriba-lejos, abajo-lejos.
const CARRILES = [52, 116, 6, 162];

export function LineaTiempo({ hitos }: { hitos: Hito[] }) {
  const tiempos = hitos.map((h) => h.fecha.getTime());
  const min = Math.min(...tiempos) - 864e5;
  const max = Math.max(...tiempos) + 864e5;
  const pos = (t: number) => ((t - min) / (max - min)) * 100;
  const orden = [...hitos].sort((a, b) => a.fecha.getTime() - b.fecha.getTime());
  const marcas: number[] = [];
  for (let t = Math.ceil(min / (7 * 864e5)) * 7 * 864e5; t < max; t += 7 * 864e5) marcas.push(t);

  return (
    <div className="relative mx-6 h-[210px] select-none" role="img" aria-label="Línea de tiempo del embarque">
      <div className="absolute left-0 right-0 h-1.5 rounded bg-slate-200" style={{ top: EJE - 3 }} />
      {marcas.map((t) => (
        <div key={t} className="absolute -translate-x-1/2 text-[10px] text-slate-400" style={{ left: `${pos(t)}%`, top: EJE + 6 }}>
          {fmtFechaCorta(new Date(t))}
        </div>
      ))}
      {orden.map((h, i) => {
        const top = CARRILES[i % 4];
        const arriba = top < EJE;
        const p = pos(h.fecha.getTime());
        const ancla = p < 8 ? 'translate-x-0' : p > 92 ? '-translate-x-full' : '-translate-x-1/2';
        const lineaTop = arriba ? top + 30 : EJE;
        const lineaAlto = arriba ? EJE - top - 30 : top - EJE;
        return (
          <div key={h.etiqueta + i}>
            <div className="absolute -translate-x-1/2" style={{ left: `${p}%`, top: lineaTop, height: lineaAlto, width: h.fuerte ? 3 : 2, background: h.color }} />
            <div className="absolute h-3.5 w-3.5 -translate-x-1/2 rounded-full ring-2 ring-white" style={{ left: `${p}%`, top: EJE - 7, background: h.color }} />
            <div
              className={`absolute ${ancla} whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold leading-tight text-white shadow`}
              style={{ left: `${p}%`, top, background: h.color }}
            >
              {h.etiqueta}
              <div className="font-normal opacity-90">{fmtFechaCorta(h.fecha)}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
