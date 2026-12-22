import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { ErrorService } from '../../core/error.service';

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule],
  templateUrl: './login-page.html',
  styleUrl: './login-page.css',
})
export class LoginPage {
  private fb = inject(NonNullableFormBuilder);
  private auth = inject(AuthService);
  private errores = inject(ErrorService);
  private router = inject(Router);

  protected readonly aviso = this.auth.aviso;
  protected readonly modo = signal<'login' | 'registro'>('login');
  protected readonly error = signal('');
  protected readonly cargando = signal(false);

  protected readonly form = this.fb.group({
    username: ['', [Validators.required, Validators.maxLength(30)]],
    password: ['', [Validators.required, Validators.maxLength(72)]],
  });

  protected cambiarModo() {
    const modo = this.modo() === 'login' ? 'registro' : 'login';
    this.modo.set(modo);
    this.error.set('');

    const { username, password } = this.form.controls;
    if (modo === 'registro') {
      username.setValidators([
        Validators.required, Validators.minLength(3), Validators.maxLength(30),
        Validators.pattern(/^[a-zA-Z0-9_.-]+$/),
      ]);
      password.setValidators([Validators.required, Validators.minLength(6), Validators.maxLength(72)]);
    } else {
      username.setValidators([Validators.required, Validators.maxLength(30)]);
      password.setValidators([Validators.required, Validators.maxLength(72)]);
    }
    username.updateValueAndValidity();
    password.updateValueAndValidity();
  }

  protected async enviar() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { username, password } = this.form.getRawValue();
    const usuario = username.trim();
    this.cargando.set(true);
    this.error.set('');
    try {
      await firstValueFrom(
        this.modo() === 'login' ? this.auth.login(usuario, password) : this.auth.registrar(usuario, password),
      );
      await this.router.navigateByUrl('/');
    } catch (e) {
      this.error.set(this.errores.texto(e));
    } finally {
      this.cargando.set(false);
    }
  }
}
