/**
 * Corte contable del banco: 8:00 p. m. hora de Colombia (UTC-5 todo el año, sin horario de verano).
 * Es el único momento del día en que cambia la fecha contable vigente (y con ella el tope disponible),
 * así que la pantalla refresca las cuentas en ese instante.
 */
const DESFASE_COLOMBIA_MS = 5 * 60 * 60 * 1000;
const DIA_MS = 24 * 60 * 60 * 1000;
const HORA_CORTE_MS = 20 * 60 * 60 * 1000;

/** Milisegundos que faltan para el próximo corte de las 20:00 en Colombia (si es justo a las 20:00, el de mañana). */
export function msHastaProximoCorte(ahoraUtcMs: number): number {
  const ahoraColombia = ahoraUtcMs - DESFASE_COLOMBIA_MS;
  const inicioDia = Math.floor(ahoraColombia / DIA_MS) * DIA_MS;
  let corte = inicioDia + HORA_CORTE_MS;
  if (ahoraColombia >= corte) {
    corte += DIA_MS;
  }
  return corte - ahoraColombia;
}
