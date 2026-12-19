// Estructura general: banner académico, cabecera con rol y reloj, navegación.
import type { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { AHORA_POR_DEFECTO, useApp } from '../state/AppContext';
import type { Rol } from '../domain/tipos';
import { NOMBRE_ROL } from '../domain/evidencia';
import { fmtFecha } from './formato';
import { MS_HORA } from '../domain/fechas';

/** Vista inicial de cada rol. */
export const INICIO_ROL: Record<Rol, string> = {
  analista: '/',
  comercial: '/decision',
  finanzas: '/exposicion',
};

const NAV = [
  { a: '/', t: 'Panel general' },
  { a: '/alertas', t: 'Alertas' },
  { a: '/decision', t: 'Decisión' },
  { a: '/protocolo', t: 'Protocolo' },
  { a: '/exposicion', t: 'Exposición y seguros' },
  { a: '/bitacora', t: 'Bitácora' },
  { a: '/configuracion', t: 'Configuración' },
  { a: '/demo', t: '▶ Caso Saltoro' },
];

function Reloj() {
  const { ahora, setAhora, reproduciendo, setReproduciendo, velocidad, setVelocidad } = useApp();
  const mover = (h: number) => setAhora(new Date(ahora.getTime() + h * MS_HORA));
  const btn = 'rounded px-2 py-1 text-xs font-semibold bg-white/10 hover:bg-white/20';
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-white/10 px-2 py-1.5">
      <span className="text-[11px] uppercase tracking-wide text-sky-200">Reloj simulado</span>
      <span className="font-mono text-sm font-bold tabular-nums">{fmtFecha(ahora)} UTC</span>
      <button className={btn} onClick={() => mover(-24)} title="Retroceder 1 día">−1 d</button>
      <button className={btn} onClick={() => mover(6)} title="Avanzar 6 horas">+6 h</button>
      <button className={btn} onClick={() => mover(24)} title="Avanzar 1 día">+1 d</button>
      <button className={`${btn} min-w-[2.2rem]`} onClick={() => setReproduciendo(!reproduciendo)} title={reproduciendo ? 'Pausar' : 'Reproducir'}>
        {reproduciendo ? '❚❚' : '▶'}
      </button>
      <select
        aria-label="Velocidad del reloj"
        className="rounded bg-white/10 px-1 py-1 text-xs"
        value={velocidad}
        onChange={(e) => setVelocidad(Number(e.target.value))}
      >
        {[1, 6, 12, 24, 48].map((v) => (
          <option key={v} value={v} className="text-slate-900">{v} h/s</option>
        ))}
      </select>
      <button className={btn} onClick={() => { setReproduciendo(false); setAhora(AHORA_POR_DEFECTO); }} title="Volver al reloj por defecto">↺</button>
    </div>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const { rol, setRol, flota, gestion } = useApp();
  const navegar = useNavigate();
  const abiertas = flota?.alertas.filter((a) => a.vigente && (gestion[a.id]?.estado ?? 'nueva') !== 'cerrada').length ?? 0;

  return (
    <div className="min-h-screen">
      <div className="no-imprimir bg-violet-800 px-4 py-1.5 text-center text-sm font-medium text-white">
        ⚠ Datos simulados con fines académicos, basados en antecedentes públicos del caso. No constituye asesoría comercial.
      </div>
      <header className="no-imprimir bg-slate-900 text-white">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="text-3xl" aria-hidden>🍒</span>
            <div>
              <div className="text-lg font-bold leading-tight">Torre de Control Reefer</div>
              <div className="text-xs text-slate-300">Monitorear · Anticipar · Decidir — fruta perecible</div>
            </div>
          </div>
          <Reloj />
          <label className="flex items-center gap-2 text-sm">
            <span className="text-slate-300">Rol:</span>
            <select
              aria-label="Rol"
              className="rounded-lg bg-white px-2 py-1.5 font-semibold text-slate-900"
              value={rol}
              onChange={(e) => {
                const r = e.target.value as Rol;
                setRol(r);
                navegar(INICIO_ROL[r]);
              }}
            >
              {(Object.keys(NOMBRE_ROL) as Rol[]).map((r) => (
                <option key={r} value={r}>{NOMBRE_ROL[r]}</option>
              ))}
            </select>
          </label>
        </div>
        <nav className="mx-auto flex max-w-[1500px] gap-1 overflow-x-auto px-4">
          {NAV.map((n) => (
            <NavLink
              key={n.a}
              to={n.a}
              end={n.a === '/'}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-t-lg px-3 py-2 text-sm font-semibold ${isActive ? 'bg-slate-100 text-slate-900' : 'text-slate-300 hover:bg-white/10 hover:text-white'}`
              }
            >
              {n.t}
              {n.a === '/alertas' && abiertas > 0 && (
                <span className="ml-1.5 rounded-full bg-red-600 px-1.5 py-0.5 text-[11px] text-white">{abiertas}</span>
              )}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-[1500px] p-4">{children}</main>
    </div>
  );
}
