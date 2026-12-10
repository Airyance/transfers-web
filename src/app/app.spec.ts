import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { App } from './app';
import { TransferenciasService } from './features/transferencias/services/transferencias.service';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        { provide: TransferenciasService, useValue: { obtenerCuentas: () => of([]), crearTransferencia: vi.fn() } }
      ]
    }).compileComponents();
  });

  it('muestra la pantalla Transferir entre mis cuentas', async () => {
    // Arrange
    const fixture = TestBed.createComponent(App);

    // Act
    await fixture.whenStable();

    // Assert
    const titulo = (fixture.nativeElement as HTMLElement).querySelector('h1');
    expect(titulo?.textContent).toContain('Transferir entre mis cuentas');
  });
});
