import { CurrencyPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { ETIQUETAS_URGENCIA, URGENCIAS } from '../../core/models';
import { ProductosStore } from './productos.store';

/** Buscador de texto + filtro por urgencia. Trabaja sobre el estado que vive en ProductosStore. */
@Component({
  selector: 'app-filtros',
  imports: [CurrencyPipe],
  templateUrl: './filtros.html',
  styleUrl: './filtros.css',
})
export class Filtros {
  protected readonly store = inject(ProductosStore);
  protected readonly urgencias = URGENCIAS;
  protected readonly etiquetas = ETIQUETAS_URGENCIA;

  protected alEscribir(ev: Event) {
    this.store.busqueda.set((ev.target as HTMLInputElement).value);
  }
}
