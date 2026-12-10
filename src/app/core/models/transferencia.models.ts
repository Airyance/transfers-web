export type TipoCuenta = 'AHORROS' | 'CORRIENTE';
export type EstadoCuenta = 'ACTIVA' | 'BLOQUEADA';

export interface Cuenta {
  readonly id: string;
  readonly tipo: TipoCuenta;
  readonly alias: string;
  readonly numeroEnmascarado: string;
  readonly estado: EstadoCuenta;
  readonly saldoDisponible: number;
  readonly fechaContable: string;
  readonly topeDisponible: number;
}

export interface TransferenciaRequest {
  readonly cuentaOrigenId: string;
  readonly cuentaDestinoId: string;
  readonly monto: number;
  readonly descripcion: string;
}

export interface TransferenciaResponse {
  readonly id: string;
  readonly estado: 'APLICADA';
  readonly fechaContable: string;
  readonly monto: number;
  readonly saldoDisponibleOrigen: number;
}

export interface ApiErrorResponse {
  readonly codigo: string;
  readonly mensaje: string;
}

/** Textos legibles para los valores del contrato (el contrato no cambia; solo cómo se muestran). */
export const ETIQUETA_TIPO_CUENTA: Record<TipoCuenta, string> = { AHORROS: 'Ahorros', CORRIENTE: 'Corriente' };
export const ETIQUETA_ESTADO_CUENTA: Record<EstadoCuenta, string> = { ACTIVA: 'Activa', BLOQUEADA: 'Bloqueada' };
export const ETIQUETA_ESTADO_TRANSFERENCIA: Record<TransferenciaResponse['estado'], string> = { APLICADA: 'Aplicada' };

export const MENSAJES_ERROR_CONTRATO: Record<string, string> = {
  DATOS_INVALIDOS:
    'Verifica los datos: el monto debe ser un entero entre $1.000 y $5.000.000, y la descripción debe tener máximo 40 caracteres válidos.',
  ACCESO_DENEGADO:
    'No tienes permiso para consultar o transferir con una de las cuentas indicadas.',
  IDEMPOTENCIA_CONFLICTO:
    'Esta clave de idempotencia ya se usó con datos distintos. Inicia una nueva transferencia.',
  MISMA_CUENTA:
    'La cuenta de origen y la cuenta de destino deben ser diferentes.',
  CUENTA_NO_HABILITADA:
    'La cuenta de origen está bloqueada y no permite realizar transferencias.',
  SALDO_INSUFICIENTE:
    'El saldo disponible de la cuenta de origen no cubre el monto solicitado.',
  TOPE_DIARIO_EXCEDIDO:
    'El monto supera el tope diario disponible para la fecha contable.'
};
