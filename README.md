# Transferir entre mis cuentas — cliente web (Banco Cordillera)

Pantalla Angular 22 (componentes standalone, formularios reactivos, signals, TypeScript `strict` y `strictTemplates`) que consume el microservicio de transferencias:
- `GET /api/v1/clientes/{clienteId}/cuentas`
- `POST /api/v1/transferencias`

## Requisitos
- Node.js `^22.22.3`, `^24.15.0` o `>=26` (lo que exige Angular 22) y npm 11.
- El microservicio corriendo en `http://localhost:8080`. Desde la carpeta del servidor: `./gradlew :infrastructure:bootRun`.

## Instalar y ejecutar

```bash
npm ci
npm start
```

Abre `http://localhost:4200`.
- `proxy.conf.json` redirige `/api` a `http://localhost:8080`, así que no hace falta CORS.
- El interceptor `auth-header.interceptor.ts` simula la pasarela agregando `X-Cliente-Id: CLI-0007`, como pide el enunciado.

## Probar (un solo comando)

```bash
npm run test:ci
```

| Archivo | Qué verifica |
|---|---|
| `validators/transferencia.reglas.spec.ts` | Reglas del formulario con **los mismos casos que `TransferenciaRequestTest` del servidor**: monto entero de 1.000 a 5.000.000; descripción de 1 a 40 caracteres (letras Unicode, números, espacio y `. , -`), medida después de recortar como `String.trim()` de Java |
| `transferencias-page.component.spec.ts` | Pruebas de componente **con interacción del usuario** (seleccionar, escribir, hacer clic): estados de carga, vacío y error; lista de cuentas con montos en pesos y fecha contable correcta en cualquier zona horaria; accesibilidad (`aria-invalid`, `aria-describedby`, foco al primer error y al comprobante); monto escrito con separador de miles; refresco al volver a la pestaña; mensajes de resultado incierto (sin red o 5xx); validaciones; comprobante; un mensaje por cada código de error del contrato; envío doble bloqueado; reutilización de la `Idempotency-Key` al reintentar |
| `core/tiempo/corte-contable.spec.ts` | Cálculo del próximo corte de las 20:00 en Colombia, cuando la pantalla recarga saldos y topes |
| `transferencias-page.a11y.spec.ts` | **Revisión automática de accesibilidad con axe-core** (reglas WCAG 2.x A/AA) en cada estado de la pantalla, más un control negativo que demuestra que la revisión sí detecta fallas |
| `paleta-contraste.spec.ts` | Contraste de cada par texto/fondo y de bordes y foco (WCAG 1.4.3 y 1.4.11). Existe porque jsdom no dibuja y axe no puede medir contraste ahí |

Modo interactivo durante el desarrollo: `npm test`.

## Compilar

```bash
npm run build
```

El resultado queda en `dist/transfers-web`.

## Estructura

```text
src/app/
├── core/
│   ├── interceptors/auth-header.interceptor.ts   # simula la pasarela (X-Cliente-Id solo hacia /api/)
│   ├── models/transferencia.models.ts            # tipos del contrato, etiquetas y mensajes por código de error
│   ├── sesion/cliente-autenticado.ts             # cliente simulado CLI-0007 (único lugar)
│   └── tiempo/                                   # reloj inyectable y corte contable de las 20:00
└── features/transferencias/
    ├── services/transferencias.service.ts        # llamadas HTTP (Idempotency-Key en el POST)
    ├── validators/transferencia.reglas.ts        # reglas puras, espejo del servidor
    ├── validators/transferencia.validators.ts    # adaptadores a formularios reactivos
    ├── testing/pagina-transferencias.ts          # datos y Page Object de las pruebas
    └── transferencias-page.component.*           # pantalla
```
