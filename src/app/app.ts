import { Component } from '@angular/core';
import { TransferenciasPageComponent } from './features/transferencias/transferencias-page.component';

@Component({
  selector: 'app-root',
  imports: [TransferenciasPageComponent],
  template: '<app-transferencias-page />'
})
export class App {}
