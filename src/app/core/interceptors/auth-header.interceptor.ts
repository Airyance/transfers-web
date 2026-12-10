import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { CLIENTE_AUTENTICADO } from '../sesion/cliente-autenticado';

/** Simula la pasarela: agrega `X-Cliente-Id` solo a las llamadas a la API propia (nunca a terceros). */
export const authHeaderInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) {
    return next(req);
  }
  return next(req.clone({ setHeaders: { 'X-Cliente-Id': inject(CLIENTE_AUTENTICADO) } }));
};
