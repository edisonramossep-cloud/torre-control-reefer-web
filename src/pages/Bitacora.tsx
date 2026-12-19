// Bitácora de evidencia: registro con sello de tiempo, encadenado por hash, exportable a CSV y PDF.
import { useMemo, useState } from 'react';
import { useApp } from '../state/AppContext';
import { construirBitacora } from '../domain/evidencia';
import { aCsv, verificarCadena, type TipoEntrada } from '../domain/bitacora';
import { descargarTexto } from '../services/exportar';
import { Boton, Tarjeta, Vacio } from '../components/ui';
import { fmtFecha } from '../components/formato';

const TIPOS: Record<TipoEntrada, { t: string; c: string }> = {
  alerta: { t: 'Alerta', c: 'bg-red-100 text-red-900' },
  telemetria: { t: 'Telemetría', c: 'bg-sky-100 text-sky-900' },
  comunicacion: { t: 'Comunicación', c: 'bg-violet-100 text-violet-900' },
  decision: { t: 'Decisión', c: 'bg-emerald-100 text-emerald-900' },
  protocolo: { t: 'Protocolo', c: 'bg-amber-100 text-amber-900' },
  gestion: { t: 'Gestión', c: 'bg-slate-200 text-slate-800' },
  sistema: { t: 'Sistema', c: 'bg-slate-100 text-slate-700' },
};

export default function Bitacora() {
  const { flota, datos, registros, ahora } = useApp();
  const [tipo, setTipo] = useState<TipoEntrada | 'todos'>('todos');
  const [emb, setEmb] = useState('todos');
  const [copiado, setCopiado] = useState('');
  const entradas = useMemo(() => (flota && datos ? construirBitacora(flota, datos, registros) : []), [flota, datos, registros]);
  if (!flota) return null;
  const integra = verificarCadena(entradas);
  const filtradas = entradas.filter((e) => (tipo === 'todos' || e.tipo === tipo) && (emb === 'todos' || e.embarqueId === emb)).reverse();
  const buque = (id?: string) => flota.embarques.find((e) => e.embarque.id === id)?.embarque.buque ?? '—';
  const sel = 'rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Bitácora de evidencia</h1>
          <p className="text-slate-600">Registro automático y manual con sello de tiempo (reloj simulado, UTC). Útil para reclamos a la naviera y a la aseguradora.</p>
        </div>
        <div className="no-imprimir flex gap-2">
          <Boton variante="secundario" onClick={() => {
            // Alternativa a la descarga: copia el CSV al portapapeles (útil si el navegador bloquea descargas).
            navigator.clipboard?.writeText(aCsv(filtradas.slice().reverse()).replace(/^\uFEFF/, ''))
              .then(() => setCopiado('✔ CSV copiado'))
              .catch(() => setCopiado('No se pudo copiar'));
          }}>📋 Copiar CSV</Boton>
          <Boton variante="secundario" onClick={() => descargarTexto(`bitacora_${ahora.toISOString().slice(0, 10)}.csv`, aCsv(filtradas.slice().reverse()))}>⬇ Exportar CSV</Boton>
          <Boton variante="secundario" onClick={() => { try { window.print(); } catch { setCopiado('La impresión no está disponible aquí'); } }}>🖨 Imprimir / PDF</Boton>
        </div>
        {copiado && <span className="no-imprimir w-full text-right text-sm font-semibold text-emerald-800">{copiado}</span>}
      </div>

      <div className="no-imprimir flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 ring-1 ring-slate-200">
        <select className={sel} value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)} aria-label="Tipo">
          <option value="todos">Todos los tipos</option>
          {(Object.keys(TIPOS) as TipoEntrada[]).map((t) => <option key={t} value={t}>{TIPOS[t].t}</option>)}
        </select>
        <select className={sel} value={emb} onChange={(e) => setEmb(e.target.value)} aria-label="Embarque">
          <option value="todos">Todos los embarques</option>
          {flota.embarques.map((e) => <option key={e.embarque.id} value={e.embarque.id}>{e.embarque.buque}</option>)}
        </select>
        <span className={`ml-auto rounded-full px-3 py-1 text-sm font-semibold ${integra ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-900'}`}>
          {integra ? '🔗 Cadena de hash íntegra' : '⚠ Cadena alterada'} · {entradas.length} registros
        </span>
      </div>

      <div className="hidden print:block">
        <h2 className="text-lg font-bold">Torre de Control Reefer — Bitácora de evidencia</h2>
        <p className="text-xs">Generado al {fmtFecha(ahora)} UTC (reloj simulado). Datos simulados con fines académicos.</p>
      </div>

      <Tarjeta>
        {!filtradas.length ? (
          <Vacio>Sin registros.</Vacio>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-3">Fecha (UTC)</th><th className="pr-3">Tipo</th><th className="pr-3">Embarque</th><th className="pr-3">Descripción</th><th className="pr-3">Autor</th><th>Hash</th>
                </tr>
              </thead>
              <tbody>
                {filtradas.map((e) => (
                  <tr key={e.id} className="border-b border-slate-100 align-top">
                    <td className="whitespace-nowrap py-1.5 pr-3 tabular-nums">{fmtFecha(e.fecha)}</td>
                    <td className="pr-3"><span className={`rounded px-2 py-0.5 text-xs font-semibold ${TIPOS[e.tipo].c}`}>{TIPOS[e.tipo].t}</span></td>
                    <td className="whitespace-nowrap pr-3">{buque(e.embarqueId)}</td>
                    <td className="pr-3">{e.descripcion}</td>
                    <td className="whitespace-nowrap pr-3 text-xs text-slate-600">{e.autor}</td>
                    <td className="font-mono text-[11px] text-slate-400">{e.hash}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Tarjeta>
      <p className="text-xs text-slate-500">
        El hash encadena cada registro con el anterior (FNV-1a, no criptográfico): si se altera una entrada, la verificación falla. En producción se usaría SHA-256 y almacenamiento inmutable.
      </p>
    </div>
  );
}
