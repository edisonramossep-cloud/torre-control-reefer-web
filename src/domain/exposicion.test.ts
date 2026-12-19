import { describe, expect, it } from 'vitest';
import { calcularConcentracion, calcularExposicion } from './exposicion';

describe('USD expuestos', () => {
  it('suma solo contenedores en riesgo, por embarque e importador', () => {
    const r = calcularExposicion([
      { embarqueId: 'A', importador: 'X', valorUsd: 100, semaforo: 'rojo' },
      { embarqueId: 'A', importador: 'Y', valorUsd: 50, semaforo: 'verde' },
      { embarqueId: 'B', importador: 'X', valorUsd: 30, semaforo: 'amarillo' },
      { embarqueId: 'B', importador: '', valorUsd: 20, semaforo: 'negro' },
    ]);
    expect(r.totalUsd).toBe(150);
    expect(r.porEmbarque).toEqual({ A: 100, B: 50 });
    expect(r.porImportador).toEqual({ X: 130, 'Sin importador': 20 });
  });
});

describe('concentración de riesgo', () => {
  it('alerta si un buque supera el 25 % del valor de la temporada', () => {
    const r = calcularConcentracion(
      [
        { embarqueId: '1', buque: 'Saltoro', valorUsd: 34 },
        { embarqueId: '2', buque: 'B', valorUsd: 33 },
        { embarqueId: '3', buque: 'C', valorUsd: 33 },
      ],
      25,
    );
    expect(r[0].buque).toBe('Saltoro');
    expect(r[0].porcentaje).toBeCloseTo(34);
    expect(r.every((c) => c.excede)).toBe(true);
  });
  it('no alerta en una flota diversificada', () => {
    const r = calcularConcentracion([1, 2, 3, 4, 5].map((i) => ({ embarqueId: `${i}`, buque: `B${i}`, valorUsd: 20 })), 25);
    expect(r.some((c) => c.excede)).toBe(false);
  });
});
