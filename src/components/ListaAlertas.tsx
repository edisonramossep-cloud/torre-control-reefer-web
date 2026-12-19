// Lista compacta de alertas priorizadas (severidad, USD, hora de detección).
import { Link } from 'react-router-dom';
import type { Alerta } from '../domain/motor';
import { useApp } from '../state/AppContext';
import { gestionVigente } from '../domain/evidencia';
import { BadgeSeveridad, Vacio } from './ui';
import { fmtFecha, fmtUsdCorto } from './formato';

export function ListaAlertas({ alertas, max = 8 }: { alertas: Alerta[]; max?: number }) {
  const { gestion, ahora } = useApp();
  const abiertas = alertas.filter((a) => a.vigente && gestionVigente(gestion[a.id], ahora)?.estado !== 'cerrada');
  if (!abiertas.length) return <Vacio>Sin alertas abiertas ✔</Vacio>;
  return (
    <ul className="divide-y divide-slate-100">
      {abiertas.slice(0, max).map((a) => (
        <li key={a.id} className="py-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <BadgeSeveridad s={a.severidad} />
                <span className="text-xs text-slate-500">{fmtFecha(a.fechaDeteccion)}</span>
              </div>
              <Link to={`/embarque/${a.embarqueId}`} className="mt-0.5 block font-semibold leading-snug text-slate-900 hover:underline">{a.titulo}</Link>
              <p className="text-xs text-slate-600">{a.detalle}</p>
            </div>
            <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-slate-700">{fmtUsdCorto(a.usdAfectados)}</span>
          </div>
        </li>
      ))}
      {abiertas.length > max && (
        <li className="pt-2 text-sm"><Link to="/alertas" className="font-semibold text-sky-800 hover:underline">Ver las {abiertas.length} alertas →</Link></li>
      )}
    </ul>
  );
}
