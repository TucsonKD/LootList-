import {
  Component, ElementRef, OnDestroy, OnInit, afterNextRender, computed, inject, input, output, signal, viewChild,
} from '@angular/core';
import {
  AbstractControl, FormControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators,
} from '@angular/forms';
import { API_URL } from '../../core/api-config';
import { urlFoto } from '../../core/foto';
import { REDUCIR_IMAGEN } from '../../core/imagen';
import { ETIQUETAS_URGENCIA, Producto, ProductoGuardado, URGENCIAS, Urgencia } from '../../core/models';
import { normalizarUrl } from '../../core/url';

const noVacio: ValidatorFn = (c: AbstractControl): ValidationErrors | null =>
  String(c.value ?? '').trim() ? null : { required: true };

const hasta2Decimales: ValidatorFn = (c: AbstractControl): ValidationErrors | null =>
  c.value === null || c.value === '' || /^\d+(\.\d{1,2})?$/.test(String(c.value)) ? null : { decimales: true };

const linkSinEspacios: ValidatorFn = (c: AbstractControl): ValidationErrors | null =>
  /\s/.test(String(c.value ?? '').trim()) ? { url: true } : null;

/**
 * Formulario de alta/edición en un <dialog> nativo: el navegador ya resuelve el foco, la tecla Esc
 * y el fondo bloqueado. No modifica el producto recibido: emite uno nuevo al guardar.
 */
@Component({
  selector: 'app-producto-form',
  imports: [ReactiveFormsModule],
  templateUrl: './producto-form.html',
  styleUrl: './producto-form.css',
})
export class ProductoForm implements OnInit, OnDestroy {
  private fb = inject(NonNullableFormBuilder);
  private base = inject(API_URL);
  private reducirImagen = inject(REDUCIR_IMAGEN);
  private dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');

  readonly producto = input.required<Producto>();
  readonly guardando = input(false);
  readonly guardar = output<ProductoGuardado>();
  readonly cancelar = output<void>();

  protected readonly urgencias = URGENCIAS;
  protected readonly etiquetas = ETIQUETAS_URGENCIA;
  protected readonly errorFoto = signal('');

  // Foto: puede haber una ya guardada (fotoClave), un archivo nuevo recién elegido, o la orden de quitarla.
  private readonly fotoNueva = signal<File | null>(null);
  private readonly urlNueva = signal<string | null>(null);
  private readonly quitarActual = signal(false);

  /** Lo que se muestra como vista previa: el archivo nuevo, o la foto guardada si no se la quitó. */
  protected readonly previa = computed(() => {
    const nueva = this.urlNueva();
    if (nueva) return nueva;
    const clave = this.producto().fotoClave;
    return clave && !this.quitarActual() ? urlFoto(this.base, clave) : null;
  });

  protected readonly form = this.fb.group({
    nombre: ['', [noVacio, Validators.maxLength(120)]],
    precioEstimado: [0, [Validators.required, Validators.min(0), hasta2Decimales]],
    urgencia: ['VERDE' as Urgencia],
    descripcion: ['', Validators.maxLength(2000)],
    links: this.fb.array<FormControl<string>>([]),
  });

  constructor() {
    afterNextRender(() => this.dialogo().nativeElement.showModal());
  }

  ngOnInit() {
    const p = this.producto();
    this.form.patchValue({
      nombre: p.nombre,
      precioEstimado: p.precioEstimado,
      urgencia: p.urgencia,
      descripcion: p.descripcion,
    });
    (p.links.length ? p.links : ['']).forEach((l) => this.agregarLink(l));
  }

  protected get links() {
    return this.form.controls.links;
  }

  protected agregarLink(valor = '') {
    this.links.push(this.fb.control(valor, [Validators.maxLength(1000), linkSinEspacios]));
  }

  protected quitarLink(i: number) {
    if (this.links.length === 1) {
      this.links.at(0).reset(''); // siempre queda un campo: se vacía en vez de destruirlo y recrearlo
      return;
    }
    this.links.removeAt(i);
  }

  ngOnDestroy() {
    this.liberarVistaPrevia();
  }

  protected async elegirFoto(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = ''; // permite volver a elegir el mismo archivo
    if (!archivo) return;
    if (!archivo.type.startsWith('image/')) {
      this.errorFoto.set('El archivo tiene que ser una imagen.');
      return;
    }
    try {
      const reducida = await this.reducirImagen(archivo);
      this.liberarVistaPrevia();
      this.fotoNueva.set(reducida);
      this.urlNueva.set(URL.createObjectURL(reducida));
      this.errorFoto.set('');
    } catch {
      this.errorFoto.set('No se pudo leer la imagen.');
    }
  }

  /** Deja el producto sin foto: descarta el archivo nuevo y, si había una guardada, pide quitarla. */
  protected quitarFoto() {
    this.liberarVistaPrevia();
    this.fotoNueva.set(null);
    this.quitarActual.set(this.producto().fotoClave !== null);
  }

  private liberarVistaPrevia() {
    const url = this.urlNueva();
    if (url) URL.revokeObjectURL(url);
    this.urlNueva.set(null);
  }

  /** Esc: se cancela por nuestro flujo (el padre destruye el componente) en vez del cierre nativo. */
  protected alCancelarNativo(ev: Event) {
    ev.preventDefault();
    this.cancelar.emit();
  }

  /** Un clic sobre el fondo oscuro (el propio <dialog>, que no tiene padding) cancela. */
  protected alHacerClic(ev: MouseEvent) {
    if (ev.target === this.dialogo().nativeElement) this.cancelar.emit();
  }

  protected enviar() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const foto = this.fotoNueva();
    this.guardar.emit({
      id: this.producto().id,
      foto,
      datos: {
        nombre: v.nombre.trim(),
        precioEstimado: Number(v.precioEstimado),
        descripcion: v.descripcion.trim(),
        urgencia: v.urgencia,
        links: v.links.map((l) => l.trim()).filter(Boolean).map(normalizarUrl),
        quitarFoto: foto === null && this.quitarActual(),
      },
    });
  }
}
