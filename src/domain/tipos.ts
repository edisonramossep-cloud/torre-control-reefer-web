// Tipos del dominio de la torre de control (datos simulados).
// Todas las fechas se guardan como texto ISO 8601 en UTC.

export type Producto = 'cereza' | 'arandano';
export type EstadoEmbarque = 'navegando' | 'detenido' | 'desviado' | 'arribado';
export type Semaforo = 'verde' | 'amarillo' | 'rojo' | 'negro';
export type Rol = 'analista' | 'comercial' | 'finanzas';

/** Par [latitud, longitud]. Las longitudes pueden salir de [-180, 180] para cruzar el antimeridiano sin cortes. */
export type Coordenada = [number, number];

/** Evento de navegación conocido a partir de su fecha de inicio (no se "adivina" el futuro). */
export interface EventoNavegacion {
  tipo: 'detencion' | 'desvio';
  inicio: string;
  /** Fin de la detención; solo se conoce cuando el reloj lo alcanza. */
  fin?: string;
  /** Velocidad tras reanudar (p. ej. reducida post-reparación). */
  velocidadPosteriorNudos?: number;
  descripcion: string;
}

export interface ActualizacionEta {
  /** Momento en que la naviera publica la ETA. */
  fecha: string;
  eta: string;
}

export interface Embarque {
  id: string;
  buque: string;
  imo?: string;
  naviera: string;
  puertoOrigen: string;
  puertoDestino: string;
  regionDestino: 'asia' | 'europa' | 'norteamerica';
  fechaZarpe: string;
  /** Historial de ETA informadas por la naviera (la vigente es la última publicada). */
  etasNaviera: ActualizacionEta[];
  velocidadServicioNudos: number;
  ruta: Coordenada[];
  eventos: EventoNavegacion[];
  polizaId: string;
  /** Solo para el modo demo: fecha real de arribo y resultado (caso Saltoro). */
  arriboReal?: string;
  notas?: string;
}

export interface Contenedor {
  id: string;
  embarqueId: string;
  producto: Producto;
  cajas: number;
  /** Fecha de cosecha/embalaje. Puede faltar (se valida). */
  fechaCosecha: string | null;
  /** Vida útil en días. Si es null se usa el valor por defecto del producto (SUPUESTO). */
  vidaUtilDias: number | null;
  valorFobUsd: number | null;
  importador: string;
  precioDestinoUsdCaja: number | null;
}

/** Perfil de telemetría simulada: la capa de servicio genera la serie horaria a partir de él. */
export interface PerfilTelemetria {
  contenedorId: string;
  setpointC: number;
  /** Intervalos sin transmisión de datos (fin null = sigue sin señal). */
  cortesSenal: { desde: string; hasta: string | null }[];
  /** Excursiones de temperatura: se suma deltaC a la lectura. */
  excursiones: { desde: string; hasta: string | null; deltaC: number }[];
  /** Intervalos sin energía en el reefer. */
  sinEnergia: { desde: string; hasta: string | null }[];
}

export interface LecturaTelemetria {
  contenedorId: string;
  fecha: string;
  temperaturaC: number;
  humedadPct: number;
  o2Pct: number;
  co2Pct: number;
  energia: 'ok' | 'sin_energia';
}

export interface Poliza {
  id: string;
  aseguradora: string;
  cobertura: string;
  coberturaPct: number;
  deducibleUsd: number;
  excluyeRetraso: boolean;
  plazoAvisoHoras: number;
  notas: string;
}

export interface MercadoAlternativo {
  id: string;
  puerto: string;
  pais: string;
  region: 'asia' | 'europa' | 'norteamerica';
  coordenada: Coordenada;
  /** Días de tránsito adicionales (+) o menos (−) respecto del destino original. */
  diasTransitoDelta: number;
  /** Precio relativo al destino original, en % (100 = igual). */
  precioRelativoPct: number;
  costoDesvioUsdPorContenedor: number;
  notas: string;
}

export interface Configuracion {
  umbralVerdeDias: number;
  umbralAmarilloDias: number;
  vidaUtilDias: Record<Producto, number>;
  rangoTemperatura: Record<Producto, { min: number; max: number }>;
  discrepanciaEtaHoras: number;
  sinSenalHoras: number;
  concentracionMaxPct: number;
  /** Días que se suponen de reparación al detectar una detención (SUPUESTO). */
  diasReparacionSupuestos: number;
  /** Días mínimos de vida útil al llegar para poder vender la fruta. */
  diasMinimosComercializacion: number;
  decision: ParametrosDecision;
}

export interface ParametrosDecision {
  probReparacionATiempoPct: number;
  diasMovilizacionTransbordo: number;
  diasOperacionTransbordo: number;
  costoTransbordoBaseUsd: number;
  costoTransbordoPorContenedorUsd: number;
  mermaTransbordoPct: number;
  descuentoVentaAnticipadaPct: number;
  diasVidaMinimaComprador: number;
  gastosVentaAnticipadaPct: number;
}

export interface DatosBase {
  embarques: Embarque[];
  contenedores: Contenedor[];
  perfiles: PerfilTelemetria[];
  polizas: Poliza[];
  mercados: MercadoAlternativo[];
}
