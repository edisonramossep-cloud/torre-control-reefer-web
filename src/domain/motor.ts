import { dec } from './fechas';
// Motor de riesgo: integra navegación, vida útil, telemetría, validación, decisión y alertas
// para producir la evaluación de toda la flota en un instante dado (función pura del reloj).
import type { Configuracion, Contenedor, DatosBase, Embarque, LecturaTelemetria, MercadoAlternativo, PerfilTelemetria, Poliza, Rol, Semaforo } from './tipos';
import { MS_HORA, aFecha, horasEntre, sumarHoras } from './fechas';
import { calcularEta, estadoNavegacion, etaNavieraVigente, type EstadoNavegacion, type ResultadoEta } from './navegacion';
import { clasificarSemaforo, finVidaUtil, gravedadSemaforo, margenRiesgo, peorSemaforo, vidaUtilEfectiva, vidaUtilRestante } from './vidaUtil';
import { lecturaEn, ultimaLectura } from './telemetria';
import { camposFaltantesContenedor, validarEta, validarSenal, validarTemperatura } from './validacion';
import { calcularConcentracion, calcularExposicion, type ConcentracionBuque, type Exposicion } from './exposicion';
import { evaluarOpciones, proximoPuntoNoRetorno, type OpcionDecision } from './decision';

export type Severidad = 'critica' | 'alta' | 'media' | 'baja';
export type TipoAlerta =
  | 'detencion'
  | 'discrepancia_eta'
  | 'semaforo'
  | 'sin_senal'
  | 'temperatura'
  | 'sin_energia'
  | 'campos_faltantes'
  | 'concentracion'
  | 'punto_no_retorno';

export interface Alerta {
  id: string;
  tipo: TipoAlerta;
  severidad: Severidad;
  titulo: string;
  detalle: string;
  embarqueId: string;
  contenedorId?: string;
  inicioCondicion: Date;
  fechaDeteccion: Date;
  responsableSugerido: Rol;
  usdAfectados: number;
  /** false si fue superada (p. ej. semáforo que escaló a un nivel mayor). */
  vigente: boolean;
}

export interface EvaluacionContenedor {
  contenedor: Contenedor;
  vidaUtilDias: number;
  vidaUtilSupuesta: boolean;
  finVida: Date | null;
  vidaRestanteDias: number | null;
  margenDias: number | null;
  semaforo: Semaforo;
  ultimaLectura: LecturaTelemetria | null;
  horasSinSenal: number;
  sinSenal: boolean;
  temperaturaFueraRango: boolean;
  /** Inicio de la condición anómala actual (temperatura o energía), buscado hacia atrás en la serie. */
  inicioAnomalia: Date | null;
  camposFaltantes: string[];
}

export interface EvaluacionEmbarque {
  embarque: Embarque;
  activo: boolean;
  nav: EstadoNavegacion;
  eta: ResultadoEta;
  etaNaviera: Date;
  discrepanciaHoras: number;
  contenedores: EvaluacionContenedor[];
  finVidaPeor: Date | null;
  margenDias: number | null;
  semaforo: Semaforo;
  valorTotalUsd: number;
  valorEnRiesgoUsd: number;
  poliza?: Poliza;
  /** Opciones del módulo de decisión (siempre se calculan; la UI decide cuándo destacarlas). */
  opciones: OpcionDecision[];
  proximoPnr: OpcionDecision | null;
  /** El módulo de decisión se activa si hay detención o semáforo ROJO/NEGRO. */
  requiereDecision: boolean;
  /** Activación del protocolo de contingencia (si corresponde). */
  activacionProtocolo: Date | null;
  inicioEvento: Date | null;
}

export interface EvaluacionFlota {
  ahora: Date;
  embarques: EvaluacionEmbarque[];
  alertas: Alerta[];
  exposicion: Exposicion;
  concentracion: ConcentracionBuque[];
  valorTemporadaUsd: number;
}

