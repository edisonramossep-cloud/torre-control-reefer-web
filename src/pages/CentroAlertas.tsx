// Centro de alertas: tipo, severidad, hora de detección, responsable y estado de gestión.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../state/AppContext';
import type { Severidad, TipoAlerta } from '../domain/motor';
import type { Rol } from '../domain/tipos';
import { NOMBRE_ROL, gestionVigente, type EstadoAlerta } from '../domain/evidencia';
import { BadgeSeveridad, Tarjeta, Vacio } from '../components/ui';
import { fmtFecha, fmtUsdCorto } from '../components/formato';
import { horasEntre } from '../domain/fechas';

export const NOMBRE_TIPO: Record<TipoAlerta, string> = {
  detencion: 'Buque detenido',
  discrepancia_eta: 'Discrepancia de ETA',
  semaforo: 'Semáforo de vida útil',
  sin_senal: 'Sin señal',
  temperatura: 'Temperatura',
  sin_energia: 'Sin energía',
  campos_faltantes: 'Datos incompletos',
  concentracion: 'Concentración',
  punto_no_retorno: 'Punto de no retorno',
};

const ESTADOS: { v: EstadoAlerta; t: string; clase: string }[] = [
  { v: 'nueva', t: 'Nueva', clase: 'bg-red-50 text-red-800 ring-red-300' },
  { v: 'en_gestion', t: 'En gestión', clase: 'bg-amber-50 text-amber-900 ring-amber-300' },
  { v: 'cerrada', t: 'Cerrada', clase: 'bg-emerald-50 text-emerald-800 ring-emerald-300' },
];

export default function CentroAlertas() {
  const { flota, gestion, cambiarGestion, ahora, rol } = useApp();
  const [fEstado, setFEstado] = useState<'abiertas' | EstadoAlerta | 'todas'>('abiertas');
  const [fSev, setFSev] = useState<Severidad | 'todas'>('todas');
  const [fEmb, setFEmb] = useState('todos');
  const [verSuperadas, setVerSuperadas] = useState(false);
  const [soloMias, setSoloMias] = useState(false);
  if (!flota) return null;

  const filas = flota.alertas
    .map((a) => {
      const g = gestionVigente(gestion[a.id], ahora);
      return { a, estado: g?.estado ?? ('nueva' as EstadoAlerta), responsable: g?.responsable ?? a.responsableSugerido };
    })
    .filter(({ a, estado, responsable }) =>
      (verSuperadas || a.vigente) &&
      (fEstado === 'todas' || (fEstado === 'abiertas' ? estado !== 'cerrada' : estado === fEstado)) &&
      (fSev === 'todas' || a.severidad === fSev) &&
      (fEmb === 'todos' || a.embarqueId === fEmb) &&
      (!soloMias || responsable === rol),
    );

  const cuenta = (e: EstadoAlerta) => flota.alertas.filter((a) => a.vigente && (gestionVigente(gestion[a.id], ahora)?.estado ?? 'nueva') === e).length;
  const sel = 'rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold">Centro de alertas</h1>
        <div className="flex gap-2 text-sm">
          {ESTADOS.map((e) => (
            <span key={e.v} className={`rounded-full px-3 py-1 font-semibold ring-1 ${e.clase}`}>{e.t}: {cuenta(e.v)}</span>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 ring-1 ring-slate-200">
        <select className={sel} value={fEstado} onChange={(e) => setFEstado(e.target.value as typeof fEstado)} aria-label="Estado">
          <option value="abiertas">Abiertas (nuevas + en gestión)</option>
          <option value="nueva">Nuevas</option>
          <option value="en_gestion">En gestión</option>
          <option value="cerrada">Cerradas</option>
          <option value="todas">Todas</option>
        </select>
        <select className={sel} value={fSev} onChange={(e) => setFSev(e.target.value as typeof fSev)} aria-label="Severidad">
          <option value="todas">Toda severidad</option>
          <option value="critica">Crítica</option><option value="alta">Alta</option><option value="media">Media</option><option value="baja">Baja</option>
        </select>
        <select className={sel} value={fEmb} onChange={(e) => setFEmb(e.target.value)} aria-label="Embarque">
          <option value="todos">Todos los embarques</option>
          {flota.embarques.map((e) => <option key={e.embarque.id} value={e.embarque.id}>{e.embarque.buque}</option>)}
        </select>
        <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={soloMias} onChange={(e) => setSoloMias(e.target.checked)} /> Solo de mi rol</label>
        <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={verSuperadas} onChange={(e) => setVerSuperadas(e.target.checked)} /> Mostrar superadas/históricas</label>
        <span className="ml-auto text-sm text-slate-500">{filas.length} alertas</span>
      </div>

      <Tarjeta>
        {!filas.length ? (
          <Vacio>No hay alertas con estos filtros.</Vacio>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-3">Severidad</th><th className="pr-3">Tipo</th><th className="pr-3">Alerta</th>
                  <th className="pr-3">Detección</th><th className="pr-3 text-right">USD</th><th className="pr-3">Responsable</th><th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {filas.map(({ a, estado, responsable }) => (
                  <tr key={a.id} className={`border-b border-slate-100 align-top ${a.vigente ? '' : 'opacity-60'}`}>
                    <td className="py-2 pr-3"><BadgeSeveridad s={a.severidad} /></td>
                    <td className="pr-3 whitespace-nowrap text-xs font-semibold text-slate-600">{NOMBRE_TIPO[a.tipo]}</td>
                    <td className="pr-3">
                      <Link to={`/embarque/${a.embarqueId}`} className="font-semibold hover:underline">{a.titulo}</Link>
                      {!a.vigente && <span className="ml-2 rounded bg-slate-200 px-1.5 text-[11px] font-semibold">superada</span>}
                      <div className="text-xs text-slate-600">{a.detalle}</div>
                    </td>
                    <td className="pr-3 whitespace-nowrap text-xs tabular-nums">
                      {fmtFecha(a.fechaDeteccion)}
                      <div className="text-slate-500">inicio {fmtFecha(a.inicioCondicion)} (+{Math.round(horasEntre(a.inicioCondicion, a.fechaDeteccion))} h)</div>
                    </td>
                    <td className="pr-3 text-right tabular-nums">{fmtUsdCorto(a.usdAfectados)}</td>
                    <td className="pr-3">
                      <select className="rounded border border-slate-300 px-1 py-1 text-xs" value={responsable} aria-label="Responsable"
                        onChange={(e) => cambiarGestion(a.id, a.titulo, a.embarqueId, estado, e.target.value as Rol)}>
                        {(Object.keys(NOMBRE_ROL) as Rol[]).map((r) => <option key={r} value={r}>{NOMBRE_ROL[r]}</option>)}
                      </select>
                    </td>
                    <td>
                      <div className="flex gap-1">
                        {ESTADOS.map((e) => (
                          <button key={e.v} onClick={() => cambiarGestion(a.id, a.titulo, a.embarqueId, e.v, responsable)}
                            className={`rounded px-2 py-1 text-xs font-semibold ring-1 ${estado === e.v ? e.clase : 'bg-white text-slate-400 ring-slate-200 hover:text-slate-700'}`}>
                            {e.t}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Tarjeta>
      <p className="text-xs text-slate-500">
        La hora de detección incluye la latencia de la fuente (AIS satelital ≈ 2 h; ciclo de validación horario). Cada cambio de estado queda registrado en la bitácora con sello de tiempo.
      </p>
    </div>
  );
}
