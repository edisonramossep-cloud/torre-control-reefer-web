// Tarjeta de una opción del comparador de decisión.
import { useState } from 'react';
import type { OpcionDecision } from '../domain/decision';
import { CuentaRegresiva } from './CuentaRegresiva';
import { Boton } from './ui';
import { fmtUsdCorto } from './formato';

const ICONO: Record<string, string> = { esperar: '⏳', transbordo: '🚢', redestinar: '🧭', venta: '💵', seguro: '🛡' };

export function TarjetaOpcion({ o, mejor, onRegistrar, registrada }: { o: OpcionDecision; mejor: boolean; onRegistrar: (justificacion: string) => void; registrada: boolean }) {
  const [abierta, setAbierta] = useState(false);
  const [just, setJust] = useState('');
  return (
    <div className={`flex flex-col rounded-xl bg-white p-4 shadow-sm ring-1 ${mejor ? 'ring-2 ring-emerald-600' : o.vigente ? 'ring-slate-200' : 'ring-slate-200 opacity-70'}`}>
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-base font-bold leading-snug">
          <span aria-hidden>{ICONO[o.id]} </span>{o.titulo}
        </h3>
        <div className="flex flex-col items-end gap-1">
          {mejor && <span className="rounded bg-emerald-600 px-2 py-0.5 text-[11px] font-bold uppercase text-white">★ Mayor USD neto</span>}
          {o.complementaria && <span className="rounded bg-sky-100 px-2 py-0.5 text-[11px] font-bold uppercase text-sky-800">Complementaria</span>}
          {!o.vigente && <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-bold uppercase text-white">⛔ Ya no ejecutable</span>}
        </div>
      </div>
      <p className="mt-1 text-xs text-slate-600">{o.descripcion}</p>

      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-emerald-50 p-2">
          <dt className="text-[10px] font-semibold uppercase text-emerald-800">USD recuperables</dt>
          <dd className="text-lg font-bold tabular-nums text-emerald-900">{fmtUsdCorto(o.usdRecuperables)}</dd>
        </div>
        <div className="rounded-lg bg-slate-50 p-2">
          <dt className="text-[10px] font-semibold uppercase text-slate-600">Costo</dt>
          <dd className="text-lg font-bold tabular-nums text-slate-800">{fmtUsdCorto(o.costoUsd)}</dd>
        </div>
        <div className="rounded-lg bg-sky-50 p-2">
          <dt className="text-[10px] font-semibold uppercase text-sky-800">Neto estimado</dt>
          <dd className="text-lg font-bold tabular-nums text-sky-900">{fmtUsdCorto(o.netoUsd)}</dd>
        </div>
      </dl>

      <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-slate-50 p-2">
        <span className="text-xs font-semibold uppercase text-slate-600">{o.id === 'seguro' ? 'Plazo de aviso' : 'Punto de no retorno'}</span>
        <CuentaRegresiva limite={o.puntoNoRetorno} />
      </div>
      <div className="mt-1 text-xs text-slate-500">Peor caso: pérdida/costo de {fmtUsdCorto(o.peorCasoUsd)}</div>

      {o.advertencia && <div className="mt-2 rounded-lg bg-amber-50 p-2 text-xs font-medium text-amber-900 ring-1 ring-amber-300">⚠ {o.advertencia}</div>}

      <details className="mt-2 text-xs text-slate-600">
        <summary className="cursor-pointer font-semibold text-violet-800">Supuestos ({o.supuestos.length})</summary>
        <ul className="mt-1 list-disc space-y-0.5 pl-4">{o.supuestos.map((s) => <li key={s}>{s}</li>)}</ul>
      </details>

      <div className="mt-auto pt-3">
        {registrada ? (
          <div className="rounded-lg bg-emerald-600 px-3 py-2 text-center text-sm font-bold text-white">✔ Decisión registrada</div>
        ) : abierta ? (
          <div className="space-y-2">
            <textarea className="w-full rounded-lg border border-slate-300 p-2 text-sm" rows={2} placeholder="Justificación (queda en la bitácora)…" value={just} onChange={(e) => setJust(e.target.value)} />
            <div className="flex gap-2">
              <Boton onClick={() => { onRegistrar(just); setAbierta(false); }}>Confirmar</Boton>
              <Boton variante="secundario" onClick={() => setAbierta(false)}>Cancelar</Boton>
            </div>
          </div>
        ) : (
          <Boton className="w-full" variante={o.vigente ? 'primario' : 'secundario'} onClick={() => setAbierta(true)}>
            {o.complementaria ? 'Registrar aviso al seguro' : 'Registrar esta decisión'}
          </Boton>
        )}
      </div>
    </div>
  );
}
