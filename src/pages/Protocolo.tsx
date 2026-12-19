// Protocolo de contingencia: checklist con plazos que se activa automáticamente.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../state/AppContext';
import { avanceProtocolo, estadoTarea, generarProtocolo, type EstadoTarea, type FaseProtocolo } from '../domain/protocolo';
import { NOMBRE_ROL } from '../domain/evidencia';
import { aFecha } from '../domain/fechas';
import { Boton, Tarjeta, Vacio } from '../components/ui';
import { BadgeSemaforo } from '../components/Semaforo';
import { CuentaRegresiva } from '../components/CuentaRegresiva';
import { fmtFecha } from '../components/formato';

const ESTILO: Record<EstadoTarea, { t: string; c: string }> = {
  completada: { t: '✔ Completada', c: 'bg-emerald-100 text-emerald-900' },
  vencida: { t: '⛔ Vencida', c: 'bg-red-600 text-white' },
  por_vencer: { t: '⏱ Por vencer', c: 'bg-amber-100 text-amber-900' },
  pendiente: { t: '○ Pendiente', c: 'bg-slate-100 text-slate-700' },
};
const FASES: FaseProtocolo[] = ['0-24 h', '24-48 h', 'Día 2-7', 'Continuo'];

function FormComunicacion({ embarqueId }: { embarqueId: string }) {
  const { registrar } = useApp();
  const [canal, setCanal] = useState('Correo');
  const [contraparte, setContraparte] = useState('Naviera');
  const [resumen, setResumen] = useState('');
  const [ok, setOk] = useState(false);
  const inp = 'rounded-lg border border-slate-300 px-2 py-1.5 text-sm';
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <select className={inp} value={canal} onChange={(e) => setCanal(e.target.value)} aria-label="Canal">
          {['Correo', 'Teléfono', 'WhatsApp', 'Carta formal', 'Reunión'].map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className={inp} value={contraparte} onChange={(e) => setContraparte(e.target.value)} aria-label="Contraparte">
          {['Naviera', 'Aseguradora', 'Importador', 'Agente de aduana', 'Remolcador / armador', 'Trader'].map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <textarea className={`${inp} w-full`} rows={3} placeholder="Resumen de la comunicación (qué se pidió, qué se respondió, plazos comprometidos)…" value={resumen} onChange={(e) => { setResumen(e.target.value); setOk(false); }} />
      <div className="flex items-center gap-3">
        <Boton disabled={!resumen.trim()} onClick={() => { registrar('comunicacion', `[${canal} · ${contraparte}] ${resumen.trim()}`, embarqueId); setResumen(''); setOk(true); }}>
          Registrar en bitácora
        </Boton>
        {ok && <span className="text-sm font-semibold text-emerald-700">✔ Registrada con sello de tiempo</span>}
      </div>
    </div>
  );
}

export default function Protocolo() {
  const { id } = useParams();
  const navegar = useNavigate();
  const { flota, ahora, tareasCompletadas, completarTarea, rol } = useApp();
  if (!flota) return null;
  const activos = flota.embarques.filter((e) => e.activacionProtocolo);
  const ev = activos.find((e) => e.embarque.id === id) ?? activos[0];

  if (!ev) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Protocolo de contingencia</h1>
        <Vacio>No hay protocolos activos. Se activan automáticamente cuando un buque se detiene o un embarque pasa a semáforo ROJO.</Vacio>
      </div>
    );
  }

  const emb = ev.embarque;
  const pnr = ev.opciones.filter((o) => !o.complementaria && o.vigente && o.puntoNoRetorno).map((o) => o.puntoNoRetorno!).sort((a, b) => a.getTime() - b.getTime())[0]
    ?? ev.opciones.filter((o) => !o.complementaria && o.puntoNoRetorno).map((o) => o.puntoNoRetorno!).sort((a, b) => b.getTime() - a.getTime())[0];
  const tareas = generarProtocolo(ev.activacionProtocolo!, ev.inicioEvento ?? ev.activacionProtocolo!, ev.poliza, pnr);
  const estados = tareas.map((t) => {
    const c = tareasCompletadas[`${emb.id}:${t.id}`];
    return estadoTarea(t, c ? aFecha(c) : undefined, ahora);
  });
  const avance = avanceProtocolo(estados);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Protocolo de contingencia</h1>
          <p className="text-slate-600">Checklist con plazos. Se activó automáticamente el <strong>{fmtFecha(ev.activacionProtocolo)} UTC</strong>.</p>
        </div>
        {activos.length > 1 && (
          <select className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold" value={emb.id} onChange={(e) => navegar(`/protocolo/${e.target.value}`)} aria-label="Embarque">
            {activos.map((a) => <option key={a.embarque.id} value={a.embarque.id}>{a.embarque.buque}</option>)}
          </select>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <Link to={`/embarque/${emb.id}`} className="text-xl font-bold hover:underline">{emb.buque}</Link>
        <BadgeSemaforo s={ev.semaforo} />
        <div className="min-w-[200px] flex-1">
          <div className="flex justify-between text-sm"><span>Avance</span><strong>{avance} %</strong></div>
          <div className="mt-1 h-3 rounded-full bg-slate-200"><div className="h-3 rounded-full bg-emerald-600 transition-all" style={{ width: `${avance}%` }} /></div>
        </div>
        <div className="text-sm">
          <span className="font-bold text-red-700">{estados.filter((e) => e === 'vencida').length}</span> vencidas ·{' '}
          <span className="font-bold text-amber-700">{estados.filter((e) => e === 'por_vencer').length}</span> por vencer
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-4">
        {FASES.map((fase) => (
          <Tarjeta key={fase} titulo={<span>Fase <span className="rounded bg-slate-800 px-2 py-0.5 text-white">{fase}</span></span>}>
            <ul className="space-y-3">
              {tareas.map((t, i) => ({ t, e: estados[i] })).filter(({ t }) => t.fase === fase).map(({ t, e }) => {
                const clave = `${emb.id}:${t.id}`;
                const hecha = e === 'completada';
                return (
                  <li key={t.id} className={`rounded-lg p-3 ring-1 ${hecha ? 'bg-emerald-50 ring-emerald-200' : e === 'vencida' ? 'bg-red-50 ring-red-300' : 'bg-white ring-slate-200'}`}>
                    <label className="flex cursor-pointer items-start gap-2">
                      <input type="checkbox" className="mt-1 h-4 w-4" checked={hecha} onChange={() => completarTarea(emb.id, t.id, t.texto, !hecha)} />
                      <span className={`text-sm font-medium ${hecha ? 'text-slate-500 line-through' : ''}`}>{t.texto}</span>
                    </label>
                    {t.nota && <div className="mt-1 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">⚠ {t.nota}</div>}
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className={`rounded px-2 py-0.5 font-bold ${ESTILO[e].c}`}>{ESTILO[e].t}</span>
                      <span className={`rounded px-2 py-0.5 ${t.rol === rol ? 'bg-sky-100 font-bold text-sky-900' : 'text-slate-500'}`}>{NOMBRE_ROL[t.rol]}</span>
                    </div>
                    {t.plazo && !hecha && <div className="mt-1 text-xs"><CuentaRegresiva limite={t.plazo} /></div>}
                    {hecha && <div className="mt-1 text-xs text-emerald-800">Completada {fmtFecha(tareasCompletadas[clave])} UTC</div>}
                  </li>
                );
              })}
            </ul>
          </Tarjeta>
        ))}
      </div>

      <Tarjeta titulo="Registrar comunicación (evidencia)">
        <FormComunicacion embarqueId={emb.id} />
      </Tarjeta>
    </div>
  );
}
