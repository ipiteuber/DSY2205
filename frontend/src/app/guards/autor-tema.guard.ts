import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ForoService } from '../services/foro.service';

// Guard para editar un tema: Solo lo puede editar quien lo publico
export const autorTemaGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const foro = inject(ForoService);
  const router = inject(Router);
  const idTema = Number(route.paramMap.get('id'));
  // Se cargan los temas desde ms-foro por si se entra directo con la URL
  return foro.cargar().pipe(
    map(() => {
      const tema = foro.tema(idTema);
      if (!tema) return router.createUrlTree(['/no-encontrado']);
      return tema.idUsuario === auth.usuarioActual()?.idUsuario
        ? true
        : router.createUrlTree(['/acceso-denegado']);
    }),
    catchError(() => of(router.createUrlTree(['/no-encontrado']))),
  );
};