// Latencia de detección por fuente (horas): AIS satelital ~2 h, ciclo de validación horario.
const LATENCIA_H: Record<TipoAlerta, number> = {
  detencion: 2,
  discrepancia_eta: 1,
  semaforo: 1,
  sin_senal: 0,
  temperatura: 1,
  sin_energia: 1,
  campos_faltantes: 0,
  concentracion: 0,
  punto_no_retorno: 0,
};

const ORDEN_SEVERIDAD: Record<Severidad, number> = { critica: 0, alta: 1, media: 2, baja: 3 };

/** Busca hacia atrás desde `ahora` el primer instante en que `cond` empezó a cumplirse (resolución 1 h). */
export function buscarInicio(cond: (t: Date) => boolean, ahora: Date, limite: Date): Date {
  let t = ahora;
  // Saltos de 6 h hacia atrás mientras se cumpla la condición…
  while (t.getTime() - 6 * MS_HORA >= limite.getTime() && cond(sumarHoras(t, -6))) t = sumarHoras(t, -6);
  // …y refinamiento hora a hora.
  while (t.getTime() - MS_HORA >= limite.getTime() && cond(sumarHoras(t, -1))) t = sumarHoras(t, -1);
  return t;
}

const valorDe = (c: Contenedor) => c.valorFobUsd ?? 0;

interface Indices {
  perfiles: Map<string, PerfilTelemetria>;
  polizas: Map<string, Poliza>;
}

function semaforoEn(emb: Embarque, finPeor: Date | null, t: Date, cfg: Configuracion): Semaforo {
  if (!finPeor) return 'amarillo';
  const nav = estadoNavegacion(emb, t);
  const eta = calcularEta(emb, nav, t, cfg);
  return clasificarSemaforo(margenRiesgo(finPeor, eta.etaCalculada), cfg);
}

function evaluarContenedor(c: Contenedor, emb: Embarque, eta: Date, ahora: Date, cfg: Configuracion, perfil?: PerfilTelemetria): EvaluacionContenedor {
  const vu = vidaUtilEfectiva(c, cfg);
  const fin = finVidaUtil(c, cfg);
  const margen = fin ? margenRiesgo(fin, eta) : null;
  const zarpe = aFecha(emb.fechaZarpe);
  const lectura = perfil && ahora >= zarpe ? ultimaLectura(perfil, c.producto, zarpe, ahora) : null;
  const senal = validarSenal(lectura ? aFecha(lectura.fecha) : null, ahora, cfg.sinSenalHoras);
  const temp = lectura ? validarTemperatura(lectura.temperaturaC, c.producto, cfg) : { fueraRango: false, desvioC: 0 };
  let inicioAnomalia: Date | null = null;
  if (lectura && perfil && (temp.fueraRango || lectura.energia === 'sin_energia')) {
    const anomala = (t: Date) => {
      const l = lecturaEn(perfil, c.producto, t);
      return !!l && (validarTemperatura(l.temperaturaC, c.producto, cfg).fueraRango || l.energia === 'sin_energia');
    };
    inicioAnomalia = buscarInicio(anomala, aFecha(lectura.fecha), zarpe);
  }
  return {
    contenedor: c,
    vidaUtilDias: vu.dias,
    vidaUtilSupuesta: vu.esSupuesto,
    finVida: fin,
    vidaRestanteDias: vidaUtilRestante(c, ahora, cfg),
    margenDias: margen,
    // Sin fecha de cosecha no se puede calcular: se clasifica de forma conservadora como AMARILLO.
    semaforo: margen == null ? 'amarillo' : clasificarSemaforo(margen, cfg),
    ultimaLectura: lectura,
    horasSinSenal: ahora < zarpe ? 0 : senal.horasSinSenal,
    sinSenal: ahora >= zarpe && senal.sinSenal,
    temperaturaFueraRango: temp.fueraRango,
    inicioAnomalia,
    camposFaltantes: camposFaltantesContenedor(c),
  };
}

