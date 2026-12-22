import { CurrencyPipe } from '@angular/common';
import { Component, inject, input, output } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { textoSobre } from '../../core/color';
import { ErrorService } from '../../core/error.service';
import { Carpeta } from '../../core/models';
import { CarpetasStore } from './carpetas.store';

@Component({
  selector: 'app-carpetas-panel',
  imports: [CurrencyPipe, ReactiveFormsModule],
  templateUrl: './carpetas-panel.html',
  styleUrl: './carpetas-panel.css',
})
export class CarpetasPanel {
  private fb = inject(NonNullableFormBuilder);
  protected readonly store = inject(CarpetasStore);
  protected readonly errores = inject(ErrorService);

  readonly abierto = input(false);
  readonly cerrar = output<void>();

  protected readonly textoSobre = textoSobre;
  protected readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(60)]],
    color: ['#7dd3fc'],
  });

  protected abrir(id: number) {
    this.store.seleccionar(id);
    this.cerrar.emit();
  }

  protected async borrar(carpeta: Carpeta) {
    if (confirm(`¿Borrar la carpeta "${carpeta.nombre}" y sus ${carpeta.items} items?`)) {
      await this.store.borrar(carpeta);
    }
  }

  protected async crear() {
    const { nombre, color } = this.form.getRawValue();
    if (!nombre.trim()) return;
    if (await this.store.crear(nombre.trim(), color)) this.form.controls.nombre.reset('');
  }
}
