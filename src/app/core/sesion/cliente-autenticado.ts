import { InjectionToken } from '@angular/core';

/**
 * Cliente autenticado. En producción lo resuelve la pasarela, que además agrega `X-Cliente-Id`.
 * En local se simula con CLI-0007, como pide el enunciado. Es el único lugar donde aparece.
 */
export const CLIENTE_AUTENTICADO = new InjectionToken<string>('CLIENTE_AUTENTICADO', {
  providedIn: 'root',
  factory: () => 'CLI-0007'
});
