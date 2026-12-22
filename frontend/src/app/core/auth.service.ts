import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { API_URL } from './api-config';
import { AuthResponse } from './models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private base = `${inject(API_URL)}/auth`;

  readonly token = signal<string | null>(this.leerToken());
  readonly usuario = signal<string | null>(localStorage.getItem('usuario'));
  /** Aviso para mostrar en el login (ej.: "tu sesión venció"). */
  readonly aviso = signal('');

  /** Usado por los guards: además de tener token, verifica que no haya vencido. */
  estaAutenticado(): boolean {
    const t = this.token();
    if (!t) return false;
    if (this.vencido(t)) {
      this.limpiar();
      return false;
    }
    return true;
  }

  login(username: string, password: string) {
    return this.http
      .post<AuthResponse>(`${this.base}/login`, { username, password })
      .pipe(tap((r) => this.guardar(r)));
  }

  registrar(username: string, password: string) {
    return this.http
      .post<AuthResponse>(`${this.base}/registro`, { username, password })
      .pipe(tap((r) => this.guardar(r)));
  }

  logout(aviso = '') {
    this.limpiar();
    this.aviso.set(aviso);
    void this.router.navigateByUrl('/login');
  }

  private guardar(r: AuthResponse) {
    localStorage.setItem('token', r.token);
    localStorage.setItem('usuario', r.username);
    this.token.set(r.token);
    this.usuario.set(r.username);
    this.aviso.set('');
  }

  private limpiar() {
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    this.token.set(null);
    this.usuario.set(null);
  }

  private leerToken(): string | null {
    const t = localStorage.getItem('token');
    return t && !this.vencido(t) ? t : null;
  }

  /** Lee el "exp" del JWT (sin verificar la firma: eso lo hace el servidor). */
  private vencido(token: string): boolean {
    try {
      const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const { exp } = JSON.parse(atob(payload)) as { exp?: number };
      return !exp || exp * 1000 <= Date.now();
    } catch {
      return true;
    }
  }
}
