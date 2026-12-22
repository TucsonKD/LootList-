import { Component, inject, signal } from '@angular/core';
import { ErrorService } from '../../core/error.service';
import { Producto, ProductoGuardado } from '../../core/models';
import { ThemeService } from '../../core/theme.service';
import { Barra } from './barra';
import { CarpetasPanel } from './carpetas-panel';
import { CarpetasStore } from './carpetas.store';
import { Filtros } from './filtros';
import { ProductoFila } from './producto-fila';
import { ProductoForm } from './producto-form';
import { ProductosStore } from './productos.store';

/** Pantalla principal: orquesta los componentes. Los stores viven solo mientras esta página existe. */
@Component({
  selector: 'app-lootlist-page',
  imports: [Barra, CarpetasPanel, Filtros, ProductoFila, ProductoForm],
  providers: [CarpetasStore, ProductosStore],
  templateUrl: './lootlist-page.html',
  styleUrl: './lootlist-page.css',
})
export class LootlistPage {
  protected readonly tema = inject(ThemeService);
  protected readonly carpetas = inject(CarpetasStore);
  protected readonly productos = inject(ProductosStore);
  protected readonly errores = inject(ErrorService);

  protected readonly menuAbierto = signal(false);
  protected readonly draft = signal<Producto | null>(null);
  protected readonly guardando = signal(false);

  constructor() {
    this.errores.limpiar();
    void this.carpetas.cargar();
  }

  protected nuevo() {
    this.draft.set({ nombre: '', precioEstimado: 0, fotoClave: null, descripcion: '', urgencia: 'VERDE', links: [] });
  }

  protected editar(producto: Producto) {
    this.draft.set(producto);
  }

  protected async guardar(entrada: ProductoGuardado) {
    this.guardando.set(true);
    const ok = await this.productos.guardar(entrada);
    this.guardando.set(false);
    if (ok) this.draft.set(null);
  }

  protected async eliminar(producto: Producto) {
    if (confirm(`¿Eliminar "${producto.nombre}"?`)) await this.productos.eliminar(producto);
  }
}
