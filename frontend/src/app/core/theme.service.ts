import { Injectable, effect, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly oscuro = signal(localStorage.getItem('tema') === 'oscuro');

  constructor() {
    effect(() => localStorage.setItem('tema', this.oscuro() ? 'oscuro' : 'claro'));
  }

  toggle() {
    this.oscuro.update((v) => !v);
  }
}
