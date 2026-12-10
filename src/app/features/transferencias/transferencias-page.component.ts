import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  signal
} from '@angular/core';
import { CurrencyPipe, DOCUMENT, DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { filter, finalize, fromEvent, timer } from 'rxjs';
import {
  ApiErrorResponse,
  Cuenta,
  ETIQUETA_ESTADO_CUENTA,
  ETIQUETA_ESTADO_TRANSFERENCIA,
  ETIQUETA_TIPO_CUENTA,
  MENSAJES_ERROR_CONTRATO,
  TransferenciaResponse
} from '../../core/models/transferencia.models';
import { RELOJ } from '../../core/tiempo/reloj';
import { msHastaProximoCorte } from '../../core/tiempo/corte-contable';
import { TransferenciasService } from './services/transferencias.service';
import {
  cuentasOrigenDestinoDistintasValidator,
  descripcionReglasValidator,
  montoEnteroRangoValidator
} from './validators/transferencia.validators';
import { interpretarMontoEscrito, recortarComoServidor } from './validators/transferencia.reglas';

type CampoFormulario = 'cuentaOrigenId' | 'cuentaDestinoId' | 'monto' | 'descripcion';

/** Antigüedad a partir de la cual, al volver a la pestaña, se recargan saldos y topes. */
export const ANTIGUEDAD_MAXIMA_CUENTAS_MS = 60_000;

export const MENSAJE_ERROR_CARGA = 'No fue posible cargar tus cuentas.';
export const MENSAJE_RESULTADO_INCIERTO =
  'No pudimos confirmar si la transferencia se aplicó. Revisa el saldo de tus cuentas: ' +
  'si vuelves a intentarlo sin cambiar los datos, no se aplicará dos veces.';
export const MENSAJE_ERROR_GENERICO =
  'No fue posible procesar la transferencia. Revisa los datos e inténtalo de nuevo.';

const MENSAJES_CAMPO: Record<CampoFormulario, Record<string, string>> = {
  cuentaOrigenId: { required: 'Selecciona la cuenta de origen.' },
  cuentaDestinoId: { required: 'Selecciona la cuenta de destino.' },
  monto: {
    required: 'El monto es obligatorio.',
    noEntero: 'El monto debe ser un número entero.',
    rangoMonto: 'El monto debe estar entre $1.000 y $5.000.000.'
  },
  descripcion: {
    descripcionVacia: 'La descripción es obligatoria.',
    longitudExcedida: 'La descripción no puede superar 40 caracteres.',
    caracteresNoPermitidos: 'Solo se permiten letras, números, espacios y los caracteres . , -'
  }
};
const MENSAJE_MISMA_CUENTA = 'La cuenta origen y la cuenta destino deben ser diferentes.';

@Component({
  selector: 'app-transferencias-page',
  imports: [ReactiveFormsModule, CurrencyPipe, DatePipe],
  templateUrl: './transferencias-page.component.html',
  styleUrl: './transferencias-page.component.scss'
})
export class TransferenciasPageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly transferenciasService = inject(TransferenciasService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly document = inject(DOCUMENT);
  private readonly ahora = inject(RELOJ);

  readonly cuentas = signal<Cuenta[]>([]);
  readonly cargandoCuentas = signal<boolean>(false);
  readonly enviandoTransferencia = signal<boolean>(false);
  readonly errorCarga = signal<string | null>(null);
  readonly errorTransferencia = signal<string | null>(null);
  readonly comprobante = signal<TransferenciaResponse | null>(null);


  /** Una clave por intención: se conserva en los reintentos y cambia cuando cambian los datos. */
  private idempotencyKeyActual = this.generarIdempotencyKey();
  private ultimaCargaMs = 0;

  readonly formulario = this.fb.group(
    {
      cuentaOrigenId: ['', [Validators.required]],
      cuentaDestinoId: ['', [Validators.required]],
      monto: ['', [montoEnteroRangoValidator()]],
      descripcion: ['', [descripcionReglasValidator()]]
    },
    { validators: [cuentasOrigenDestinoDistintasValidator()] }
  );

  readonly etiquetaTipo = ETIQUETA_TIPO_CUENTA;
  readonly etiquetaEstado = ETIQUETA_ESTADO_CUENTA;
  readonly etiquetaEstadoTransferencia = ETIQUETA_ESTADO_TRANSFERENCIA;

  private readonly origenSeleccionado = toSignal(this.formulario.controls.cuentaOrigenId.valueChanges, {
    initialValue: ''
  });

  readonly cuentasOrigen = computed(() => this.cuentas().filter((cuenta) => cuenta.estado === 'ACTIVA'));
  /** El destino no ofrece la cuenta ya elegida como origen (la regla MISMA_CUENTA se mantiene como respaldo). */
  readonly cuentasDestino = computed(() => this.cuentas().filter((cuenta) => cuenta.id !== this.origenSeleccionado()));
  /** Todas las cuentas de una respuesta comparten la fecha contable vigente del servidor. */
  readonly fechaContableVigente = computed(() => this.cuentas()[0]?.fechaContable ?? null);

  ngOnInit(): void {
    this.cargarCuentas();

    this.formulario.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.errorTransferencia.set(null);
      this.idempotencyKeyActual = this.generarIdempotencyKey();
    });

    // Pantalla abierta mucho tiempo: al volver a la pestaña, saldos y topes pueden haber cambiado.
    fromEvent(this.document, 'visibilitychange')
      .pipe(
        filter(() => this.document.visibilityState === 'visible'),
        filter(() => this.ahora() - this.ultimaCargaMs >= ANTIGUEDAD_MAXIMA_CUENTAS_MS),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => this.cargarCuentas());

    this.programarRefrescoEnCorteContable();
  }

  cargarCuentas(): void {
    this.cargandoCuentas.set(true);
    this.errorCarga.set(null);

    this.transferenciasService
      .obtenerCuentas()
      .pipe(finalize(() => this.cargandoCuentas.set(false)))
      .subscribe({
        next: (lista) => {
          this.cuentas.set(lista ?? []);
          this.ultimaCargaMs = this.ahora();
        },
        error: () => this.errorCarga.set(MENSAJE_ERROR_CARGA)
      });
  }

  enviarTransferencia(): void {
    if (this.enviandoTransferencia()) {
      return;
    }
    this.errorTransferencia.set(null);
    this.comprobante.set(null);

    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      this.enfocarDespuesDeRenderizar('[aria-invalid="true"]');
      return;
    }

    const valor = this.formulario.getRawValue();
    this.enviandoTransferencia.set(true);

    this.transferenciasService
      .crearTransferencia(
        {
          cuentaOrigenId: valor.cuentaOrigenId ?? '',
          cuentaDestinoId: valor.cuentaDestinoId ?? '',
          monto: interpretarMontoEscrito(valor.monto ?? ''),
          descripcion: recortarComoServidor(valor.descripcion ?? '')
        },
        this.idempotencyKeyActual
      )
      .pipe(finalize(() => this.enviandoTransferencia.set(false)))
      .subscribe({
        next: (respuesta) => {
          this.formulario.reset({ cuentaOrigenId: '', cuentaDestinoId: '', monto: '', descripcion: '' });
          this.idempotencyKeyActual = this.generarIdempotencyKey();
          this.comprobante.set(respuesta);
          this.cargarCuentas();
          this.enfocarDespuesDeRenderizar('#titulo-comprobante');
        },
        error: (err: HttpErrorResponse) => {
          const incierto = this.resultadoIncierto(err);
          this.errorTransferencia.set(this.mensajeErrorTransferencia(err, incierto));
          if (incierto) {
            // Puede haberse aplicado: mostrar los saldos reales para que la persona decida.
            this.cargarCuentas();
          }
        }
      });
  }

  /** Mensaje de error visible de un campo, o `null` si no hay que mostrar ninguno todavía. */
  mensajeError(campo: CampoFormulario): string | null {
    const control = this.formulario.controls[campo];
    if (!control.touched) {
      return null;
    }
    const claveError = Object.keys(control.errors ?? {})[0];
    if (claveError) {
      return MENSAJES_CAMPO[campo][claveError] ?? null;
    }
    if (campo === 'cuentaDestinoId' && this.formulario.hasError('mismaCuenta')) {
      return MENSAJE_MISMA_CUENTA;
    }
    return null;
  }

  /** Ids para `aria-describedby`: ayuda permanente (si existe) más el error visible del campo. */
  descritoPor(campo: CampoFormulario, ayudaId?: string): string | null {
    const ids = [ayudaId, this.mensajeError(campo) ? `error-${campo}` : undefined].filter(Boolean);
    return ids.length > 0 ? ids.join(' ') : null;
  }

  private resultadoIncierto(err: HttpErrorResponse): boolean {
    return err.status === 0 || err.status >= 500;
  }

  private mensajeErrorTransferencia(err: HttpErrorResponse, incierto: boolean): string {
    const cuerpo = err.error as Partial<ApiErrorResponse> | null;
    const codigo = cuerpo && typeof cuerpo === 'object' ? cuerpo.codigo : undefined;
    if (codigo && MENSAJES_ERROR_CONTRATO[codigo]) {
      return MENSAJES_ERROR_CONTRATO[codigo];
    }
    return incierto ? MENSAJE_RESULTADO_INCIERTO : MENSAJE_ERROR_GENERICO;
  }

  /** A las 20:00 de Colombia cambia la fecha contable: se recargan saldos y topes, y se programa el siguiente. */
  private programarRefrescoEnCorteContable(): void {
    timer(msHastaProximoCorte(this.ahora()))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.cargarCuentas();
        this.programarRefrescoEnCorteContable();
      });
  }

  private enfocarDespuesDeRenderizar(selector: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector
    });
  }

  private generarIdempotencyKey(): string {
    return crypto.randomUUID();
  }
}
