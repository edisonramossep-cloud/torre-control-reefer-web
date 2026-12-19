// Punto único de acceso a datos. Para conectar fuentes reales basta con reemplazar
// `fuenteSimulada` por otra implementación de `FuenteDatos` (p. ej. fuenteAis + telemetría naviera).
import { fuenteSimulada } from './fuenteSimulada';
import type { FuenteDatos } from './fuenteDatos';

export const api: FuenteDatos = fuenteSimulada;
