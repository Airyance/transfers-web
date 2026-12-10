import {
  interpretarMontoEscrito,
  recortarComoServidor,
  validarDescripcion,
  validarMonto
} from './transferencia.reglas';

/**
 * Mismos casos que `TransferenciaRequestTest` del servidor: si un caso cambia allá, debe cambiar aquí.
 */
describe('Reglas de transferencia (espejo del servidor)', () => {
  describe('monto', () => {
    it.each([1000, 1000.0, 250000, 5000000])('acepta el valor numérico %s (igual que el servidor)', (monto) => {
      // Arrange / Act
      const error = validarMonto(monto);

      // Assert
      expect(error).toBeNull();
    });

    it.each(['1000', '250000', '250.000', '$ 250.000', ' 5.000.000 ', '1.000'])(
      'acepta el monto escrito "%s"',
      (monto) => {
        expect(validarMonto(monto)).toBeNull();
      }
    );

    it.each([null, undefined, '', '   '])('exige el monto (%s)', (monto) => {
      expect(validarMonto(monto)).toBe('requerido');
    });

    it.each([1000.5, '1000,5', '1000.5', '1000.50', '25.00', '2.50.000', 'abc', '1e3', '-1000', Number.NaN])(
      'rechaza %s por no ser un entero bien escrito',
      (monto) => {
        expect(validarMonto(monto)).toBe('noEntero');
      }
    );

    it.each([999, '999', 5000001, '5.000.001', 0])('rechaza %s por estar fuera de 1.000 a 5.000.000', (monto) => {
      expect(validarMonto(monto)).toBe('fueraDeRango');
    });
  });

  describe('interpretarMontoEscrito', () => {
    it.each([
      ['250000', 250000],
      ['250.000', 250000],
      ['$ 1.234.567', 1234567]
    ])('"%s" → %s', (texto, esperado) => {
      expect(interpretarMontoEscrito(texto)).toBe(esperado);
    });
  });

  describe('descripción', () => {
    it.each(['Pago arriendo', '  Pago Ñandú, cuota 3-4.  ', 'Ahorro nómina', 'a'.repeat(40)])(
      'acepta "%s"',
      (descripcion) => {
        expect(validarDescripcion(descripcion)).toBeNull();
      }
    );

    it.each([null, undefined, '', '   ', '\t\n'])('exige descripción (%j)', (descripcion) => {
      expect(validarDescripcion(descripcion)).toBe('vacia');
    });

    it('rechaza 41 caracteres después de recortar', () => {
      // Arrange
      const descripcion = 'Descripción excesivamente larga de 41 car';

      // Act
      const error = validarDescripcion(descripcion);

      // Assert
      expect(descripcion).toHaveLength(41);
      expect(error).toBe('muyLarga');
    });

    it('acepta 40 caracteres con espacios en los extremos (se mide después de recortar)', () => {
      expect(validarDescripcion(`   ${'b'.repeat(40)}   `)).toBeNull();
    });

    it.each(['Pago @casa', 'Pago #1', 'Pago\u00A0casa', 'Pago_casa', '<script>'])(
      'rechaza caracteres no permitidos en "%s"',
      (descripcion) => {
        expect(validarDescripcion(descripcion)).toBe('caracteresNoPermitidos');
      }
    );
  });

  describe('recortarComoServidor', () => {
    it('quita espacios y caracteres de control de los extremos, como String.trim() de Java', () => {
      expect(recortarComoServidor(' \t Pago \n')).toBe('Pago');
    });

    it('conserva el espacio duro (U+00A0), que Java no recorta', () => {
      expect(recortarComoServidor('\u00A0Pago')).toBe('\u00A0Pago');
    });
  });
});
