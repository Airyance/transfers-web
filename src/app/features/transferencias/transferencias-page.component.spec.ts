import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { NEVER, Subject, of, throwError } from 'rxjs';
import {
  ANTIGUEDAD_MAXIMA_CUENTAS_MS,
  MENSAJE_RESULTADO_INCIERTO,
  TransferenciasPageComponent
} from './transferencias-page.component';
import { RELOJ } from '../../core/tiempo/reloj';
import { TransferenciasService } from './services/transferencias.service';
import {
  MENSAJES_ERROR_CONTRATO,
  TransferenciaRequest,
  TransferenciaResponse
} from '../../core/models/transferencia.models';
import {
  COMPROBANTE,
  CUENTAS,
  FORMULARIO_VALIDO,
  PaginaTransferencias,
  PROVEEDOR_LOCALE,
  conZonaHoraria,
  errorApi
} from './testing/pagina-transferencias';

/**
 * Pruebas de componente con interacción del usuario: se opera el DOM (seleccionar, escribir, hacer clic)
 * y se verifica lo que la persona ve. El servicio HTTP se reemplaza por un doble controlado.
 */

describe('TransferenciasPageComponent', () => {
  let servicio: {
    obtenerCuentas: ReturnType<typeof vi.fn>;
    crearTransferencia: ReturnType<typeof vi.fn>;
  };
  let pagina: PaginaTransferencias;
  /** Reloj controlado: miércoles 2026-12-09 10:00 en Colombia. */
  let ahoraMs: number;

  async function montar(): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [TransferenciasPageComponent],
      providers: [
        { provide: TransferenciasService, useValue: servicio },
        { provide: RELOJ, useValue: () => ahoraMs },
        PROVEEDOR_LOCALE
      ]
    }).compileComponents();
    const fixture = TestBed.createComponent(TransferenciasPageComponent);
    document.body.appendChild(fixture.nativeElement as HTMLElement); // necesario para verificar el foco
    pagina = new PaginaTransferencias(fixture);
    await pagina.refrescar();
  }

  afterEach(() => {
    document.body.innerHTML = '';
  });

  beforeEach(() => {
    ahoraMs = Date.parse('2026-12-09T15:00:00Z');
    servicio = {
      obtenerCuentas: vi.fn().mockReturnValue(of(CUENTAS)),
      crearTransferencia: vi.fn()
    };
  });

  describe('estados de la lista de cuentas', () => {
    it('muestra el estado de carga mientras llegan las cuentas', async () => {
      // Arrange
      servicio.obtenerCuentas.mockReturnValue(NEVER);

      // Act
      await montar();

      // Assert
      expect(pagina.elemento('[role="status"]').textContent).toContain('Cargando cuentas');
    });

    it('muestra el estado vacío cuando el cliente no tiene cuentas', async () => {
      // Arrange
      servicio.obtenerCuentas.mockReturnValue(of([]));

      // Act
      await montar();

      // Assert
      expect(pagina.texto).toContain('No tienes cuentas registradas para mostrar.');
    });

    it('muestra un error y permite reintentar con "Actualizar cuentas"', async () => {
      // Arrange
      servicio.obtenerCuentas
        .mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 503 })))
        .mockReturnValueOnce(of(CUENTAS));
      await montar();
      expect(pagina.mensajesDeError()).toContain('No fue posible cargar tus cuentas.');

      // Act
      pagina.elemento<HTMLButtonElement>('.seccion-header button').click();
      await pagina.refrescar();

      // Assert
      expect(servicio.obtenerCuentas).toHaveBeenCalledTimes(2);
      expect(pagina.texto).toContain('Ahorro nómina');
      expect(pagina.mensajesDeError()).not.toContain('No fue posible cargar tus cuentas.');
    });

    it('lista cada cuenta con alias, tipo, número enmascarado, saldo y tope con separador de miles', async () => {
      // Arrange / Act
      await montar();

      // Assert
      const tarjetas = pagina.raiz.querySelectorAll('.tarjeta-cuenta');
      expect(tarjetas).toHaveLength(3);
      const primera = tarjetas[0].textContent ?? '';
      expect(primera).toContain('Ahorro nómina');
      expect(primera).toContain('Ahorros');
      expect(primera).toContain('Activa');
      expect(primera).toContain('terminada en 4821');
      expect(primera).toContain('••••4821');
      expect(primera).toMatch(/\$\s?7\.850\.000/);
      expect(primera).toMatch(/\$\s?2\.500\.000/);
    });

    it('nunca muestra un número de cuenta completo', async () => {
      // Arrange / Act
      await montar();

      // Assert
      expect(pagina.texto).not.toMatch(/\d{10,}/);
    });
  });

  describe('validación del formulario (mismas reglas que el servidor)', () => {
    beforeEach(montar);

    it('solo ofrece como origen las cuentas ACTIVAS', () => {
      // Arrange / Act
      const origenes = pagina.opciones('#cuentaOrigenId');

      // Assert
      expect(origenes).toEqual(['CTA-7Q2M', 'CTA-3K9D']);
    });

    it('al enviar vacío muestra los errores de cada campo y no llama al servidor', async () => {
      // Arrange: formulario sin tocar

      // Act
      await pagina.enviar();

      // Assert
      expect(pagina.mensajesDeError()).toEqual(
        expect.arrayContaining([
          'Selecciona la cuenta de origen.',
          'Selecciona la cuenta de destino.',
          'El monto es obligatorio.',
          'La descripción es obligatoria.'
        ])
      );
      expect(servicio.crearTransferencia).not.toHaveBeenCalled();
    });

    it('la lista de destino no ofrece la cuenta elegida como origen', async () => {
      // Arrange / Act
      await pagina.seleccionar('#cuentaOrigenId', 'CTA-7Q2M');

      // Assert
      expect(pagina.opciones('#cuentaDestinoId')).toEqual(['CTA-3K9D', 'CTA-8B1X']);
    });

    it('si elige el destino y luego la misma cuenta como origen, avisa que deben ser diferentes', async () => {
      // Arrange: primero el destino, después el origen (el destino ya elegido deja de ser válido)
      await pagina.seleccionar('#cuentaDestinoId', 'CTA-7Q2M');
      await pagina.seleccionar('#cuentaOrigenId', 'CTA-7Q2M');
      await pagina.escribir('#monto', FORMULARIO_VALIDO.monto);
      await pagina.escribir('#descripcion', FORMULARIO_VALIDO.descripcion);

      // Act
      await pagina.enviar();

      // Assert
      expect(pagina.mensajesDeError()).toContain('La cuenta origen y la cuenta destino deben ser diferentes.');
      expect(servicio.crearTransferencia).not.toHaveBeenCalled();
    });

    it.each([
      ['999', 'El monto debe estar entre $1.000 y $5.000.000.'],
      ['5000001', 'El monto debe estar entre $1.000 y $5.000.000.'],
      ['1000.5', 'El monto debe ser un número entero.']
    ])('rechaza el monto %s', async (monto, mensaje) => {
      // Arrange
      await pagina.llenarFormulario({ ...FORMULARIO_VALIDO, monto });

      // Act
      await pagina.enviar();

      // Assert
      expect(pagina.mensajesDeError()).toContain(mensaje);
      expect(servicio.crearTransferencia).not.toHaveBeenCalled();
    });

    it.each([
      ['Pago @casa', 'Solo se permiten letras, números, espacios y los caracteres . , -'],
      ['x'.repeat(41), 'La descripción no puede superar 40 caracteres.'],
      ['    ', 'La descripción es obligatoria.']
    ])('rechaza la descripción "%s"', async (descripcion, mensaje) => {
      // Arrange
      await pagina.llenarFormulario({ ...FORMULARIO_VALIDO, descripcion });

      // Act
      await pagina.enviar();

      // Assert
      expect(pagina.mensajesDeError()).toContain(mensaje);
      expect(servicio.crearTransferencia).not.toHaveBeenCalled();
    });

    it('acepta tildes y eñes, y envía la descripción recortada', async () => {
      // Arrange
      servicio.crearTransferencia.mockReturnValue(of(COMPROBANTE));
      await pagina.llenarFormulario({ ...FORMULARIO_VALIDO, descripcion: '  Cuota Ñandú, año 3-4.  ' });

      // Act
      await pagina.enviar();

      // Assert
      const [solicitud] = servicio.crearTransferencia.mock.calls[0] as [TransferenciaRequest, string];
      expect(solicitud).toEqual({
        cuentaOrigenId: 'CTA-7Q2M',
        cuentaDestinoId: 'CTA-3K9D',
        monto: 250000,
        descripcion: 'Cuota Ñandú, año 3-4.'
      });
    });
  });

  describe('envío de la transferencia', () => {
    beforeEach(montar);

    it('muestra el comprobante con identificador, fecha contable y montos, y recarga las cuentas', async () => {
      // Arrange
      servicio.crearTransferencia.mockReturnValue(of(COMPROBANTE));
      await pagina.llenarFormulario(FORMULARIO_VALIDO);

      // Act
      await pagina.enviar();

      // Assert
      const comprobante = pagina.elemento('.comprobante').textContent ?? '';
      expect(comprobante).toContain('TRF-183224E7');
      expect(comprobante).toContain('9 de diciembre de 2026');
      expect(comprobante).toMatch(/\$\s?250\.000/);
      expect(comprobante).toMatch(/\$\s?7\.600\.000/);
      expect(servicio.obtenerCuentas).toHaveBeenCalledTimes(2);
      expect(pagina.elemento<HTMLInputElement>('#monto').value).toBe('');
    });

    it('deshabilita el botón mientras procesa para evitar envíos dobles', async () => {
      // Arrange
      const respuesta = new Subject<TransferenciaResponse>();
      servicio.crearTransferencia.mockReturnValue(respuesta);
      await pagina.llenarFormulario(FORMULARIO_VALIDO);

      // Act
      await pagina.enviar();
      pagina.botonTransferir.click();
      await pagina.refrescar();

      // Assert
      expect(pagina.botonTransferir.disabled).toBe(true);
      expect(pagina.botonTransferir.textContent).toContain('Procesando transferencia');
      expect(servicio.crearTransferencia).toHaveBeenCalledTimes(1);
      respuesta.next(COMPROBANTE);
      respuesta.complete();
      await pagina.refrescar();
      expect(pagina.botonTransferir.disabled).toBe(false);
    });

    it('envía una Idempotency-Key con formato UUID', async () => {
      // Arrange
      servicio.crearTransferencia.mockReturnValue(of(COMPROBANTE));
      await pagina.llenarFormulario(FORMULARIO_VALIDO);

      // Act
      await pagina.enviar();

      // Assert
      const [, clave] = servicio.crearTransferencia.mock.calls[0] as [TransferenciaRequest, string];
      expect(clave).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
    });

    it('al reintentar sin cambiar los datos reutiliza la misma Idempotency-Key (no duplica la transferencia)', async () => {
      // Arrange
      servicio.crearTransferencia
        .mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 0 })))
        .mockReturnValueOnce(of(COMPROBANTE));
      await pagina.llenarFormulario(FORMULARIO_VALIDO);

      // Act
      await pagina.enviar();
      await pagina.enviar();

      // Assert
      const claves = servicio.crearTransferencia.mock.calls.map((c) => c[1] as string);
      expect(claves).toHaveLength(2);
      expect(claves[1]).toBe(claves[0]);
    });

    it('si el usuario cambia los datos tras un error, usa una Idempotency-Key nueva (otra intención)', async () => {
      // Arrange
      servicio.crearTransferencia
        .mockReturnValueOnce(throwError(() => errorApi(422, 'SALDO_INSUFICIENTE')))
        .mockReturnValueOnce(of(COMPROBANTE));
      await pagina.llenarFormulario(FORMULARIO_VALIDO);
      await pagina.enviar();

      // Act
      await pagina.escribir('#monto', '100000');
      await pagina.enviar();

      // Assert
      const claves = servicio.crearTransferencia.mock.calls.map((c) => c[1] as string);
      expect(claves[1]).not.toBe(claves[0]);
    });

    it.each(Object.entries(MENSAJES_ERROR_CONTRATO))(
      'muestra un mensaje claro para el código %s',
      async (codigo, mensajeEsperado) => {
        // Arrange
        const status = codigo === 'DATOS_INVALIDOS' ? 400 : codigo === 'ACCESO_DENEGADO' ? 403
          : codigo === 'IDEMPOTENCIA_CONFLICTO' ? 409 : 422;
        servicio.crearTransferencia.mockReturnValue(throwError(() => errorApi(status, codigo)));
        await pagina.llenarFormulario(FORMULARIO_VALIDO);

        // Act
        await pagina.enviar();

        // Assert
        expect(pagina.mensajesDeError()).toContain(mensajeEsperado);
        expect(pagina.raiz.querySelector('.comprobante')).toBeNull();
      }
    );

    it('cubre con mensaje propio todos los códigos de error del contrato', () => {
      // Arrange
      const codigosContrato = [
        'DATOS_INVALIDOS',
        'ACCESO_DENEGADO',
        'IDEMPOTENCIA_CONFLICTO',
        'MISMA_CUENTA',
        'CUENTA_NO_HABILITADA',
        'SALDO_INSUFICIENTE',
        'TOPE_DIARIO_EXCEDIDO'
      ];

      // Act / Assert
      expect(Object.keys(MENSAJES_ERROR_CONTRATO).sort()).toEqual([...codigosContrato].sort());
    });

    it('ante un 500 sin cuerpo del contrato avisa que el resultado es incierto, sin detalles internos', async () => {
      // Arrange
      servicio.crearTransferencia.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 500, error: 'java.lang.NullPointerException at ...' }))
      );
      await pagina.llenarFormulario(FORMULARIO_VALIDO);

      // Act
      await pagina.enviar();

      // Assert
      expect(pagina.mensajesDeError()).toContain(MENSAJE_RESULTADO_INCIERTO);
      expect(pagina.texto).not.toContain('NullPointerException');
    });

    it('al corregir los datos después de un error, el mensaje de error desaparece', async () => {
      // Arrange
      servicio.crearTransferencia.mockReturnValue(throwError(() => errorApi(422, 'TOPE_DIARIO_EXCEDIDO')));
      await pagina.llenarFormulario(FORMULARIO_VALIDO);
      await pagina.enviar();
      expect(pagina.mensajesDeError()).toContain(MENSAJES_ERROR_CONTRATO['TOPE_DIARIO_EXCEDIDO']);

      // Act
      await pagina.escribir('#monto', '1000');

      // Assert
      expect(pagina.mensajesDeError()).not.toContain(MENSAJES_ERROR_CONTRATO['TOPE_DIARIO_EXCEDIDO']);
    });
  });

  describe('accesibilidad del formulario', () => {
    beforeEach(montar);

    it('marca los campos obligatorios y enlaza la ayuda permanente', () => {
      // Arrange / Act
      const monto = pagina.elemento<HTMLInputElement>('#monto');

      // Assert
      for (const id of ['#cuentaOrigenId', '#cuentaDestinoId', '#monto', '#descripcion']) {
        expect(pagina.elemento(id).hasAttribute('required')).toBe(true);
      }
      expect(monto.getAttribute('aria-invalid')).toBe('false');
      expect(pagina.descripcionAccesible('#monto')).toContain('Entre $1.000 y $5.000.000');
    });

    it('al enviar con errores marca aria-invalid, enlaza cada error y lleva el foco al primer campo inválido', async () => {
      // Arrange: formulario vacío

      // Act
      await pagina.enviar();

      // Assert
      const origen = pagina.elemento<HTMLSelectElement>('#cuentaOrigenId');
      expect(origen.getAttribute('aria-invalid')).toBe('true');
      expect(pagina.descripcionAccesible('#cuentaOrigenId')).toBe('Selecciona la cuenta de origen.');
      expect(pagina.descripcionAccesible('#monto')).toContain('El monto es obligatorio.');
      expect(document.activeElement).toBe(origen);
    });

    it('lleva el foco al primer campo inválido aunque no sea el primero del formulario', async () => {
      // Arrange
      await pagina.llenarFormulario({ ...FORMULARIO_VALIDO, descripcion: 'Pago #1' });

      // Act
      await pagina.enviar();

      // Assert
      expect(document.activeElement).toBe(pagina.elemento('#descripcion'));
    });

    it('la misma cuenta se informa en el campo destino', async () => {
      // Arrange
      await pagina.seleccionar('#cuentaDestinoId', 'CTA-7Q2M');
      await pagina.seleccionar('#cuentaOrigenId', 'CTA-7Q2M');

      // Act
      await pagina.enviar();

      // Assert
      expect(pagina.elemento('#cuentaDestinoId').getAttribute('aria-invalid')).toBe('true');
      expect(pagina.descripcionAccesible('#cuentaDestinoId')).toBe(
        'La cuenta origen y la cuenta destino deben ser diferentes.'
      );
    });

    it('tras aplicar la transferencia lleva el foco al comprobante', async () => {
      // Arrange
      servicio.crearTransferencia.mockReturnValue(of(COMPROBANTE));
      await pagina.llenarFormulario(FORMULARIO_VALIDO);

      // Act
      await pagina.enviar();

      // Assert
      expect(document.activeElement).toBe(pagina.elemento('#titulo-comprobante'));
    });

    it('el estado de la lista vive en una región role="status" que existe desde el inicio', () => {
      expect(pagina.raiz.querySelectorAll('[role="status"]')).toHaveLength(1);
    });
  });

  describe('protección de datos y entrada del monto', () => {
    beforeEach(montar);

    it('monto y descripción no se guardan en el autocompletado del navegador', () => {
      expect(pagina.elemento('#monto').getAttribute('autocomplete')).toBe('off');
      expect(pagina.elemento('#descripcion').getAttribute('autocomplete')).toBe('off');
    });

    it('el monto usa teclado numérico sin type="number" (que acepta "e" y cambia con la rueda del ratón)', () => {
      const monto = pagina.elemento<HTMLInputElement>('#monto');
      expect(monto.type).toBe('text');
      expect(monto.getAttribute('inputmode')).toBe('numeric');
    });

    it('no guarda datos en localStorage ni sessionStorage', async () => {
      // Arrange
      servicio.crearTransferencia.mockReturnValue(of(COMPROBANTE));
      await pagina.llenarFormulario(FORMULARIO_VALIDO);

      // Act
      await pagina.enviar();

      // Assert
      expect(localStorage.length).toBe(0);
      expect(sessionStorage.length).toBe(0);
    });

    it.each([
      ['250.000', 250000],
      ['$ 1.500.000', 1500000],
      ['5000', 5000]
    ])('interpreta "%s" con separador de miles y envía %s', async (escrito, enviado) => {
      // Arrange
      servicio.crearTransferencia.mockReturnValue(of(COMPROBANTE));
      await pagina.llenarFormulario({ ...FORMULARIO_VALIDO, monto: escrito });

      // Act
      await pagina.enviar();

      // Assert
      const [solicitud] = servicio.crearTransferencia.mock.calls[0] as [TransferenciaRequest, string];
      expect(solicitud.monto).toBe(enviado);
    });

    it('rechaza "1000,5" (coma decimal en Colombia) como no entero', async () => {
      // Arrange
      await pagina.llenarFormulario({ ...FORMULARIO_VALIDO, monto: '1000,5' });

      // Act
      await pagina.enviar();

      // Assert
      expect(pagina.mensajesDeError()).toContain('El monto debe ser un número entero.');
      expect(servicio.crearTransferencia).not.toHaveBeenCalled();
    });
  });

  describe('fecha contable visible', () => {
    it.each(['America/Bogota', 'UTC', 'Asia/Tokyo', 'Pacific/Honolulu', 'Pacific/Kiritimati'])(
      'muestra el 9 de diciembre de 2026 sin correrlo de día aunque el navegador esté en %s',
      async (zona) => {
        await conZonaHoraria(zona, async () => {
          // Arrange / Act: la pantalla se dibuja con el navegador en esa zona
          servicio.crearTransferencia.mockReturnValue(of(COMPROBANTE));
          await montar();
          await pagina.llenarFormulario(FORMULARIO_VALIDO);
          await pagina.enviar();

          // Assert
          expect(pagina.elemento('.fecha-contable').textContent).toContain('9 de diciembre de 2026');
          expect(pagina.elemento('.comprobante').textContent).toContain('9 de diciembre de 2026');
        });
      }
    );
  });

  describe('pantalla abierta mucho tiempo y resultados inciertos', () => {
    beforeEach(montar);

    function cambiarVisibilidad(estado: DocumentVisibilityState): void {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => estado });
      document.dispatchEvent(new Event('visibilitychange'));
    }

    afterEach(() => {
      Reflect.deleteProperty(document, 'visibilityState');
    });

    it('al volver a la pestaña después de más de un minuto recarga saldos y topes', async () => {
      // Arrange
      ahoraMs += ANTIGUEDAD_MAXIMA_CUENTAS_MS;

      // Act
      cambiarVisibilidad('visible');
      await pagina.refrescar();

      // Assert
      expect(servicio.obtenerCuentas).toHaveBeenCalledTimes(2);
    });

    it('al volver a la pestaña antes de un minuto no repite la consulta', async () => {
      // Arrange
      ahoraMs += ANTIGUEDAD_MAXIMA_CUENTAS_MS - 1;

      // Act
      cambiarVisibilidad('visible');
      await pagina.refrescar();

      // Assert
      expect(servicio.obtenerCuentas).toHaveBeenCalledTimes(1);
    });

    it('al ocultar la pestaña no consulta', async () => {
      // Arrange
      ahoraMs += 10 * ANTIGUEDAD_MAXIMA_CUENTAS_MS;

      // Act
      cambiarVisibilidad('hidden');
      await pagina.refrescar();

      // Assert
      expect(servicio.obtenerCuentas).toHaveBeenCalledTimes(1);
    });

    it.each([0, 503])(
      'si no hay respuesta confiable (status %s) avisa que puede reintentar sin duplicar y recarga los saldos',
      async (status) => {
        // Arrange
        servicio.crearTransferencia.mockReturnValue(throwError(() => new HttpErrorResponse({ status })));
        await pagina.llenarFormulario(FORMULARIO_VALIDO);

        // Act
        await pagina.enviar();

        // Assert
        expect(pagina.mensajesDeError()).toContain(MENSAJE_RESULTADO_INCIERTO);
        expect(servicio.obtenerCuentas).toHaveBeenCalledTimes(2);
      }
    );

    it('un error de negocio no recarga los saldos (el resultado es seguro: no se aplicó)', async () => {
      // Arrange
      servicio.crearTransferencia.mockReturnValue(throwError(() => errorApi(422, 'SALDO_INSUFICIENTE')));
      await pagina.llenarFormulario(FORMULARIO_VALIDO);

      // Act
      await pagina.enviar();

      // Assert
      expect(servicio.obtenerCuentas).toHaveBeenCalledTimes(1);
    });
  });
});
