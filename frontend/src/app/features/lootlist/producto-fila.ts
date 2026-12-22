import { CurrencyPipe } from '@angular/common';
import { Component, inject, input, output } from '@angular/core';
import { API_URL } from '../../core/api-config';
import { urlFoto } from '../../core/foto';
import { ETIQUETAS_URGENCIA, Producto } from '../../core/models';
import { hostDe } from '../../core/url';

/** Fila presentacional: muestra un producto y avisa (editar / eliminar) sin tocar ningún servicio. */
@Component({
  selector: 'app-producto-fila',
  imports: [CurrencyPipe],
  templateUrl: './producto-fila.html',
  styleUrl: './producto-fila.css',
})
export class ProductoFila {
  readonly producto = input.required<Producto>();
  readonly editar = output<Producto>();
  readonly eliminar = output<Producto>();

  private readonly base = inject(API_URL);

  protected readonly etiquetas = ETIQUETAS_URGENCIA;
  protected urlDe(clave: string) {
    return urlFoto(this.base, clave);
  }
  protected readonly hostDe = hostDe;
}
