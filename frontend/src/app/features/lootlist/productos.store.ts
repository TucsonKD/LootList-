import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { coincide } from '../../core/busqueda';
import { ErrorService } from '../../core/error.service';
import { Producto, ProductoGuardado, Urgencia } from '../../core/models';
import { CarpetasStore } from './carpetas.store';

/**
 * Productos de la carpeta abierta: se recargan solos cada vez que cambia la carpeta seleccionada.
 * También concentra la búsqueda y el filtro por urgencia, que se aplican sobre la lista ya cargada.
 */
@Injectable()
export class ProductosStore {
  private api = inject(ApiService);
  private errores = inject(ErrorService);
  private carpetas = inject(CarpetasStore);

  readonly productos = signal<Producto[]>([]);
  readonly cargando = signal(false);

  // ---- Búsqueda y filtro ----
  readonly busqueda = signal('');
  /** Urgencias elegidas (se pueden combinar). Ninguna elegida = se muestran todas. */
  readonly urgenciasElegidas = signal<readonly Urgencia[]>([]);

  /** Productos que cumplen la búsqueda de texto (sin considerar el filtro de urgencia). */
  private readonly porTexto = computed(() => {
    const consulta = this.busqueda();
    return this.productos().filter((p) => coincide(p, consulta));
  });

  /** Lo que se muestra: búsqueda de texto + filtro de urgencia. */
  readonly visibles = computed(() => {
    const elegidas = this.urgenciasElegidas();
    const lista = this.porTexto();
    return elegidas.length ? lista.filter((p) => elegidas.includes(p.urgencia)) : lista;
  });

  /** Cuántos productos hay de cada urgencia dentro de la búsqueda actual (para mostrarlo en los filtros). */
  readonly conteos = computed(() => {
    const cuenta: Record<Urgencia, number> = { VERDE: 0, AMARILLO: 0, ROJO: 0 };
    for (const p of this.porTexto()) cuenta[p.urgencia]++;
    return cuenta;
  });

  readonly hayFiltros = computed(() => this.busqueda().trim() !== '' || this.urgenciasElegidas().length > 0);

  /** Suma de los precios de lo que se está viendo. */
  readonly totalVisible = computed(
    () => Math.round(this.visibles().reduce((suma, p) => suma + (p.precioEstimado ?? 0), 0) * 100) / 100,
  );

  constructor() {
    effect(() => {
      const id = this.carpetas.carpetaId();
      untracked(() => {
        this.limpiarFiltros(); // los filtros de una carpeta no tienen por qué valer para otra
        void this.cargar(id);
      });
    });
  }

  alternarUrgencia(urgencia: Urgencia) {
    this.urgenciasElegidas.update((elegidas) =>
      elegidas.includes(urgencia) ? elegidas.filter((u) => u !== urgencia) : [...elegidas, urgencia],
    );
  }

  limpiarFiltros() {
    this.busqueda.set('');
    this.urgenciasElegidas.set([]);
  }

  async guardar({ id, datos, foto }: ProductoGuardado): Promise<boolean> {
    const carpetaId = this.carpetas.carpetaId();
    if (carpetaId === null) return false;
    try {
      await firstValueFrom(
        id !== undefined
          ? this.api.actualizarProducto(id, datos, foto)
          : this.api.crearProducto(carpetaId, datos, foto),
      );
      this.errores.limpiar();
      await Promise.all([this.cargar(carpetaId), this.carpetas.refrescar()]);
      return true;
    } catch (e) {
      this.errores.mostrar(e);
      return false;
    }
  }

  async eliminar(producto: Producto): Promise<boolean> {
    if (producto.id === undefined) return false;
    try {
      await firstValueFrom(this.api.borrarProducto(producto.id));
      this.errores.limpiar();
      await Promise.all([this.cargar(this.carpetas.carpetaId()), this.carpetas.refrescar()]);
      return true;
    } catch (e) {
      this.errores.mostrar(e);
      return false;
    }
  }

  private async cargar(carpetaId: number | null) {
    if (carpetaId === null) {
      this.productos.set([]);
      return;
    }
    this.cargando.set(true);
    try {
      const lista = await firstValueFrom(this.api.productos(carpetaId));
      // Si mientras tanto el usuario abrió otra carpeta, esta respuesta quedó vieja y se descarta.
      if (this.carpetas.carpetaId() === carpetaId) this.productos.set(lista);
    } catch (e) {
      this.errores.mostrar(e);
    } finally {
      if (this.carpetas.carpetaId() === carpetaId) this.cargando.set(false);
    }
  }
}
