// Formateadores para la interfaz (es-CL, horas en UTC).
export const fmtUsd = (n: number) => `US$ ${Math.round(n).toLocaleString('es-CL')}`;

/** Monto compacto: US$ 3,53 M · US$ 850 mil. */
export function fmtUsdCorto(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e6) return `US$ ${(n / 1e6).toLocaleString('es-CL', { maximumFractionDigits: 2, minimumFractionDigits: 2 })} M`;
  if (a >= 1e3) return `US$ ${Math.round(n / 1e3).toLocaleString('es-CL')} mil`;
  return fmtUsd(n);
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function fmtFecha(d: Date | string | null | undefined, conHora = true): string {
  if (!d) return '—';
  const f = typeof d === 'string' ? new Date(d) : d;
  const base = `${String(f.getUTCDate()).padStart(2, '0')}-${MESES[f.getUTCMonth()]}-${f.getUTCFullYear()}`;
  return conHora ? `${base} ${String(f.getUTCHours()).padStart(2, '0')}:${String(f.getUTCMinutes()).padStart(2, '0')}` : base;
}

export const fmtFechaCorta = (d: Date | string) => {
  const f = typeof d === 'string' ? new Date(d) : d;
  return `${f.getUTCDate()}-${MESES[f.getUTCMonth()]}`;
};

export const fmtDias = (n: number | null | undefined, dec = 1) =>
  n == null || !isFinite(n) ? '—' : `${n.toLocaleString('es-CL', { maximumFractionDigits: dec, minimumFractionDigits: dec })} d`;

/** Cuenta regresiva legible: "2 d 05 h" o "VENCIDO hace 1 d 03 h". */
export function fmtCuentaRegresiva(ms: number): string {
  const neg = ms < 0;
  const totalH = Math.floor(Math.abs(ms) / 3.6e6);
  const d = Math.floor(totalH / 24);
  const h = totalH % 24;
  const m = Math.floor((Math.abs(ms) % 3.6e6) / 6e4);
  const txt = d > 0 ? `${d} d ${String(h).padStart(2, '0')} h` : `${h} h ${String(m).padStart(2, '0')} min`;
  return neg ? `vencido hace ${txt}` : txt;
}
