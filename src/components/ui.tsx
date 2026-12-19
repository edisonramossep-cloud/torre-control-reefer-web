// Componentes de interfaz reutilizables.
import type { ReactNode } from 'react';
import type { Severidad } from '../domain/motor';

export function Tarjeta({ titulo, children, accion, className = '' }: { titulo?: ReactNode; children: ReactNode; accion?: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 ${className}`}>
      {(titulo || accion) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {titulo && <h2 className="text-base font-semibold text-slate-800">{titulo}</h2>}
          {accion}
        </div>
      )}
      {children}
    </section>
  );
}

export function Kpi({ etiqueta, valor, detalle, tono = 'normal' }: { etiqueta: string; valor: ReactNode; detalle?: ReactNode; tono?: 'normal' | 'alerta' | 'critico' }) {
  const borde = tono === 'critico' ? 'border-l-red-600' : tono === 'alerta' ? 'border-l-amber-500' : 'border-l-sky-700';
  return (
    <div className={`rounded-xl border-l-4 bg-white p-4 shadow-sm ring-1 ring-slate-200 ${borde}`}>
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{etiqueta}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 md:text-3xl">{valor}</div>
      {detalle && <div className="mt-1 text-sm text-slate-600">{detalle}</div>}
    </div>
  );
}

const SEV: Record<Severidad, { clase: string; icono: string; texto: string }> = {
  critica: { clase: 'bg-red-600 text-white', icono: '⬣', texto: 'Crítica' },
  alta: { clase: 'bg-orange-100 text-orange-900 ring-1 ring-orange-400', icono: '▲', texto: 'Alta' },
  media: { clase: 'bg-amber-50 text-amber-900 ring-1 ring-amber-300', icono: '●', texto: 'Media' },
  baja: { clase: 'bg-slate-100 text-slate-700 ring-1 ring-slate-300', icono: '○', texto: 'Baja' },
};

export function BadgeSeveridad({ s }: { s: Severidad }) {
  const v = SEV[s];
  return (
    <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-bold ${v.clase}`}>
      <span aria-hidden>{v.icono}</span>
      {v.texto}
    </span>
  );
}

export function Supuesto({ children = 'SUPUESTO' }: { children?: ReactNode }) {
  return <span className="ml-1 rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-violet-800">{children}</span>;
}

export function Boton({
  children, onClick, variante = 'primario', disabled, className = '', title,
}: { children: ReactNode; onClick?: () => void; variante?: 'primario' | 'secundario' | 'peligro' | 'fantasma'; disabled?: boolean; className?: string; title?: string }) {
  const v = {
    primario: 'bg-sky-800 text-white hover:bg-sky-900',
    secundario: 'bg-white text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50',
    peligro: 'bg-red-600 text-white hover:bg-red-700',
    fantasma: 'text-sky-800 hover:bg-sky-50',
  }[variante];
  return (
    <button type="button" title={title} onClick={onClick} disabled={disabled}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${v} ${className}`}>
      {children}
    </button>
  );
}

export function Vacio({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-slate-500">{children}</div>;
}
