// Contrato de la capa de datos. La interfaz no cambia si mañana se conecta a fuentes reales
// (AIS para posición/ETA, API de telemetría de la naviera, ERP para contenedores y valores).
import type { DatosBase, LecturaTelemetria } from '../domain/tipos';

export interface FuenteDatos {
  /** Nombre visible de la fuente (p. ej. "Simulada (JSON local)"). */
  nombre: string;
  /** Datos maestros: embarques, contenedores, pólizas y mercados alternativos. */
  cargarDatosBase(): Promise<DatosBase>;
  /** Serie de telemetría de un contenedor entre dos fechas. */
  serieTelemetria(contenedorId: string, desde: Date, hasta: Date, pasoHoras?: number): Promise<LecturaTelemetria[]>;
}
