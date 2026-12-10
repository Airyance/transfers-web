import { Service, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Cuenta, TransferenciaRequest, TransferenciaResponse } from '../../../core/models/transferencia.models';
import { CLIENTE_AUTENTICADO } from '../../../core/sesion/cliente-autenticado';

/** Acceso HTTP al contrato 4.2. Sin reintentos automáticos: el reintento lo decide la persona (ver incidente v1). */
@Service()
export class TransferenciasService {
  private readonly http = inject(HttpClient);
  private readonly clienteId = inject(CLIENTE_AUTENTICADO);
  private readonly apiBase = '/api/v1';

  obtenerCuentas(): Observable<Cuenta[]> {
    return this.http.get<Cuenta[]>(`${this.apiBase}/clientes/${encodeURIComponent(this.clienteId)}/cuentas`);
  }

  crearTransferencia(solicitud: TransferenciaRequest, idempotencyKey: string): Observable<TransferenciaResponse> {
    return this.http.post<TransferenciaResponse>(`${this.apiBase}/transferencias`, solicitud, {
      headers: new HttpHeaders({ 'Idempotency-Key': idempotencyKey })
    });
  }
}
