/**
 * Reglas del formulario de transferencia, espejo exacto de `TransferenciaRequest.validar()` del servidor.
 * Si cambias una regla aquí, cámbiala también allá (y viceversa): las pruebas de ambos lados usan los mismos casos.
 */

export const MONTO_MINIMO = 1000;
export const MONTO_MAXIMO = 5000000;
export const DESCRIPCION_MAX_LONGITUD = 40;

/** Mismo patrón que el servidor: `^[\p{L}\p{N} .,-]{1,40}$` (letras y números Unicode, espacio, punto, coma y guion). */
export const DESCRIPCION_PERMITIDA_REGEX = /^[\p{L}\p{N} .,-]+$/u;

/**
 * Recorta como `String.trim()` de Java: solo quita caracteres con código ≤ U+0020 en los extremos.
 * No se usa `String.prototype.trim()` porque también quita espacios Unicode (por ejemplo, el espacio duro U+00A0),
 * que el servidor sí conserva y luego rechaza.
 */
export function recortarComoServidor(texto: string): string {
  let inicio = 0;
  let fin = texto.length;
  while (inicio < fin && texto.charCodeAt(inicio) <= 0x20) {
    inicio++;
  }
  while (fin > inicio && texto.charCodeAt(fin - 1) <= 0x20) {
    fin--;
  }
  return texto.slice(inicio, fin);
}

/**
 * Interpreta el monto como lo escribe una persona en Colombia: `250000`, `250.000` o `$ 250.000`
 * (punto = separador de miles). Devuelve `NaN` si no es un entero bien escrito (por ejemplo `1000,5`,
 * `1000.5`, `25.00` o `1e3`), para que la regla de monto lo rechace como "no entero".
 */
export function interpretarMontoEscrito(texto: string): number {
  const limpio = texto.replace(/[\s$]/g, '');
  if (/^\d+$/.test(limpio)) {
    return Number(limpio);
  }
  if (/^\d{1,3}(\.\d{3})+$/.test(limpio)) {
    return Number(limpio.replace(/\./g, ''));
  }
  return Number.NaN;
}

export type ErrorMonto = 'requerido' | 'noEntero' | 'fueraDeRango';
export type ErrorDescripcion = 'vacia' | 'muyLarga' | 'caracteresNoPermitidos';

export function validarMonto(valor: unknown): ErrorMonto | null {
  if (valor === null || valor === undefined || (typeof valor === 'string' && valor.trim() === '')) {
    return 'requerido';
  }
  const numero = typeof valor === 'number' ? valor : interpretarMontoEscrito(String(valor));
  if (!Number.isFinite(numero) || !Number.isInteger(numero)) {
    return 'noEntero';
  }
  if (numero < MONTO_MINIMO || numero > MONTO_MAXIMO) {
    return 'fueraDeRango';
  }
  return null;
}

export function validarDescripcion(valor: string | null | undefined): ErrorDescripcion | null {
  const texto = recortarComoServidor(valor ?? '');
  if (texto.length === 0) {
    return 'vacia';
  }
  if (texto.length > DESCRIPCION_MAX_LONGITUD) {
    return 'muyLarga';
  }
  if (!DESCRIPCION_PERMITIDA_REGEX.test(texto)) {
    return 'caracteresNoPermitidos';
  }
  return null;
}
