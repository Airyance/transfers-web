/**
 * Contraste de color según WCAG 2.2 (1.4.3 texto ≥ 4,5:1 y 1.4.11 componentes y foco ≥ 3:1).
 * axe no puede medir contraste en jsdom (no hay render), así que se verifica aquí con la fórmula oficial.
 * Los colores son los de `transferencias-page.component.scss`: si cambias uno allá, actualízalo aquí.
 */

const PALETA = {
  fondo: '#f8fafc',
  superficie: '#ffffff',
  texto: '#0f172a',
  textoSecundario: '#334155',
  primario: '#1d4ed8',
  primarioHover: '#1e40af',
  errorBg: '#fef2f2',
  errorTexto: '#991b1b',
  exitoBg: '#f0fdf4',
  exitoTexto: '#166534',
  badgeActivaBg: '#dcfce7',
  badgeBloqueadaBg: '#fee2e2',
  botonSecundario: '#e2e8f0',
  botonSecundarioHover: '#cbd5e1',
  textoSobrePrimario: '#ffffff',
  foco: '#0f172a'
} as const;

function luminancia(hex: string): number {
  const canales = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = canales.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a: string, b: string): number {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
}

const TEXTO = 4.5;
const NO_TEXTO = 3;

const PARES: ReadonlyArray<[string, string, string, number]> = [
  ['texto principal sobre fondo de página y tarjetas', PALETA.texto, PALETA.fondo, TEXTO],
  ['texto principal sobre secciones', PALETA.texto, PALETA.superficie, TEXTO],
  ['texto secundario (tipo, etiquetas) sobre secciones', PALETA.textoSecundario, PALETA.superficie, TEXTO],
  ['texto secundario sobre tarjetas de cuenta', PALETA.textoSecundario, PALETA.fondo, TEXTO],
  ['error de campo sobre secciones', PALETA.errorTexto, PALETA.superficie, TEXTO],
  ['alerta de error', PALETA.errorTexto, PALETA.errorBg, TEXTO],
  ['comprobante', PALETA.exitoTexto, PALETA.exitoBg, TEXTO],
  ['insignia ACTIVA', PALETA.exitoTexto, PALETA.badgeActivaBg, TEXTO],
  ['insignia BLOQUEADA', PALETA.errorTexto, PALETA.badgeBloqueadaBg, TEXTO],
  ['botón Transferir', PALETA.textoSobrePrimario, PALETA.primario, TEXTO],
  ['botón Transferir (hover)', PALETA.textoSobrePrimario, PALETA.primarioHover, TEXTO],
  ['botón Actualizar cuentas', PALETA.texto, PALETA.botonSecundario, TEXTO],
  ['botón Actualizar cuentas (hover)', PALETA.texto, PALETA.botonSecundarioHover, TEXTO],
  ['borde de campos de formulario (1.4.11)', PALETA.textoSecundario, PALETA.superficie, NO_TEXTO],
  ['indicador de foco sobre secciones (1.4.11)', PALETA.foco, PALETA.superficie, NO_TEXTO],
  ['indicador de foco sobre fondo de página (1.4.11)', PALETA.foco, PALETA.fondo, NO_TEXTO]
];

describe('Contraste de la paleta (WCAG 2.2 AA)', () => {
  it('la fórmula reproduce los valores de referencia de WCAG', () => {
    expect(contraste('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contraste('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
  });

  it.each(PARES)('%s cumple el mínimo', (_uso, frente, fondo, minimo) => {
    // Arrange / Act
    const razon = contraste(frente, fondo);

    // Assert
    expect(razon).toBeGreaterThanOrEqual(minimo);
  });
});