export function evaluarEmbarque(
  emb: Embarque,
  contenedores: Contenedor[],
  mercados: MercadoAlternativo[],
  idx: Indices,
  ahora: Date,
  cfg: Configuracion,
): EvaluacionEmbarque {
  const nav = estadoNavegacion(emb, ahora);
  const eta = calcularEta(emb, nav, ahora, cfg);
  const etaNav = etaNavieraVigente(emb, ahora);
  const evalConts = contenedores.map((c) => evaluarContenedor(c, emb, eta.etaCalculada, ahora, cfg, idx.perfiles.get(c.id)));
  const fines = evalConts.map((e) => e.finVida).filter((f): f is Date => !!f);
  const finPeor = fines.length ? new Date(Math.min(...fines.map((f) => f.getTime()))) : null;
  const margen = finPeor ? margenRiesgo(finPeor, eta.etaCalculada) : null;
  const semaforo = peorSemaforo(evalConts.map((e) => e.semaforo));
  const valorTotal = contenedores.reduce((s, c) => s + valorDe(c), 0);
  const valorEnRiesgo = evalConts.filter((e) => e.semaforo !== 'verde').reduce((s, e) => s + valorDe(e.contenedor), 0);
  const poliza = idx.polizas.get(emb.polizaId);

  // Evento que origina la contingencia: la detención conocida más reciente.
  const detenciones = emb.eventos.filter((e) => e.tipo === 'detencion' && aFecha(e.inicio) <= ahora);
  const ultimaDet = detenciones.length ? detenciones[detenciones.length - 1] : undefined;
  const inicioEvento = ultimaDet ? aFecha(ultimaDet.inicio) : null;

  const mercadosRegion = mercados.filter((m) => m.region === emb.regionDestino);
  const opciones = finPeor
    ? evaluarOpciones({
        ahora,
        valorTotalUsd: valorTotal,
        nContenedores: contenedores.length,
        finVidaUtil: finPeor,
        diasNavegacionRestante: eta.diasNavegacionRestante,
        detenido: nav.estado === 'detenido',
        inicioEvento,
        diasMinimosComercializacion: cfg.diasMinimosComercializacion,
        poliza,
        mercados: mercadosRegion,
        params: cfg.decision,
      })
    : [];

  const activo = ahora >= aFecha(emb.fechaZarpe) && nav.estado !== 'arribado';
  const requiereDecision = activo && (nav.estado === 'detenido' || gravedadSemaforo(semaforo) >= 2);

  // Activación del protocolo: detección de la detención o del semáforo ROJO (lo que ocurra primero).
  let activacion: Date | null = inicioEvento ? sumarHoras(inicioEvento, LATENCIA_H.detencion) : null;
  if (gravedadSemaforo(semaforo) >= 2 && finPeor) {
    const inicioRojo = buscarInicio((t) => gravedadSemaforo(semaforoEn(emb, finPeor, t, cfg)) >= 2, ahora, aFecha(emb.fechaZarpe));
    const detRojo = sumarHoras(inicioRojo, LATENCIA_H.semaforo);
    activacion = activacion && activacion < detRojo ? activacion : detRojo;
  }
  if (activacion && activacion > ahora) activacion = null;

  return {
    embarque: emb,
    activo,
    nav,
    eta,
    etaNaviera: etaNav,
    discrepanciaHoras: validarEta(etaNav, eta.etaCalculada, cfg.discrepanciaEtaHoras).discrepanciaHoras,
    contenedores: evalConts,
    finVidaPeor: finPeor,
    margenDias: margen,
    semaforo,
    valorTotalUsd: valorTotal,
    valorEnRiesgoUsd: valorEnRiesgo,
    poliza,
    opciones,
    proximoPnr: proximoPuntoNoRetorno(opciones.filter((o) => !o.complementaria)),
    requiereDecision,
    activacionProtocolo: activacion,
    inicioEvento,
  };
}

const ETIQUETA_SEMAFORO: Record<Semaforo, string> = { verde: 'VERDE', amarillo: 'AMARILLO', rojo: 'ROJO', negro: 'NEGRO' };
const fmtUsd = (n: number) => `US$ ${Math.round(n).toLocaleString('es-CL')}`;

