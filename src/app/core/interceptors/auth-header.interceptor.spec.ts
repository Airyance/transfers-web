import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { authHeaderInterceptor } from './auth-header.interceptor';
import { CLIENTE_AUTENTICADO } from '../sesion/cliente-autenticado';

describe('authHeaderInterceptor (simulación de la pasarela)', () => {
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authHeaderInterceptor])),
        provideHttpClientTesting(),
        { provide: CLIENTE_AUTENTICADO, useValue: 'CLI-PRUEBA' }
      ]
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('agrega X-Cliente-Id del cliente autenticado a las llamadas a /api/', () => {
    // Arrange / Act
    http.get('/api/v1/clientes/CLI-PRUEBA/cuentas').subscribe();

    // Assert
    const peticion = backend.expectOne('/api/v1/clientes/CLI-PRUEBA/cuentas');
    expect(peticion.request.headers.get('X-Cliente-Id')).toBe('CLI-PRUEBA');
    peticion.flush([]);
  });

  it('no envía la identidad del cliente a otros dominios', () => {
    // Arrange / Act
    http.get('https://otro-dominio.example/recurso').subscribe();

    // Assert
    const peticion = backend.expectOne('https://otro-dominio.example/recurso');
    expect(peticion.request.headers.has('X-Cliente-Id')).toBe(false);
    peticion.flush({});
  });
});
