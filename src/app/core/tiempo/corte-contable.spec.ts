import { msHastaProximoCorte } from './corte-contable';

describe('msHastaProximoCorte (20:00 hora de Colombia)', () => {
  const MINUTO = 60 * 1000;
  const HORA = 60 * MINUTO;

  it.each([
    ['19:59 en Colombia → falta 1 minuto', '2026-12-10T00:59:00Z', MINUTO],
    ['3:00 a. m. en Colombia → faltan 17 horas', '2026-12-10T08:00:00Z', 17 * HORA],
    ['justo a las 20:00 → el corte de mañana', '2026-12-10T01:00:00Z', 24 * HORA],
    ['20:30 en Colombia → faltan 23,5 horas', '2026-12-10T01:30:00Z', 23 * HORA + 30 * MINUTO],
    ['23:00 UTC (18:00 en Colombia) → faltan 2 horas', '2026-12-10T23:00:00Z', 2 * HORA]
  ])('%s', (_caso, instanteUtc, esperado) => {
    // Arrange
    const ahora = Date.parse(instanteUtc);

    // Act
    const faltan = msHastaProximoCorte(ahora);

    // Assert
    expect(faltan).toBe(esperado);
  });
});
