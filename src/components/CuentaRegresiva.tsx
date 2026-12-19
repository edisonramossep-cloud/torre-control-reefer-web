// Cuenta regresiva hasta una fecha límite según el reloj de simulación.
import { useApp } from '../state/AppContext';
import { fmtCuentaRegresiva, fmtFecha } from './formato';

export function CuentaRegresiva({ limite, grande = false }: { limite: Date | null; grande?: boolean }) {
  const { ahora } = useApp();
  if (!limite) return <span className="text-slate-400">—</span>;
  const ms = limite.getTime() - ahora.getTime();
  const tono = ms < 0 ? 'text-slate-400 line-through' : ms < 48 * 3.6e6 ? 'text-red-700' : ms < 5 * 864e5 ? 'text-amber-700' : 'text-emerald-700';
  return (
    <span className="inline-flex flex-col">
      <span className={`font-bold tabular-nums ${tono} ${grande ? 'text-2xl' : ''}`}>{ms < 0 ? '⛔ ' : '⏱ '}{fmtCuentaRegresiva(ms)}</span>
      <span className="text-xs text-slate-500">límite: {fmtFecha(limite)} UTC</span>
    </span>
  );
}
