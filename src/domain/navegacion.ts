// Cálculo de posición, estado y ETA de un buque a partir de su ruta, velocidad y eventos conocidos.
// Simula lo que haría un motor alimentado por AIS: solo usa eventos cuyo inicio ya ocurrió.
import type { Configuracion, Coordenada, Embarque, EstadoEmbarque, EventoNavegacion } from './tipos';
import { aFecha, distanciaMn, horasEntre, maxFecha, sumarDias, sumarHoras } from './fechas';

export interface EstadoNavegacion {
  estado: EstadoEmbarque;
  coordenada: Coordenada;
  distanciaTotalMn: number;
  distanciaRecorridaMn: number;
  velocidadActualNudos: number;
  /** Detención en curso, si la hay. */
  detencionActual?: EventoNavegacion;
  fechaArribo?: Date;
}

/** Longitud total de la ruta en millas náuticas. */
export function distanciaRuta(ruta: Coordenada[]): number {
  let d = 0;
  for (let i = 1; i < ruta.length; i++) d += distanciaMn(ruta[i - 1], ruta[i]);
  return d;
}

/** Punto de la ruta que está a `distancia` millas del origen (interpolación lineal por tramo). */
export function puntoEnRuta(ruta: Coordenada[], distancia: number): Coordenada {
  if (distancia <= 0) return ruta[0];
  let acumulada = 0;
  for (let i = 1; i < ruta.length; i++) {
    const tramo = distanciaMn(ruta[i - 1], ruta[i]);
    if (acumulada + tramo >= distancia) {
      const f = tramo === 0 ? 0 : (distancia - acumulada) / tramo;
      const [a, b] = [ruta[i - 1], ruta[i]];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    acumulada += tramo;
  }
  return ruta[ruta.length - 1];
}

/** Calcula dónde está el buque y en qué estado se encuentra en el instante `ahora`. */
export function estadoNavegacion(emb: Embarque, ahora: Date): EstadoNavegacion {
  const total = distanciaRuta(emb.ruta);
  const zarpe = aFecha(emb.fechaZarpe);
  let cursor = zarpe;
  let dist = 0;
  let vel = emb.velocidadServicioNudos;

  const base = (estado: EstadoEmbarque, extra: Partial<EstadoNavegacion> = {}): EstadoNavegacion => ({
    estado,
    coordenada: puntoEnRuta(emb.ruta, dist),
    distanciaTotalMn: total,
    distanciaRecorridaMn: Math.min(dist, total),
    velocidadActualNudos: vel,
    ...extra,
  });

  if (ahora <= zarpe) return base('navegando');

  const desviado = emb.eventos.some((e) => e.tipo === 'desvio' && aFecha(e.inicio) <= ahora);
  const detenciones = emb.eventos
    .filter((e) => e.tipo === 'detencion' && aFecha(e.inicio) <= ahora)
    .sort((a, b) => aFecha(a.inicio).getTime() - aFecha(b.inicio).getTime());

  // Avanza un tramo a velocidad constante; devuelve la fecha de arribo si se completa la ruta.
  const avanzar = (hasta: Date): Date | undefined => {
    const horas = Math.max(0, horasEntre(cursor, hasta));
    if (dist + vel * horas >= total) {
      const arribo = sumarHoras(cursor, (total - dist) / vel);
      dist = total;
      return arribo;
    }
    dist += vel * horas;
    cursor = hasta;
    return undefined;
  };

  for (const det of detenciones) {
    const arribo = avanzar(aFecha(det.inicio));
    if (arribo) return base('arribado', { fechaArribo: arribo, velocidadActualNudos: 0 });
    const fin = det.fin ? aFecha(det.fin) : undefined;
    if (!fin || fin > ahora) {
      return base('detenido', { detencionActual: det, velocidadActualNudos: 0 });
    }
    cursor = fin;
    vel = det.velocidadPosteriorNudos ?? vel;
  }

  const arribo = avanzar(ahora);
  if (arribo) return base('arribado', { fechaArribo: arribo, velocidadActualNudos: 0 });
  return base(desviado ? 'desviado' : 'navegando');
}

export interface ResultadoEta {
  etaCalculada: Date;
  /** Días de navegación que faltan a velocidad de servicio (sin contar la detención). */
  diasNavegacionRestante: number;
  /** Fecha supuesta de reanudación cuando el buque está detenido. */
  reanudacionSupuesta?: Date;
}

/** ETA calculada por posición y velocidad. Si el buque está detenido se supone una reparación de N días (SUPUESTO). */
export function calcularEta(emb: Embarque, nav: EstadoNavegacion, ahora: Date, cfg: Configuracion): ResultadoEta {
  const restante = nav.distanciaTotalMn - nav.distanciaRecorridaMn;
  const diasServicio = restante / (emb.velocidadServicioNudos * 24);
  if (nav.estado === 'arribado' && nav.fechaArribo) {
    return { etaCalculada: nav.fechaArribo, diasNavegacionRestante: 0 };
  }
  if (nav.estado === 'detenido' && nav.detencionActual) {
    const reanudacion = maxFecha(ahora, sumarDias(aFecha(nav.detencionActual.inicio), cfg.diasReparacionSupuestos));
    return {
      etaCalculada: sumarDias(reanudacion, diasServicio),
      diasNavegacionRestante: diasServicio,
      reanudacionSupuesta: reanudacion,
    };
  }
  const v = nav.velocidadActualNudos || emb.velocidadServicioNudos;
  const dias = ahora < aFecha(emb.fechaZarpe) ? diasServicio : restante / (v * 24);
  const desde = ahora < aFecha(emb.fechaZarpe) ? aFecha(emb.fechaZarpe) : ahora;
  return { etaCalculada: sumarDias(desde, dias), diasNavegacionRestante: diasServicio };
}

/** ETA vigente informada por la naviera en el instante `ahora` (la última publicada). */
export function etaNavieraVigente(emb: Embarque, ahora: Date): Date {
  const publicadas = emb.etasNaviera
    .filter((a) => aFecha(a.fecha) <= ahora)
    .sort((a, b) => aFecha(a.fecha).getTime() - aFecha(b.fecha).getTime());
  const vigente = publicadas.length ? publicadas[publicadas.length - 1] : emb.etasNaviera[0];
  return aFecha(vigente.eta);
}
