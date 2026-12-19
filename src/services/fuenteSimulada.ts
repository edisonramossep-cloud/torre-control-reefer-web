// Implementación simulada de la fuente de datos: lee JSON locales e imita la latencia de una API.
import type { DatosBase, Embarque, Contenedor, PerfilTelemetria, Poliza, MercadoAlternativo } from '../domain/tipos';
import { serieTelemetria } from '../domain/telemetria';
import type { FuenteDatos } from './fuenteDatos';
import embarques from '../data/embarques.json';
import contenedores from '../data/contenedores.json';
import perfiles from '../data/perfiles-telemetria.json';
import polizas from '../data/polizas.json';
import mercados from '../data/mercados.json';

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

const DATOS: DatosBase = {
  embarques: embarques as unknown as Embarque[],
  contenedores: contenedores as Contenedor[],
  perfiles: perfiles as PerfilTelemetria[],
  polizas: polizas as Poliza[],
  mercados: mercados as unknown as MercadoAlternativo[],
};

export const fuenteSimulada: FuenteDatos = {
  nombre: 'Simulada (JSON local)',
  async cargarDatosBase() {
    await esperar(250); // latencia simulada
    return structuredClone(DATOS);
  },
  async serieTelemetria(contenedorId, desde, hasta, pasoHoras = 1) {
    await esperar(50);
    const perfil = DATOS.perfiles.find((p) => p.contenedorId === contenedorId);
    const cont = DATOS.contenedores.find((c) => c.id === contenedorId);
    if (!perfil || !cont) return [];
    return serieTelemetria(perfil, cont.producto, desde, hasta, pasoHoras);
  },
};
