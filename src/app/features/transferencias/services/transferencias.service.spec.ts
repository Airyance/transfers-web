import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TransferenciasService } from './transferencias.service';
import { CLIENTE_AUTENTICADO } from '../../../core/sesion/cliente-autenticado';

describe('TransferenciasService', () => {
  let servicio: TransferenciasService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: CLIENTE_AUTENTICADO, useValue: 'CLI-0007' }]
    });
    servicio = TestBed.inject(TransferenciasService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('consulta las cuentas del cliente autenticado', () => {
    // Arrange / Act
    servicio.obtenerCuentas().subscribe();

    // Assert
    const peticion = backend.expectOne('/api/v1/clientes/CLI-0007/cuentas');
    expect(peticion.request.method).toBe('GET');
    peticion.flush([]);
  });

  it('crea la transferencia con el cuerpo del contrato y la Idempotency-Key', () => {
    // Arrange
    const solicitud = { cuentaOrigenId: 'CTA-7Q2M', cuentaDestinoId: 'CTA-3K9D', monto: 250000, descripcion: 'Pago' };

    // Act
    servicio.crearTransferencia(solicitud, '6f1c2d4e-1111-4111-8111-111111111111').subscribe();

    // Assert
    const peticion = backend.expectOne('/api/v1/transferencias');
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual(solicitud);
    expect(peticion.request.headers.get('Idempotency-Key')).toBe('6f1c2d4e-1111-4111-8111-111111111111');
    peticion.flush({});
  });
});
