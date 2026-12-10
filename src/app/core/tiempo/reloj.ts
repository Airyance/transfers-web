import { InjectionToken } from '@angular/core';

/** Fuente de la hora actual (ms desde epoch). Se inyecta para poder fijarla en las pruebas. */
export const RELOJ = new InjectionToken<() => number>('RELOJ', {
  providedIn: 'root',
  factory: () => () => Date.now()
});
