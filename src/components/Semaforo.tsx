// Indicador de semáforo: siempre color + ícono + texto (nunca solo color).
import type { Semaforo } from '../domain/tipos';

export const COLOR_SEMAFORO: Record<Semaforo, string> = {
  verde: '#059669',
  amarillo: '#d97706',
  rojo: '#dc2626',
  negro: '#111827',
};

const ESTILO: Record<Semaforo, string> = {
  verde: 'bg-emerald-100 text-emerald-900 ring-emerald-600/40',
  amarillo: 'bg-amber-100 text-amber-900 ring-amber-600/40',
  rojo: 'bg-red-100 text-red-900 ring-red-600/50',
  negro: 'bg-gray-900 text-white ring-gray-900',
};
const ICONO: Record<Semaforo, string> = { verde: '●', amarillo: '▲', rojo: '◆', negro: '✖' };

export function BadgeSemaforo({ s, grande = false }: { s: Semaforo; grande?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-bold uppercase tracking-wide ring-1 ${ESTILO[s]} ${
        grande ? 'px-4 py-1.5 text-base' : 'px-2.5 py-0.5 text-xs'
      }`}
    >
      <span aria-hidden>{ICONO[s]}</span>
      {s}
    </span>
  );
}