/** Genera las alertas de un embarque ya evaluado. */
export function alertasEmbarque(ev: EvaluacionEmbarque, ahora: Date, cfg: Configuracion): Alerta[] {
  const emb = ev.embarque;
  const zarpe = aFecha(emb.fechaZarpe);
  if (ahora < zarpe) return [];
  const res: Alerta[] = [];
  const push = (a: Omit<Alerta, 'fechaDeteccion' | 'vigente'> & { vigente?: boolean }) => {
    const fechaDeteccion = sumarHoras(a.inicioCondicion, LATENCIA_H[a.tipo]);
    if (fechaDeteccion <= ahora) res.push({ vigente: true, ...a, fechaDeteccion });
  };

  // 1. Detenciones (AIS: velocidad cero).
  for (const det of emb.eventos.filter((e) => e.tipo === 'detencion' && aFecha(e.inicio) <= ahora)) {
    const terminada = det.fin && aFecha(det.fin) <= ahora;
    push({
      id: `detencion:${emb.id}:${det.inicio}`,
      tipo: 'detencion',
      severidad: 'alta',
      titulo: `${emb.buque}: buque detenido`,
      detalle: `${det.descripcion}. Velocidad AIS ≈ 0 nudos.${terminada ? ' (Navegación reanudada)' : ''}`,
      embarqueId: emb.id,
      inicioCondicion: aFecha(det.inicio),
      responsableSugerido: 'analista',
      usdAfectados: ev.valorTotalUsd,
      vigente: !terminada,
    });
  }

  if (ev.activo) {
    // 2. Discrepancia de ETA (naviera vs calculada).
    if (ev.discrepanciaHoras > cfg.discrepanciaEtaHoras) {
      const inicio = buscarInicio(
        (t) => {
          const nav = estadoNavegacion(emb, t);
          return validarEta(etaNavieraVigente(emb, t), calcularEta(emb, nav, t, cfg).etaCalculada, cfg.discrepanciaEtaHoras).hayDiscrepancia;
        },
        ahora,
        zarpe,
      );
      push({
        id: `discrepancia_eta:${emb.id}:${inicio.toISOString()}`,
        tipo: 'discrepancia_eta',
        severidad: 'alta',
        titulo: `${emb.buque}: ETA de la naviera no cuadra con la posición`,
        detalle: `Diferencia de ${dec((ev.discrepanciaHoras / 24), 1)} días entre la ETA informada y la calculada por posición/velocidad (umbral ${cfg.discrepanciaEtaHoras} h).`,
        embarqueId: emb.id,
        inicioCondicion: inicio,
        responsableSugerido: 'analista',
        usdAfectados: ev.valorTotalUsd,
      });
    }
  }

  // 3. Semáforo: una alerta por cada nivel alcanzado (las inferiores quedan como "superadas").
  const g = gravedadSemaforo(ev.semaforo);
  if (g >= 1 && ev.finVidaPeor && (ev.activo || ev.nav.estado === 'arribado')) {
    const limiteSuperior = ev.nav.estado === 'arribado' && ev.nav.fechaArribo ? ev.nav.fechaArribo : ahora;
    const niveles: Semaforo[] = ['amarillo', 'rojo', 'negro'];
    for (const nivel of niveles) {
      const gn = gravedadSemaforo(nivel);
      if (gn > g) break;
      const inicio = buscarInicio((t) => gravedadSemaforo(semaforoEn(emb, ev.finVidaPeor, t, cfg)) >= gn, limiteSuperior, zarpe);
      push({
        id: `semaforo-${nivel}:${emb.id}`,
        tipo: 'semaforo',
        severidad: nivel === 'amarillo' ? 'media' : 'critica',
        titulo: `${emb.buque}: semáforo ${ETIQUETA_SEMAFORO[nivel]}`,
        // El detalle describe la condición del nivel (no el valor actual), para que la evidencia histórica sea fiel.
        detalle:
          nivel === 'negro'
            ? `La ETA calculada supera el fin de la vida útil. ${fmtUsd(ev.valorTotalUsd)} en riesgo de pérdida total.`
            : nivel === 'rojo'
              ? `Margen de vida útil frente a la ETA menor a ${cfg.umbralAmarilloDias} días. ${fmtUsd(ev.valorTotalUsd)} comprometidos.`
              : `Margen de vida útil frente a la ETA entre ${cfg.umbralAmarilloDias} y ${cfg.umbralVerdeDias} días.` +
                (gn === g ? ` Margen actual: ${dec(ev.margenDias ?? 0, 1)} días; ${fmtUsd(ev.valorEnRiesgoUsd)} expuestos.` : ''),
        embarqueId: emb.id,
        inicioCondicion: inicio,
        responsableSugerido: nivel === 'amarillo' ? 'analista' : 'comercial',
        usdAfectados: ev.valorEnRiesgoUsd,
        vigente: gn === g,
      });
    }
  }

  // 4. Punto de no retorno próximo (< 48 h).
  if (ev.requiereDecision && ev.proximoPnr?.puntoNoRetorno) {
    const pnr = ev.proximoPnr.puntoNoRetorno;
    const horas = horasEntre(ahora, pnr);
    if (horas <= 48) {
      push({
        id: `pnr:${emb.id}:${ev.proximoPnr.id}:${pnr.toISOString().slice(0, 13)}`,
        tipo: 'punto_no_retorno',
        severidad: 'critica',
        titulo: `${emb.buque}: punto de no retorno de "${ev.proximoPnr.titulo}" en ${Math.max(0, Math.round(horas))} h`,
        detalle: `Después de esa fecha la opción deja de ser ejecutable. USD netos estimados: ${fmtUsd(ev.proximoPnr.netoUsd)}.`,
        embarqueId: emb.id,
        inicioCondicion: sumarHoras(pnr, -48),
        responsableSugerido: 'comercial',
        usdAfectados: ev.valorTotalUsd,
      });
    }
  }

  // 5. Alertas por contenedor (solo embarques en tránsito).
  if (ev.activo) {
    for (const c of ev.contenedores) {
      const id = c.contenedor.id;
      if (c.sinSenal) {
        const ultima = c.ultimaLectura ? aFecha(c.ultimaLectura.fecha) : zarpe;
        push({
          id: `sin_senal:${id}:${ultima.toISOString()}`,
          tipo: 'sin_senal',
          severidad: 'alta',
          titulo: `${id}: sin señal de telemetría`,
          detalle: `Última lectura hace ${c.horasSinSenal === Infinity ? '—' : dec(c.horasSinSenal, 0)} h (umbral ${cfg.sinSenalHoras} h). Solicitar inspección a la naviera.`,
          embarqueId: emb.id,
          contenedorId: id,
          inicioCondicion: sumarHoras(ultima, cfg.sinSenalHoras),
          responsableSugerido: 'analista',
          usdAfectados: valorDe(c.contenedor),
        });
      }
      if (c.ultimaLectura && c.temperaturaFueraRango) {
        const r = cfg.rangoTemperatura[c.contenedor.producto];
        push({
          id: `temperatura:${id}`,
          tipo: 'temperatura',
          severidad: 'alta',
          titulo: `${id}: temperatura fuera de rango`,
          detalle: `${dec(c.ultimaLectura.temperaturaC, 1)} °C (rango ${r.min} a ${r.max} °C para ${c.contenedor.producto}).`,
          embarqueId: emb.id,
          contenedorId: id,
          inicioCondicion: c.inicioAnomalia ?? aFecha(c.ultimaLectura.fecha),
          responsableSugerido: 'analista',
          usdAfectados: valorDe(c.contenedor),
        });
      }
      if (c.ultimaLectura?.energia === 'sin_energia') {
        push({
          id: `sin_energia:${id}`,
          tipo: 'sin_energia',
          severidad: 'critica',
          titulo: `${id}: reefer sin energía`,
          detalle: 'El contenedor reporta corte de energía. Contactar a la naviera de inmediato.',
          embarqueId: emb.id,
          contenedorId: id,
          inicioCondicion: c.inicioAnomalia ?? aFecha(c.ultimaLectura.fecha),
          responsableSugerido: 'analista',
          usdAfectados: valorDe(c.contenedor),
        });
      }
      if (c.camposFaltantes.length) {
        push({
          id: `campos_faltantes:${id}`,
          tipo: 'campos_faltantes',
          severidad: 'baja',
          titulo: `${id}: datos incompletos`,
          detalle: `Faltan: ${c.camposFaltantes.join(', ')}. El cálculo de riesgo usa supuestos conservadores.`,
          embarqueId: emb.id,
          contenedorId: id,
          inicioCondicion: zarpe,
          responsableSugerido: 'analista',
          usdAfectados: valorDe(c.contenedor),
        });
      }
    }
  }
  return res;
}

