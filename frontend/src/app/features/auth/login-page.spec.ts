import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { API, Vacio, botonCon, crearJwt, enUnaHora, enviarForm, escribir, q, texto, vaciar } from '../../testing/helpers';
import { LoginPage } from './login-page';

describe('LoginPage', () => {
  let http: HttpTestingController;
  let router: Router;

  const USUARIO = 'input[formControlName="username"]';
  const CLAVE = 'input[formControlName="password"]';

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        provideRouter([{ path: 'login', component: LoginPage }, { path: '', component: Vacio }]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    await router.navigateByUrl('/login');
  });
  afterEach(() => http.verify());

  function crear(): ComponentFixture<LoginPage> {
    const f = TestBed.createComponent(LoginPage);
    f.detectChanges();
    return f;
  }

  async function terminar(f: ComponentFixture<LoginPage>) {
    await vaciar();
    f.detectChanges();
  }

  function pasarARegistro(f: ComponentFixture<LoginPage>) {
    botonCon(f, 'Registrate').click();
    f.detectChanges();
  }

  describe('iniciar sesión', () => {
    it('arranca en modo login', () => {
      const f = crear();
      expect(texto(f)).toContain('Entrá para ver tus listas de compras.');
      expect(botonCon(f, 'Entrar')).toBeDefined();
    });

    it('con el formulario vacío no envía nada y marca los campos', () => {
      const f = crear();

      enviarForm(f);

      expect(texto(f)).toContain('Ingresá tu usuario.');
      expect(texto(f)).toContain('Ingresá tu contraseña.');
    });

    it('con datos válidos hace login, guarda la sesión y entra a la app', async () => {
      const f = crear();

      escribir(f, USUARIO, '  fede  ');
      escribir(f, CLAVE, 'secreto123');
      enviarForm(f);
      const req = http.expectOne({ method: 'POST', url: `${API}/auth/login` });
      expect(req.request.body).toEqual({ username: 'fede', password: 'secreto123' });
      req.flush({ token: crearJwt(enUnaHora()), username: 'fede' });
      await terminar(f);

      expect(TestBed.inject(AuthService).usuario()).toBe('fede');
      expect(router.url).toBe('/');
    });

    it('mientras espera la respuesta el botón queda deshabilitado', () => {
      const f = crear();

      escribir(f, USUARIO, 'fede');
      escribir(f, CLAVE, 'secreto123');
      enviarForm(f);

      expect(botonCon(f, 'Entrar').disabled).toBe(true);
      http.expectOne(`${API}/auth/login`).flush({}, { status: 500, statusText: 'Server Error' });
    });

    it('con clave incorrecta muestra el mensaje del backend y no entra', async () => {
      const f = crear();

      escribir(f, USUARIO, 'fede');
      escribir(f, CLAVE, 'mala');
      enviarForm(f);
      http.expectOne(`${API}/auth/login`)
        .flush({ mensaje: 'Usuario o contraseña incorrectos' }, { status: 401, statusText: 'Unauthorized' });
      await terminar(f);

      expect(q(f, '.error-api').textContent).toContain('Usuario o contraseña incorrectos');
      expect(router.url).toBe('/login');
      expect(TestBed.inject(AuthService).token()).toBeNull();
      expect(botonCon(f, 'Entrar').disabled).toBe(false); // puede reintentar
    });

    it('si el servidor no responde explica que es un problema de conexión', async () => {
      const f = crear();

      escribir(f, USUARIO, 'fede');
      escribir(f, CLAVE, 'secreto123');
      enviarForm(f);
      http.expectOne(`${API}/auth/login`).error(new ProgressEvent('error'));
      await terminar(f);

      expect(q(f, '.error-api').textContent).toContain('No se pudo conectar con el servidor');
    });

    it('muestra el aviso de sesión vencida', () => {
      TestBed.inject(AuthService).aviso.set('Tu sesión venció. Ingresá de nuevo.');
      const f = crear();
      expect(q(f, '.aviso').textContent).toContain('Tu sesión venció');
    });
  });

  describe('registrarse', () => {
    it('cambia a modo registro y se puede volver', () => {
      const f = crear();

      pasarARegistro(f);
      expect(texto(f)).toContain('Creá tu cuenta');
      expect(botonCon(f, 'Crear cuenta')).toBeDefined();

      botonCon(f, 'Ya tengo cuenta').click();
      f.detectChanges();
      expect(texto(f)).toContain('Entrá para ver tus listas');
    });

    it('con usuario y clave válidos se registra y entra', async () => {
      const f = crear();
      pasarARegistro(f);

      escribir(f, USUARIO, 'nuevo_user');
      escribir(f, CLAVE, 'secreto123');
      enviarForm(f);
      const req = http.expectOne({ method: 'POST', url: `${API}/auth/registro` });
      expect(req.request.body).toEqual({ username: 'nuevo_user', password: 'secreto123' });
      req.flush({ token: crearJwt(enUnaHora(), 'nuevo_user'), username: 'nuevo_user' });
      await terminar(f);

      expect(router.url).toBe('/');
      expect(TestBed.inject(AuthService).usuario()).toBe('nuevo_user');
    });

    it('rechaza un usuario demasiado corto y una clave de menos de 6 caracteres', () => {
      const f = crear();
      pasarARegistro(f);

      escribir(f, USUARIO, 'ab');
      escribir(f, CLAVE, '123');
      enviarForm(f);

      expect(texto(f)).toContain('Mínimo 3 caracteres.');
      expect(texto(f)).toContain('Mínimo 6 caracteres.');
    });

    it('rechaza un usuario con caracteres no permitidos', () => {
      const f = crear();
      pasarARegistro(f);

      escribir(f, USUARIO, 'fede sola!');
      escribir(f, CLAVE, 'secreto123');
      enviarForm(f);

      expect(texto(f)).toContain('Solo letras, números, punto, guion y guion bajo.');
    });

    it('si el usuario ya existe muestra el mensaje del backend', async () => {
      const f = crear();
      pasarARegistro(f);

      escribir(f, USUARIO, 'fede');
      escribir(f, CLAVE, 'secreto123');
      enviarForm(f);
      http.expectOne(`${API}/auth/registro`)
        .flush({ mensaje: 'Ese usuario ya existe' }, { status: 409, statusText: 'Conflict' });
      await terminar(f);

      expect(q(f, '.error-api').textContent).toContain('Ese usuario ya existe');
    });

    it('al volver a login ya no exige las reglas del registro', async () => {
      const f = crear();
      pasarARegistro(f);
      botonCon(f, 'Ya tengo cuenta').click();
      f.detectChanges();

      escribir(f, USUARIO, 'ab'); // corto: válido para entrar a una cuenta existente
      escribir(f, CLAVE, '123');
      enviarForm(f);

      http.expectOne({ method: 'POST', url: `${API}/auth/login` })
        .flush({ mensaje: 'Usuario o contraseña incorrectos' }, { status: 401, statusText: 'Unauthorized' });
      await terminar(f);
    });
  });
});
