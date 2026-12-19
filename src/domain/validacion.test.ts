import { describe, expect, it } from 'vitest';
import { camposFaltantesContenedor, camposFaltantesEmbarque, validarEta, validarSenal, validarTemperatura } from './validacion';
import { CONFIG_POR_DEFECTO as cfg } from './configuracion';
import type { Contenedor, Embarque } from './tipos';

describe('validación de ETA', () => {
  it('marca discrepancia si la diferencia supera 24 h', () => {
    const r = validarEta(new Date('2025-01-20T00:00:00Z'), new Date('2025-01-27T00:00:00Z'), 24);
    expect(r.hayDiscrepancia).toBe(true);
    expect(r.discrepanciaHoras).toBe(168);
  });
  it('no marca discrepancia con 24 h exactas o menos', () => {
    expect(validarEta(new Date('2025-01-20T00:00:00Z'), new Date('2025-01-21T00:00:00Z'), 24).hayDiscrepancia).toBe(false);
  });
  it('la discrepancia es simétrica (ETA naviera posterior o anterior)', () => {
    expect(validarEta(new Date('2025-01-25T00:00:00Z'), new Date('2025-01-20T00:00:00Z'), 24).hayDiscrepancia).toBe(true);
  });
});

describe('validación de señal', () => {
  const ahora = new Date('2025-01-14T12:00:00Z');
  it('alerta sin señal si pasaron más de 6 h', () => {
    expect(validarSenal(new Date('2025-01-14T05:00:00Z'), ahora, 6)).toEqual({ horasSinSenal: 7, sinSenal: true });
  });
  it('no alerta con 6 h o menos', () => {
    expect(validarSenal(new Date('2025-01-14T06:00:00Z'), ahora, 6).sinSenal).toBe(false);
  });
  it('sin ninguna lectura se considera sin señal', () => {
    expect(validarSenal(null, ahora, 6).sinSenal).toBe(true);
  });
});

describe('validación de temperatura (cereza −0,5 a 1 °C)', () => {
  it.each([
    [0, false],
    [-0.5, false],
    [1, false],
    [1.2, true],
    [-0.8, true],
  ])('%s °C → fuera de rango: %s', (t, fuera) => {
    expect(validarTemperatura(t, 'cereza', cfg).fueraRango).toBe(fuera);
  });
  it('informa el desvío en grados', () => {
    expect(validarTemperatura(3, 'cereza', cfg).desvioC).toBeCloseTo(2);
    expect(validarTemperatura(-1, 'cereza', cfg).desvioC).toBeCloseTo(-0.5);
  });
});

describe('campos faltantes', () => {
  const c: Contenedor = {
    id: 'X', embarqueId: 'E', producto: 'cereza', cajas: 4000, fechaCosecha: '2024-12-25T00:00:00Z',
    vidaUtilDias: null, valorFobUsd: 1, importador: 'I', precioDestinoUsdCaja: 1,
  };
  it('contenedor completo no tiene faltantes', () => {
    expect(camposFaltantesContenedor(c)).toEqual([]);
  });
  it('detecta fecha de cosecha, valor e importador faltantes', () => {
    expect(camposFaltantesContenedor({ ...c, fechaCosecha: null, valorFobUsd: null, importador: ' ' })).toEqual([
      'fecha de cosecha', 'valor FOB', 'importador',
    ]);
  });
  it('detecta ruta y ETA faltantes en un embarque', () => {
    const e = { id: 'E', buque: 'B', naviera: 'N', fechaZarpe: '2025-01-01', etasNaviera: [], ruta: [[0, 0]], polizaId: 'P' } as unknown as Embarque;
    expect(camposFaltantesEmbarque(e)).toEqual(['ETA naviera', 'ruta']);
  });
});
