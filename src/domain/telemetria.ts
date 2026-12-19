// Generador determinista de telemetría simulada a partir de un perfil.
// En producción esto se reemplaza por la API de telemetría de la naviera (ver src/services).
import type { LecturaTelemetria, PerfilTelemetria, Producto } from './tipos';
import { MS_HORA, aFecha, truncarHora } from './fechas';

/** Ruido pseudoaleatorio estable en [-1, 1] según semilla e índice. */
export function ruido(semilla: string, i: number): number {
  let h = 2166136261 ^ i;
  for (let k = 0; k < semilla.length; k++) {
    h ^= semilla.charCodeAt(k);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return ((h >>> 0) / 0xffffffff) * 2 - 1;
}

const dentro = (t: number, iv: { desde: string; hasta: string | null }) =>
  t >= aFecha(iv.desde).getTime() && (iv.hasta == null || t < aFecha(iv.hasta).getTime());

const BASE_ATMOSFERA: Record<Producto, { o2: number; co2: number }> = {
  cereza: { o2: 8, co2: 12 },
  arandano: { o2: 12, co2: 8 },
};

/** Lectura en una hora exacta; null si el equipo no transmitió (corte de señal). */
export function lecturaEn(perfil: PerfilTelemetria, producto: Producto, fecha: Date): LecturaTelemetria | null {
  const t = truncarHora(fecha).getTime();
  if (perfil.cortesSenal.some((c) => dentro(t, c))) return null;
  const i = Math.floor(t / MS_HORA);
  const id = perfil.contenedorId;
  let temp = perfil.setpointC + 0.15 * ruido(id + 't', i);
  for (const e of perfil.excursiones) if (dentro(t, e)) temp += e.deltaC;
  const corte = perfil.sinEnergia.find((s) => dentro(t, s));
  if (corte) {
    // Sin energía la temperatura sube gradualmente (0,3 °C por hora, máx. +8 °C).
    const horas = (t - aFecha(corte.desde).getTime()) / MS_HORA;
    temp += Math.min(8, 0.3 * horas);
  }
  const atm = BASE_ATMOSFERA[producto];
  return {
    contenedorId: id,
    fecha: new Date(t).toISOString(),
    temperaturaC: Math.round(temp * 100) / 100,
    humedadPct: Math.round((92 + 3 * ruido(id + 'h', i)) * 10) / 10,
    o2Pct: Math.round((atm.o2 + 0.8 * ruido(id + 'o', i)) * 10) / 10,
    co2Pct: Math.round((atm.co2 + 0.8 * ruido(id + 'c', i)) * 10) / 10,
    energia: corte ? 'sin_energia' : 'ok',
  };
}

/** Última lectura disponible entre `desde` (zarpe) y `ahora`. */
export function ultimaLectura(perfil: PerfilTelemetria, producto: Producto, desde: Date, ahora: Date): LecturaTelemetria | null {
  let t = truncarHora(ahora);
  // Salta hacia atrás los cortes de señal (como máximo 200 iteraciones por seguridad).
  for (let k = 0; k < 200 && t >= desde; k++) {
    const corte = perfil.cortesSenal.find((c) => dentro(t.getTime(), c));
    if (!corte) return lecturaEn(perfil, producto, t);
    t = truncarHora(new Date(aFecha(corte.desde).getTime() - 1));
  }
  return null;
}

/** Serie horaria (o cada `pasoHoras`) entre dos fechas, omitiendo los cortes de señal. */
export function serieTelemetria(
  perfil: PerfilTelemetria,
  producto: Producto,
  desde: Date,
  hasta: Date,
  pasoHoras = 1,
): LecturaTelemetria[] {
  const res: LecturaTelemetria[] = [];
  const paso = Math.max(1, Math.round(pasoHoras)) * MS_HORA;
  for (let t = truncarHora(desde).getTime(); t <= hasta.getTime(); t += paso) {
    const l = lecturaEn(perfil, producto, new Date(t));
    if (l) res.push(l);
  }
  return res;
}
