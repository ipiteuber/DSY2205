import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AccionModeracion, TipoContenido } from '../../models/moderacion.model';
import { MODERACIONES_API, URL_MODERACION, iniciarSesionComo } from '../../../testing/datos-prueba';
import { SIN_CONEXION, responderNormas } from '../../../testing/respuestas-api';
import { ModalModeracion } from './modal-moderacion';

// Pruebas del componente ModalModeracion
describe('ModalModeracion', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    iniciarSesionComo(null);
  });

  function crear(
    tipo: TipoContenido,
    accion: AccionModeracion,
    idUsuario: number | null = 2,
    descripcion = '',
  ): ComponentFixture<ModalModeracion> {
    iniciarSesionComo(idUsuario);
    const fixture = TestBed.createComponent(ModalModeracion);
    fixture.componentRef.setInput('tipo', tipo);
    fixture.componentRef.setInput('idContenido', 3);
    fixture.componentRef.setInput('accion', accion);
    fixture.componentRef.setInput('descripcion', descripcion);
    fixture.detectChanges();
    return fixture;
  }

  function texto(fixture: ComponentFixture<ModalModeracion>): string {
    return fixture.nativeElement.textContent as string;
  }

  function botonConfirmar(fixture: ComponentFixture<ModalModeracion>): HTMLButtonElement {
    return fixture.nativeElement.querySelector('button[type=submit]');
  }

  it('al banear carga las normas desde ms-moderacion y muestra la descripcion', () => {
    const fixture = crear('TEMA', 'BANEAR', 2, 'Vendo cuentas baratas');
    responderNormas(http);
    fixture.detectChanges();
    expect(texto(fixture)).toContain('Banear tema');
    expect(fixture.nativeElement.querySelectorAll('#idNorma option').length).toBe(3);
    expect(fixture.nativeElement.querySelector('blockquote').textContent).toContain('Vendo cuentas baratas');
    expect(botonConfirmar(fixture).classList).toContain('btn-danger');
    expect(botonConfirmar(fixture).textContent).toContain('Confirmar baneo');
  });

  it('muestra un error si no puede cargar las normas', () => {
    const fixture = crear('TEMA', 'BANEAR');
    http.expectOne(`${URL_MODERACION}/normas`).error(SIN_CONEXION);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.alert-danger').textContent).toContain('No se pudo conectar');
  });

  it('no envia nada si el formulario es invalido', () => {
    const fixture = crear('TEMA', 'BANEAR');
    responderNormas(http);
    fixture.componentInstance.confirmar();
    expect(fixture.componentInstance.form.touched).toBeTrue();
  });

  it('banea el tema y avisa al componente padre', () => {
    const fixture = crear('TEMA', 'BANEAR');
    responderNormas(http);
    let resultado: string | null | undefined;
    fixture.componentInstance.cerrar.subscribe((valor) => (resultado = valor));
    fixture.componentInstance.form.setValue({ idNorma: '2', motivo: 'Publicidad de cuentas' });
    fixture.componentInstance.confirmar();
    const req = http.expectOne(`${URL_MODERACION}/moderacion/temas/3/banear`);
    expect(req.request.body).toEqual({ idModerador: 2, idNorma: 2, motivo: 'Publicidad de cuentas' });
    req.flush(MODERACIONES_API[0]);
    expect(resultado).toBe('Tema baneado correctamente.');
  });

  it('muestra el mensaje del backend si el baneo falla', () => {
    const fixture = crear('COMENTARIO', 'BANEAR');
    responderNormas(http);
    fixture.componentInstance.form.setValue({ idNorma: '1', motivo: 'Lenguaje ofensivo' });
    fixture.componentInstance.confirmar();
    http
      .expectOne(`${URL_MODERACION}/moderacion/comentarios/3/banear`)
      .flush({ mensaje: 'No tienes permisos para moderar' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.alert-danger').textContent).toContain('No tienes permisos para moderar.');
    expect(botonConfirmar(fixture).disabled).toBeFalse();
  });

  it('para restaurar no pide norma ni carga normas', () => {
    const fixture = crear('COMENTARIO', 'RESTAURAR', 1);
    let resultado: string | null | undefined;
    fixture.componentInstance.cerrar.subscribe((valor) => (resultado = valor));
    expect(texto(fixture)).toContain('Restaurar comentario');
    expect(fixture.nativeElement.querySelector('#idNorma')).toBeNull();
    expect(fixture.nativeElement.querySelector('blockquote')).toBeNull();
    expect(botonConfirmar(fixture).classList).toContain('btn-success');
    expect(botonConfirmar(fixture).textContent).toContain('Confirmar restauración');
    fixture.componentInstance.form.controls.motivo.setValue('Revisado por admin');
    fixture.componentInstance.confirmar();
    http
      .expectOne(`${URL_MODERACION}/moderacion/comentarios/3/restaurar`)
      .flush({ ...MODERACIONES_API[2], idContenido: 3 });
    expect(resultado).toBe('Comentario restaurado correctamente.');
  });

  it('sin sesion no se puede moderar', () => {
    const fixture = crear('TEMA', 'RESTAURAR', null);
    fixture.componentInstance.form.controls.motivo.setValue('Revisado por admin');
    fixture.componentInstance.confirmar();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.alert-danger').textContent).toContain('Debes iniciar sesión');
  });

  it('los botones cerrar y cancelar emiten null', () => {
    const fixture = crear('TEMA', 'RESTAURAR');
    const emitidos: (string | null)[] = [];
    fixture.componentInstance.cerrar.subscribe((valor) => emitidos.push(valor));
    (fixture.nativeElement.querySelector('.btn-close') as HTMLButtonElement).click();
    (fixture.nativeElement.querySelector('.btn-outline-secondary') as HTMLButtonElement).click();
    expect(emitidos).toEqual([null, null]);
  });
});