/** Evalúa toda la flota en el instante `ahora`. */
export function evaluarFlota(datos: DatosBase, ahora: Date, cfg: Configuracion): EvaluacionFlota {
  const idx: Indices = {
    perfiles: new Map(datos.perfiles.map((p) => [p.contenedorId, p])),
    polizas: new Map(datos.polizas.map((p) => [p.id, p])),
  };
  const porEmbarque = new Map<string, Contenedor[]>();
  for (const c of datos.contenedores) porEmbarque.set(c.embarqueId, [...(porEmbarque.get(c.embarqueId) ?? []), c]);

  const evaluaciones = datos.embarques.map((e) => evaluarEmbarque(e, porEmbarque.get(e.id) ?? [], datos.mercados, idx, ahora, cfg));
  const alertas = evaluaciones.flatMap((ev) => alertasEmbarque(ev, ahora, cfg));

  // Exposición: solo embarques en tránsito.
  const exposicion = calcularExposicion(
    evaluaciones
      .filter((ev) => ev.activo)
      .flatMap((ev) =>
        ev.contenedores.map((c) => ({
          embarqueId: ev.embarque.id,
          importador: c.contenedor.importador,
          valorUsd: valorDe(c.contenedor),
          semaforo: c.semaforo,
        })),
      ),
  );

  // Concentración: valor de la temporada por buque.
  const concentracion = calcularConcentracion(
    evaluaciones.map((ev) => ({ embarqueId: ev.embarque.id, buque: ev.embarque.buque, valorUsd: ev.valorTotalUsd })),
    cfg.concentracionMaxPct,
  );
  for (const c of concentracion.filter((x) => x.excede)) {
    const ev = evaluaciones.find((e) => e.embarque.id === c.embarqueId)!;
    const zarpe = aFecha(ev.embarque.fechaZarpe);
    if (ahora < zarpe) continue;
    alertas.push({
      id: `concentracion:${c.embarqueId}`,
      tipo: 'concentracion',
      severidad: 'media',
      titulo: `${c.buque}: concentra el ${dec(c.porcentaje, 0)} % del valor de la temporada`,
      detalle: `Supera el máximo recomendado de ${cfg.concentracionMaxPct} %. Un solo incidente compromete ${fmtUsd(c.valorUsd)}.`,
      embarqueId: c.embarqueId,
      inicioCondicion: zarpe,
      fechaDeteccion: zarpe,
      responsableSugerido: 'finanzas',
      usdAfectados: c.valorUsd,
      vigente: ev.activo,
    });
  }

  alertas.sort(
    (a, b) =>
      Number(b.vigente) - Number(a.vigente) ||
      ORDEN_SEVERIDAD[a.severidad] - ORDEN_SEVERIDAD[b.severidad] ||
      b.usdAfectados - a.usdAfectados ||
      b.fechaDeteccion.getTime() - a.fechaDeteccion.getTime(),
  );

  return {
    ahora,
    embarques: evaluaciones,
    alertas,
    exposicion,
    concentracion,
    valorTemporadaUsd: evaluaciones.reduce((s, e) => s + e.valorTotalUsd, 0),
  };
}

/** Tiempo medio de detección (horas) = promedio de (detección − inicio de la condición). */
export function tiempoMedioDeteccion(alertas: Alerta[]): number | null {
  const relevantes = alertas.filter((a) => a.tipo !== 'campos_faltantes' && a.tipo !== 'concentracion');
  if (!relevantes.length) return null;
  return relevantes.reduce((s, a) => s + horasEntre(a.inicioCondicion, a.fechaDeteccion), 0) / relevantes.length;
}
