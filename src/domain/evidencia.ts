import { dec } from './fechas';
// Construcción de la bitácora de evidencia: combina entradas automáticas (alertas, telemetría,
// comunicaciones de la naviera) con los registros del usuario, y las encadena por hash.
import type { DatosBase, Rol } from './tipos';
import type { EvaluacionFlota } from './motor';
import type { IdOpcion } from './decision';
import { encadenar, type EntradaBitacora } from './bitacora';
import { MS_DIA, aFecha } from './fechas';
import { lecturaEn } from './telemetria';

export type EstadoAlerta = 'nueva' | 'en_gestion' | 'cerrada';

export interface GestionAlerta {
  estado: EstadoAlerta;
  responsable: Rol;
  /** Momento (reloj de simulación) del último cambio. */
  fecha: string;
}

export interface DecisionRegistrada {
  id: string;
  embarqueId: string;
  opcionId: IdOpcion;
  titulo: string;
  fecha: string;
  rol: Rol;
  justificacion: string;
  usdRecuperables: number;
  netoUsd: number;
  puntoNoRetorno: string | null;
}

export const NOMBRE_ROL: Record<Rol, string> = {
  analista: 'Analista de logística',
  comercial: 'Gerente comercial',
  finanzas: 'Gerencia / Finanzas',
};

const AUTOR_SISTEMA = 'Sistema (motor de riesgo)';

/** Entradas que el sistema registra solo, a partir del estado de la flota en `flota.ahora`. */
export function entradasAutomaticas(flota: EvaluacionFlota, datos: DatosBase): EntradaBitacora[] {
  const ahora = flota.ahora;
  const res: EntradaBitacora[] = [];
  const perfiles = new Map(datos.perfiles.map((p) => [p.contenedorId, p]));

  for (const a of flota.alertas) {
    if (a.fechaDeteccion > ahora) continue;
    res.push({
      id: `A:${a.id}`,
      fecha: a.fechaDeteccion.toISOString(),
      tipo: 'alerta',
      embarqueId: a.embarqueId,
      descripcion: `[${a.severidad.toUpperCase()}] ${a.titulo}. ${a.detalle}`,
      autor: AUTOR_SISTEMA,
    });
  }

  for (const ev of flota.embarques) {
    const emb = ev.embarque;
    // Actualizaciones de ETA publicadas por la naviera (comunicaciones recibidas).
    emb.etasNaviera.slice(1).forEach((u, i) => {
      if (aFecha(u.fecha) > ahora) return;
      res.push({
        id: `ETA:${emb.id}:${i}`,
        fecha: aFecha(u.fecha).toISOString(),
        tipo: 'comunicacion',
        embarqueId: emb.id,
        descripcion: `${emb.naviera} informa nueva ETA a ${emb.puertoDestino}: ${aFecha(u.eta).toISOString().slice(0, 16).replace('T', ' ')} UTC.`,
        autor: emb.naviera,
      });
    });

    if (!ev.activacionProtocolo) continue;
    res.push({
      id: `PROT:${emb.id}`,
      fecha: ev.activacionProtocolo.toISOString(),
      tipo: 'protocolo',
      embarqueId: emb.id,
      descripcion: `Protocolo de contingencia activado automáticamente para ${emb.buque}.`,
      autor: AUTOR_SISTEMA,
    });

    // Instantánea diaria de telemetría (00:00 UTC) desde la activación: evidencia de que los reefers funcionaban.
    const conts = ev.contenedores.map((c) => c.contenedor);
    const inicio = Math.ceil(ev.activacionProtocolo.getTime() / MS_DIA) * MS_DIA;
    const fin = Math.min(ahora.getTime(), ev.nav.fechaArribo?.getTime() ?? Infinity);
    for (let t = inicio; t <= fin; t += MS_DIA) {
      const lecturas = conts.map((c) => {
        const p = perfiles.get(c.id);
        return p ? lecturaEn(p, c.producto, new Date(t)) : null;
      });
      const ok = lecturas.filter((l): l is NonNullable<typeof l> => !!l);
      const temps = ok.map((l) => l.temperaturaC);
      const media = temps.length ? temps.reduce((s, x) => s + x, 0) / temps.length : NaN;
      const sinEnergia = ok.filter((l) => l.energia === 'sin_energia').length;
      res.push({
        id: `TEL:${emb.id}:${t}`,
        fecha: new Date(t).toISOString(),
        tipo: 'telemetria',
        embarqueId: emb.id,
        descripcion:
          `Telemetría ${emb.buque}: ${ok.length}/${conts.length} contenedores reportando; ` +
          (temps.length ? `T° media ${dec(media, 2)} °C (mín ${dec(Math.min(...temps), 2)}, máx ${dec(Math.max(...temps), 2)}); ` : '') +
          `${sinEnergia ? `${sinEnergia} sin energía` : 'energía OK en todos'}.`,
        autor: 'Telemetría reefer',
      });
    }
  }
  return res;
}

/** Bitácora completa al instante `flota.ahora`, ordenada y encadenada. */
export function construirBitacora(flota: EvaluacionFlota, datos: DatosBase, registrosUsuario: EntradaBitacora[]): EntradaBitacora[] {
  const ahoraIso = flota.ahora.toISOString();
  const usuario = registrosUsuario.filter((r) => r.fecha <= ahoraIso);
  return encadenar([...entradasAutomaticas(flota, datos), ...usuario]);
}

/** Estado vigente de la gestión de una alerta al instante `ahora` (ignora cambios "futuros" del modo demo). */
export function gestionVigente(g: GestionAlerta | undefined, ahora: Date): GestionAlerta | undefined {
  return g && aFecha(g.fecha) <= ahora ? g : undefined;
}
