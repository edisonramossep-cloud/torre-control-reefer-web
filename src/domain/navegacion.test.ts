import { describe, expect, it } from 'vitest';
import { calcularEta, distanciaRuta, estadoNavegacion, etaNavieraVigente, puntoEnRuta } from './navegacion';
import { CONFIG_POR_DEFECTO as cfg } from './configuracion';
import type { Embarque } from './tipos';

// Ruta recta por el ecuador: 1° de longitud ≈ 60 millas náuticas.
const emb: Embarque = {
  id: 'E', buque: 'Prueba', naviera: 'N', puertoOrigen: 'A', puertoDestino: 'B', regionDestino: 'asia',
  fechaZarpe: '2025-01-01T00:00:00Z',
  etasNaviera: [
    { fecha: '2025-01-01T00:00:00Z', eta: '2025-01-06T00:00:00Z' },
    { fecha: '2025-01-04T00:00:00Z', eta: '2025-01-10T00:00:00Z' },
  ],
  velocidadServicioNudos: 10,
  ruta: [[0, 0], [0, 20]],
  eventos: [{ tipo: 'detencion', inicio: '2025-01-03T00:00:00Z', fin: '2025-01-05T00:00:00Z', descripcion: 'Falla' }],
  polizaId: 'P',
};
const total = distanciaRuta(emb.ruta);

describe('navegación', () => {
  it('calcula la longitud de la ruta', () => {
    expect(total).toBeGreaterThan(1195);
    expect(total).toBeLessThan(1205);
  });
  it('interpola la posición sobre la ruta', () => {
    expect(puntoEnRuta(emb.ruta, total / 2)[1]).toBeCloseTo(10, 1);
  });
  it('antes de la falla navega a velocidad de servicio', () => {
    const n = estadoNavegacion(emb, new Date('2025-01-02T00:00:00Z'));
    expect(n.estado).toBe('navegando');
    expect(n.distanciaRecorridaMn).toBeCloseTo(240);
  });
  it('durante la detención el buque no avanza y el estado es "detenido"', () => {
    const a = estadoNavegacion(emb, new Date('2025-01-03T06:00:00Z'));
    const b = estadoNavegacion(emb, new Date('2025-01-04T18:00:00Z'));
    expect(a.estado).toBe('detenido');
    expect(b.distanciaRecorridaMn).toBeCloseTo(a.distanciaRecorridaMn);
  });
  it('no conoce eventos futuros: antes de la falla la ETA es la de servicio', () => {
    const ahora = new Date('2025-01-02T00:00:00Z');
    const eta = calcularEta(emb, estadoNavegacion(emb, ahora), ahora, cfg);
    expect(eta.etaCalculada.getTime()).toBeCloseTo(new Date('2025-01-01T00:00:00Z').getTime() + (total / 10) * 3.6e6, -4);
  });
  it('con el buque detenido la ETA supone la reparación de N días (SUPUESTO)', () => {
    const ahora = new Date('2025-01-03T12:00:00Z');
    const eta = calcularEta(emb, estadoNavegacion(emb, ahora), ahora, cfg);
    expect(eta.reanudacionSupuesta?.toISOString()).toBe('2025-01-10T00:00:00.000Z');
  });
  it('detecta el arribo y la fecha de llegada', () => {
    const n = estadoNavegacion(emb, new Date('2025-02-01T00:00:00Z'));
    expect(n.estado).toBe('arribado');
    // 5 días de navegación + 2 de detención ≈ 7 días.
    expect(n.fechaArribo!.getTime() - new Date('2025-01-01T00:00:00Z').getTime()).toBeCloseTo((total / 10 + 48) * 3.6e6, -4);
  });
  it('la ETA de la naviera es la última publicada a la fecha', () => {
    expect(etaNavieraVigente(emb, new Date('2025-01-03T00:00:00Z')).toISOString()).toBe('2025-01-06T00:00:00.000Z');
    expect(etaNavieraVigente(emb, new Date('2025-01-04T01:00:00Z')).toISOString()).toBe('2025-01-10T00:00:00.000Z');
  });
});
