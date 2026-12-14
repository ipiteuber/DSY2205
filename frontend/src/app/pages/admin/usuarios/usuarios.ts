import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { RolBadge } from '../../../components/rol-badge/rol-badge';
import { ETIQUETAS_ROL } from '../../../models/rol.model';
import { Usuario } from '../../../models/usuario.model';
import { AuthService } from '../../../services/auth.service';
import { mensajeError } from '../../../services/mensaje-error';
import { UsuarioService } from '../../../services/usuario.service';

// Administracion de usuarios, solo para ADMIN
@Component({
  selector: 'app-usuarios',
  imports: [DatePipe, RolBadge],
  templateUrl: './usuarios.html',
})
export class UsuariosAdmin implements OnInit {
  private readonly auth = inject(AuthService);
  protected readonly usuarioService = inject(UsuarioService);

  protected readonly etiquetas = ETIQUETAS_ROL;
  protected readonly texto = signal('');
  protected readonly filtroRol = signal<number | null>(null);
  protected readonly mensaje = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  readonly lista = computed(() => {
    const texto = this.texto().trim().toLowerCase();
    const rol = this.filtroRol();
    return this.usuarioService
      .usuarios()
      .filter(
        (u) =>
          (rol === null || u.idRol === rol) &&
          (!texto ||
            u.nombreUsuario.toLowerCase().includes(texto) ||
            u.nombreCompleto.toLowerCase().includes(texto) ||
            u.email.toLowerCase().includes(texto)),
      );
  });

  readonly resumen = computed(() =>
    this.usuarioService.roles().map((r) => ({
      rol: r.nombre,
      total: this.usuarioService.usuarios().filter((u) => u.idRol === r.idRol).length,
    })),
  );

  ngOnInit(): void {
    forkJoin([this.usuarioService.cargarUsuarios(), this.usuarioService.cargarRoles()]).subscribe({
      error: (error) => this.error.set(mensajeError(error)),
    });
  }

  // El admin no puede quitarse el rol, desactivarse ni eliminarse a si mismo
  esYo(usuario: Usuario): boolean {
    return usuario.idUsuario === this.auth.usuarioActual()?.idUsuario;
  }

  buscar(valor: string): void {
    this.texto.set(valor.slice(0, 100));
  }

  filtrarRol(valor: string): void {
    this.filtroRol.set(valor ? Number(valor) : null);
  }

  cambiarRol(usuario: Usuario, valor: string): void {
    const idRol = Number(valor);
    if (this.esYo(usuario) || idRol === usuario.idRol) return;
    this.usuarioService.actualizar(usuario, { idRol }).subscribe({
      next: (actualizado) => {
        const nombre = ETIQUETAS_ROL[actualizado.rol];
        this.avisar(`Rol actualizado: El usuario ${usuario.nombreUsuario} ahora es ${nombre}.`);
      },
      error: (error) => this.fallar(error),
    });
  }

  cambiarEstado(usuario: Usuario): void {
    if (this.esYo(usuario)) return;
    this.usuarioService.actualizar(usuario, { activo: !usuario.activo }).subscribe({
      next: () =>
        this.avisar(
          usuario.activo
            ? `Usuario desactivado: La cuenta ${usuario.nombreUsuario} ya no podrá iniciar sesión.`
            : `Usuario activado: La cuenta ${usuario.nombreUsuario} puede volver a iniciar sesión.`,
        ),
      error: (error) => this.fallar(error),
    });
  }

  eliminar(usuario: Usuario): void {
    if (this.esYo(usuario)) return;
    if (confirm(`¿Seguro que quieres eliminar a ${usuario.nombreUsuario}? Esta acción no se puede deshacer.`)) {
      this.usuarioService.eliminar(usuario.idUsuario).subscribe({
        next: () => this.avisar(`Usuario eliminado: La cuenta ${usuario.nombreUsuario} fue eliminada del foro.`),
        error: (error) => this.fallar(error),
      });
    }
  }

  private avisar(texto: string): void {
    this.error.set(null);
    this.mensaje.set(texto);
  }

  private fallar(error: unknown): void {
    this.mensaje.set(null);
    this.error.set(mensajeError(error));
  }
}
