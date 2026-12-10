import { LOCALE_ID, Provider } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeEsCo from '@angular/common/locales/es-CO';
import { ComponentFixture } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { TransferenciasPageComponent } from '../transferencias-page.component';
import { Cuenta, TransferenciaResponse } from '../../../core/models/transferencia.models';

/** Datos y Page Object compartidos por las pruebas de la pantalla (no es código de producción). */

registerLocaleData(localeEsCo);

/** Mismo locale que `app.config.ts`, para que las pruebas vean los montos como el usuario ($ 7.850.000). */
export const PROVEEDOR_LOCALE: Provider = { provide: LOCALE_ID, useValue: 'es-CO' };

// ---------- Datos de prueba ----------

export const CUENTAS: Cuenta[] = [
  {
    id: 'CTA-7Q2M',
    tipo: 'AHORROS',
    alias: 'Ahorro nómina',
    numeroEnmascarado: '••••4821',
    estado: 'ACTIVA',
    saldoDisponible: 7850000,
    fechaContable: '2026-12-09',
    topeDisponible: 2500000
  },
  {
    id: 'CTA-3K9D',
    tipo: 'CORRIENTE',
    alias: 'Gastos casa',
    numeroEnmascarado: '••••1530',
    estado: 'ACTIVA',
    saldoDisponible: 1200000,
    fechaContable: '2026-12-09',
    topeDisponible: 10000000
  },
  {
    id: 'CTA-8B1X',
    tipo: 'AHORROS',
    alias: 'Ahorro viaje',
    numeroEnmascarado: '••••7702',
    estado: 'BLOQUEADA',
    saldoDisponible: 500000,
    fechaContable: '2026-12-09',
    topeDisponible: 10000000
  }
];

export const COMPROBANTE: TransferenciaResponse = {
  id: 'TRF-183224E7',
  estado: 'APLICADA',
  fechaContable: '2026-12-09',
  monto: 250000,
  saldoDisponibleOrigen: 7600000
};

export function errorApi(status: number, codigo: string): HttpErrorResponse {
  return new HttpErrorResponse({ status, error: { codigo, mensaje: `mensaje del servidor ${codigo}` } });
}

// ---------- Página de prueba (Page Object) ----------

export class PaginaTransferencias {
  constructor(private readonly fixture: ComponentFixture<TransferenciasPageComponent>) {}

  get raiz(): HTMLElement {
    return this.fixture.nativeElement as HTMLElement;
  }

  get texto(): string {
    return this.raiz.textContent ?? '';
  }

  elemento<T extends Element>(selector: string): T {
    const el = this.raiz.querySelector<T>(selector);
    if (!el) {
      throw new Error(`No se encontró ${selector}`);
    }
    return el;
  }

  get botonTransferir(): HTMLButtonElement {
    return this.elemento<HTMLButtonElement>('button[type="submit"]');
  }

  opciones(selectorSelect: string): string[] {
    return Array.from(this.elemento<HTMLSelectElement>(selectorSelect).options)
      .map((o) => o.value)
      .filter((v) => v !== '');
  }

  /** Alertas (`role="alert"`) y errores de campo visibles, en orden de aparición. */
  mensajesDeError(): string[] {
    return Array.from(this.raiz.querySelectorAll('[role="alert"], .error-campo'))
      .map((a) => (a.textContent ?? '').trim())
      .filter((t) => t.length > 0);
  }

  /** Texto de los elementos a los que apunta `aria-describedby` del campo. */
  descripcionAccesible(selector: string): string {
    const ids = this.elemento(selector).getAttribute('aria-describedby') ?? '';
    return ids
      .split(' ')
      .filter(Boolean)
      .map((id) => (this.raiz.querySelector(`#${id}`)?.textContent ?? '').trim())
      .join(' | ');
  }

  async refrescar(): Promise<void> {
    this.fixture.detectChanges();
    await this.fixture.whenStable();
  }

  async seleccionar(selector: string, valor: string): Promise<void> {
    const select = this.elemento<HTMLSelectElement>(selector);
    select.value = valor;
    select.dispatchEvent(new Event('change'));
    select.dispatchEvent(new Event('blur'));
    await this.refrescar();
  }

  async escribir(selector: string, valor: string): Promise<void> {
    const input = this.elemento<HTMLInputElement>(selector);
    input.value = valor;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    await this.refrescar();
  }

  async llenarFormulario(datos: { origen: string; destino: string; monto: string; descripcion: string }): Promise<void> {
    await this.seleccionar('#cuentaOrigenId', datos.origen);
    await this.seleccionar('#cuentaDestinoId', datos.destino);
    await this.escribir('#monto', datos.monto);
    await this.escribir('#descripcion', datos.descripcion);
  }

  async enviar(): Promise<void> {
    this.botonTransferir.click();
    await this.refrescar();
  }
}

export const FORMULARIO_VALIDO = {
  origen: 'CTA-7Q2M',
  destino: 'CTA-3K9D',
  monto: '250000',
  descripcion: '  Pago arriendo  '
};

/**
 * Ejecuta `accion` con otra zona horaria del proceso (Node respeta el cambio de `TZ` en caliente) y la restaura.
 * Sirve para probar que las fechas contables (`yyyy-MM-dd`) no se corren de día según dónde esté el navegador.
 */
export async function conZonaHoraria(zona: string, accion: () => Promise<void>): Promise<void> {
  const entorno = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
  const zonaOriginal = Intl.DateTimeFormat().resolvedOptions().timeZone;
  entorno['TZ'] = zona;
  try {
    await accion();
  } finally {
    entorno['TZ'] = zonaOriginal;
  }
}
