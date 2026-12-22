import { Component, inject, output } from '@angular/core';
import { AuthService } from '../../core/auth.service';
import { ModoService } from '../../core/modo.service';
import { ThemeService } from '../../core/theme.service';
import { CarpetasStore } from './carpetas.store';

@Component({
  selector: 'app-barra',
  templateUrl: './barra.html',
  styleUrl: './barra.css',
})
export class Barra {
  protected readonly tema = inject(ThemeService);
  protected readonly auth = inject(AuthService);
  protected readonly modo = inject(ModoService);
  protected readonly carpetas = inject(CarpetasStore);

  readonly menu = output<void>();
  readonly agregar = output<void>();
}
