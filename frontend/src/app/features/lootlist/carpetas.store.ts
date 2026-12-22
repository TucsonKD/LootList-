import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ErrorService } from '../../core/error.service';
import { Carpeta } from '../../core/models';

/** Estado de las carpetas del usuario y de cuál está abierta. Se provee en la página, no en root. */
@Injectable()
export class CarpetasStore {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private errores = inject(ErrorService);

  readonly carpetas = signal<Carpeta[]>([]);
  readonly carpetaId = signal<number | null>(null);
  readonly actual = computed(() => this.carpetas().find((c) => c.id === this.carpetaId()) ?? null);

  /** La última carpeta abierta se recuerda por usuario. */
  private get claveGuardada() {
    return `carpetaId:${this.auth.usuario() ?? 'local'}`;
  }

  async cargar() {
    try {
      const cs = await firstValueFrom(this.api.carpetas());
      this.carpetas.set(cs);
      const guardada = Number(localStorage.getItem(this.claveGuardada));
      this.seleccionar(cs.find((c) => c.id === guardada)?.id ?? cs[0]?.id ?? null);
    } catch (e) {
      this.errores.mostrar(e);
    }
  }

  /** Actualiza totales e items (se llama después de tocar productos). */
  async refrescar() {
    try {
      this.carpetas.set(await firstValueFrom(this.api.carpetas()));
    } catch (e) {
      this.errores.mostrar(e);
    }
  }

  seleccionar(id: number | null) {
    this.carpetaId.set(id);
    if (id !== null) localStorage.setItem(this.claveGuardada, String(id));
  }

  async crear(nombre: string, color: string): Promise<boolean> {
    try {
      const nueva = await firstValueFrom(this.api.crearCarpeta({ nombre, color }));
      this.carpetas.update((cs) => [...cs, nueva]);
      this.seleccionar(nueva.id);
      this.errores.limpiar();
      return true;
    } catch (e) {
      this.errores.mostrar(e);
      return false;
    }
  }

  async borrar(carpeta: Carpeta): Promise<boolean> {
    try {
      await firstValueFrom(this.api.borrarCarpeta(carpeta.id));
      const restantes = this.carpetas().filter((c) => c.id !== carpeta.id);
      this.carpetas.set(restantes);
      if (this.carpetaId() === carpeta.id) this.seleccionar(restantes[0]?.id ?? null);
      this.errores.limpiar();
      return true;
    } catch (e) {
      this.errores.mostrar(e);
      return false;
    }
  }
}
