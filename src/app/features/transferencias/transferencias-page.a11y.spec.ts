import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { NEVER, of, throwError } from 'rxjs';
import axe from 'axe-core';
import { TransferenciasPageComponent } from './transferencias-page.component';
import { TransferenciasService } from './services/transferencias.service';
import {
  COMPROBANTE,
  CUENTAS,
  FORMULARIO_VALIDO,
  PaginaTransferencias,
  PROVEEDOR_LOCALE,
  errorApi
} from './testing/pagina-transferencias';

/**
 * Revisión automática de accesibilidad (axe-core, reglas WCAG 2.0/2.1/2.2 A y AA) en cada estado de la pantalla.
 *
 * Limitación conocida: jsdom no calcula estilos ni dibuja, así que la regla `color-contrast` no se puede evaluar
 * aquí. El contraste se verifica en `paleta-contraste.spec.ts` con la fórmula de WCAG sobre los colores del tema.
 */

const ETIQUETAS_WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function revisarAccesibilidad(contenedor: HTMLElement): Promise<string[]> {
  const resultado = await axe.run(contenedor, {
    runOnly: { type: 'tag', values: ETIQUETAS_WCAG },
    rules: { 'color-contrast': { enabled: false } }
  });
  return resultado.violations.map(
    (v) => `${v.id} (${v.impact}): ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`
  );
}

describe('Accesibilidad de la pantalla Transferir entre mis cuentas (axe)', () => {
  let servicio: { obtenerCuentas: ReturnType<typeof vi.fn>; crearTransferencia: ReturnType<typeof vi.fn> };

  async function montar(): Promise<PaginaTransferencias> {
    await TestBed.configureTestingModule({
      imports: [TransferenciasPageComponent],
      providers: [{ provide: TransferenciasService, useValue: servicio }, PROVEEDOR_LOCALE]
    }).compileComponents();
    const fixture = TestBed.createComponent(TransferenciasPageComponent);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    const pagina = new PaginaTransferencias(fixture);
    await pagina.refrescar();
    return pagina;
  }

  beforeEach(() => {
    servicio = { obtenerCuentas: vi.fn().mockReturnValue(of(CUENTAS)), crearTransferencia: vi.fn() };
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('control negativo: la revisión sí detecta una violación conocida', async () => {
    // Arrange: un campo sin etiqueta y una imagen sin texto alternativo
    const contenedor = document.createElement('main');
    contenedor.innerHTML = '<input type="text"><img src="x.png">';
    document.body.appendChild(contenedor);

    // Act
    const violaciones = await revisarAccesibilidad(contenedor);

    // Assert
    expect(violaciones.some((v) => v.startsWith('label'))).toBe(true);
    expect(violaciones.some((v) => v.startsWith('image-alt'))).toBe(true);
  });

  it('estado de carga sin violaciones', async () => {
    // Arrange
    servicio.obtenerCuentas.mockReturnValue(NEVER);
    const pagina = await montar();

    // Act
    const violaciones = await revisarAccesibilidad(pagina.raiz);

    // Assert
    expect(violaciones).toEqual([]);
  });

  it('estado de error de carga sin violaciones', async () => {
    // Arrange
    servicio.obtenerCuentas.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 503 })));
    const pagina = await montar();

    // Act
    const violaciones = await revisarAccesibilidad(pagina.raiz);

    // Assert
    expect(violaciones).toEqual([]);
  });

  it('lista de cuentas y formulario sin violaciones', async () => {
    // Arrange
    const pagina = await montar();

    // Act
    const violaciones = await revisarAccesibilidad(pagina.raiz);

    // Assert
    expect(violaciones).toEqual([]);
  });

  it('formulario con errores de validación visibles sin violaciones', async () => {
    // Arrange
    const pagina = await montar();
    await pagina.enviar();

    // Act
    const violaciones = await revisarAccesibilidad(pagina.raiz);

    // Assert
    expect(pagina.mensajesDeError().length).toBeGreaterThan(0);
    expect(violaciones).toEqual([]);
  });

  it('error de negocio del servidor sin violaciones', async () => {
    // Arrange
    servicio.crearTransferencia.mockReturnValue(throwError(() => errorApi(422, 'SALDO_INSUFICIENTE')));
    const pagina = await montar();
    await pagina.llenarFormulario(FORMULARIO_VALIDO);
    await pagina.enviar();

    // Act
    const violaciones = await revisarAccesibilidad(pagina.raiz);

    // Assert
    expect(violaciones).toEqual([]);
  });

  it('comprobante de transferencia sin violaciones', async () => {
    // Arrange
    servicio.crearTransferencia.mockReturnValue(of(COMPROBANTE));
    const pagina = await montar();
    await pagina.llenarFormulario(FORMULARIO_VALIDO);
    await pagina.enviar();

    // Act
    const violaciones = await revisarAccesibilidad(pagina.raiz);

    // Assert
    expect(pagina.raiz.querySelector('.comprobante')).not.toBeNull();
    expect(violaciones).toEqual([]);
  });
});
