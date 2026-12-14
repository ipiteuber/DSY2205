import { Component, OnInit, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ErrorCampo } from '../../components/error-campo/error-campo';
import { TemaCard } from '../../components/tema-card/tema-card';
import { Tema } from '../../models/tema.model';
import { ForoService } from '../../services/foro.service';
import { mensajeError } from '../../services/mensaje-error';
import { UsuarioService } from '../../services/usuario.service';
import { noSoloEspaciosValidator } from '../../validators/texto.validators';

// Busqueda de temas por texto en ms-foro, el filtro por categoria se aplica sobre los resultados
@Component({
  selector: 'app-buscar',
  imports: [ReactiveFormsModule, TemaCard, ErrorCampo],
  templateUrl: './buscar.html',
})
export class Buscar implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly usuarios = inject(UsuarioService);
  protected readonly foro = inject(ForoService);

  readonly q = input<string>();

  protected readonly encontrados = signal<Tema[]>([]);
  protected readonly terminoBuscado = signal<string | null>(null);
  protected readonly buscando = signal(false);
  protected readonly error = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    texto: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100), noSoloEspaciosValidator]],
    categoria: [''],
  });

  private readonly categoriaElegida = toSignal(this.form.controls.categoria.valueChanges, { initialValue: '' });

  readonly resultados = computed(() => {
    const categoria = this.categoriaElegida();
    return categoria ? this.encontrados().filter((t) => t.idCategoria === Number(categoria)) : this.encontrados();
  });

  constructor() {
    // Si llega ?q= desde el inicio se carga en el formulario y se busca altiro
    effect(() => {
      const q = this.q() ?? '';
      untracked(() => {
        this.form.controls.texto.setValue(q);
        if (q) this.buscar();
      });
    });
  }

  ngOnInit(): void {
    // Categorias para el filtro y usuarios para mostrar el autor de cada tarjeta
    forkJoin([this.foro.cargar(), this.usuarios.cargarUsuarios()]).subscribe({
      error: (error) => this.error.set(mensajeError(error)),
    });
  }

  buscar(): void {
    if (this.form.controls.texto.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const texto = this.form.controls.texto.value.trim();
    this.buscando.set(true);
    this.foro.buscarTemas(texto).subscribe({
      next: (temas) => {
        this.error.set(null);
        this.encontrados.set(temas);
        this.terminoBuscado.set(texto);
        this.buscando.set(false);
      },
      error: (error) => {
        this.error.set(mensajeError(error));
        this.buscando.set(false);
      },
    });
  }
}
