// Prueba de integración del escenario Saltoro con los datos simulados.
import { describe, expect, it } from 'vitest';
import embarques from '../data/embarques.json';
import contenedores from '../data/contenedores.json';
import perfiles from '../data/perfiles-telemetria.json';
import polizas from '../data/polizas.json';
import mercados from '../data/mercados.json';
import { evaluarFlota, tiempoMedioDeteccion } from './motor';
import { CONFIG_POR_DEFECTO as cfg } from './configuracion';
import type { DatosBase } from './tipos';

const datos = { embarques, contenedores, perfiles, polizas, mercados } as unknown as DatosBase;
const saltoro = (t: string) => evaluarFlota(datos, new Date(t), cfg).embarques.find((e) => e.embarque.id === 'EMB-SAL-01')!;

describe('escenario Saltoro', () => {
  it('día 5: navega en VERDE', () => {
    const ev = saltoro('2025-01-01T12:00:00Z');
    expect(ev.nav.estado).toBe('navegando');
    expect(ev.semaforo).toBe('verde');
    expect(ev.requiereDecision).toBe(false);
  });
  it('tras la falla (13-ene): detenido, AMARILLO, decisión y protocolo activos', () => {
    const fl = evaluarFlota(datos, new Date('2025-01-13T08:00:00Z'), cfg);
    const ev = fl.embarques.find((e) => e.embarque.id === 'EMB-SAL-01')!;
    expect(ev.nav.estado).toBe('detenido');
    expect(ev.semaforo).toBe('amarillo');
    expect(ev.requiereDecision).toBe(true);
    expect(ev.activacionProtocolo).not.toBeNull();
    expect(fl.alertas.some((a) => a.tipo === 'discrepancia_eta' && a.embarqueId === 'EMB-SAL-01')).toBe(true);
  });
  it('el sistema detecta la discrepancia de ETA ~3 días antes de que la naviera actualice la ETA', () => {
    const fl = evaluarFlota(datos, new Date('2025-01-14T12:00:00Z'), cfg);
    const a = fl.alertas.find((x) => x.tipo === 'discrepancia_eta' && x.embarqueId === 'EMB-SAL-01')!;
    const actualizacionNaviera = new Date('2025-01-16T09:00:00Z');
    expect((actualizacionNaviera.getTime() - a.fechaDeteccion.getTime()) / 864e5).toBeGreaterThan(3);
  });
  it('pasa a ROJO y luego a NEGRO si la reparación no llega', () => {
    expect(saltoro('2025-01-22T12:00:00Z').semaforo).toBe('rojo');
    expect(saltoro('2025-01-26T12:00:00Z').semaforo).toBe('negro');
  });
  it('hay opciones vigentes con USD recuperables ~3 semanas antes del arribo real', () => {
    const ev = saltoro('2025-01-15T00:00:00Z');
    const vigentes = ev.opciones.filter((o) => o.vigente && !o.complementaria && o.netoUsd > 0);
    expect(vigentes.length).toBeGreaterThanOrEqual(3);
  });
  it('la concentración del Saltoro supera el 25 %', () => {
    const fl = evaluarFlota(datos, new Date('2025-01-14T12:00:00Z'), cfg);
    expect(fl.concentracion[0].buque).toBe('Maersk Saltoro');
    expect(fl.concentracion[0].excede).toBe(true);
  });
  it('el tiempo medio de detección es de pocas horas', () => {
    const fl = evaluarFlota(datos, new Date('2025-01-14T12:00:00Z'), cfg);
    expect(tiempoMedioDeteccion(fl.alertas)).toBeLessThan(3);
  });
});
