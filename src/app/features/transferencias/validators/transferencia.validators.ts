import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import {
  DESCRIPCION_MAX_LONGITUD,
  MONTO_MAXIMO,
  MONTO_MINIMO,
  validarDescripcion,
  validarMonto
} from './transferencia.reglas';

/** Adaptadores de las reglas puras (`transferencia.reglas.ts`) a validadores de formularios reactivos. */

export function montoEnteroRangoValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    switch (validarMonto(control.value)) {
      case 'requerido':
        return { required: true };
      case 'noEntero':
        return { noEntero: true };
      case 'fueraDeRango':
        return { rangoMonto: { min: MONTO_MINIMO, max: MONTO_MAXIMO } };
      default:
        return null;
    }
  };
}

export function descripcionReglasValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    switch (validarDescripcion(control.value as string | null)) {
      case 'vacia':
        return { descripcionVacia: true };
      case 'muyLarga':
        return { longitudExcedida: { max: DESCRIPCION_MAX_LONGITUD } };
      case 'caracteresNoPermitidos':
        return { caracteresNoPermitidos: true };
      default:
        return null;
    }
  };
}

export function cuentasOrigenDestinoDistintasValidator(): ValidatorFn {
  return (grupo: AbstractControl): ValidationErrors | null => {
    const origen = grupo.get('cuentaOrigenId')?.value as string | null | undefined;
    const destino = grupo.get('cuentaDestinoId')?.value as string | null | undefined;
    return origen && destino && origen === destino ? { mismaCuenta: true } : null;
  };
}
