import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { CATEGORIAS_API, TEMAS_API, URL_FORO, iniciarSesionComo } from '../../../../testing/datos-prueba';
import { SIN_CONEXION, responderForo } from '../../../../testing/respuestas-api';
import { TemaForm } from './tema-form';

// Pruebas del formulario para publicar y editar temas con ms-foro
describe('TemaForm', () => {
  let fixture: ComponentFixture<TemaForm>;
  let component: TemaForm;
  let http: HttpTestingController;
  let router: Router;
  let elemento: HTMLElement;

  async function crear(idUsuario: number | null, entradas: { id?: string; categoria?: string } = {}, cargar = true): Promise<void> {
    iniciarSesionComo(idUsuario);
    await TestBed.configureTestingModule({
      imports: [TemaForm],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(TemaForm);
    component = fixture.componentInstance;
    elemento = fixture.nativeElement;
    if (entradas.id) fixture.componentRef.setInput('id', entradas.id);
    if (entradas.categoria) fixture.componentRef.setInput('categoria', entradas.categoria);
    fixture.detectChanges();
    if (cargar) {
      responderForo(http);
      await fixture.whenStable();
    }
  }

  afterEach(() => {
    http.verify();
    iniciarSesionComo(null);
  });

  const datos = { idCategoria: '2', titulo: 'Busco grupo para jugar', contenido: 'Alguien para jugar los viernes en la noche.' };

  it('publica un tema nuevo con POST y abre su detalle', async () => {
    await crear(3);
    expect(component.esEdicion()).toBeFalse();
    expect(elemento.querySelectorAll('#idCategoria option').length).toBe(CATEGORIAS_API.length + 1);
    expect(elemento.querySelector('h1')?.textContent).toContain('Publicar un tema nuevo');
    component.form.setValue(datos);
    component.guardar();
    const post = http.expectOne({ method: 'POST', url: `${URL_FORO}/temas` });
    expect(post.request.body).toEqual({ titulo: 'Busco grupo para jugar', contenido: 'Alguien para jugar los viernes en la noche.', idCategoria: 2, idUsuario: 3 });
    post.flush({ ...TEMAS_API[1], id: 10 });
    expect(router.navigate).toHaveBeenCalledWith(['/temas', 10]);
  });

  it('preselecciona la categoria que llega por la URL', async () => {
    await crear(3, { categoria: '2' });
    expect(component.form.controls.idCategoria.value).toBe('2');
  });

  it('ignora una categoria que no existe', async () => {
    await crear(3, { categoria: '50' });
    expect(component.form.controls.idCategoria.value).toBe('');
  });

  it('carga el tema al editar y lo guarda con PUT', async () => {
    await crear(3, { id: '1' });
    expect(component.esEdicion()).toBeTrue();
    expect(component.form.getRawValue()).toEqual({ idCategoria: '1', titulo: TEMAS_API[0].titulo, contenido: TEMAS_API[0].contenido });
    expect(elemento.querySelector('h1')?.textContent).toContain('Editar tema');
    component.form.controls.titulo.setValue('¿Qué lenguaje conviene aprender?');
    component.guardar();
    const put = http.expectOne({ method: 'PUT', url: `${URL_FORO}/temas/1` });
    expect(put.request.body.idUsuario).toBe(3);
    put.flush({ ...TEMAS_API[0], titulo: '¿Qué lenguaje conviene aprender?' });
    expect(router.navigate).toHaveBeenCalledWith(['/temas', 1]);
  });

  it('deja el formulario vacio si el tema a editar no existe', async () => {
    await crear(3, { id: '99' });
    expect(component.form.controls.titulo.value).toBe('');
  });

  it('no guarda si el formulario es invalido o no hay sesion', async () => {
    await crear(null);
    component.guardar();
    expect(component.form.controls.titulo.touched).toBeTrue();
    component.form.setValue(datos);
    component.guardar();
    http.expectNone({ method: 'POST', url: `${URL_FORO}/temas` });
  });

  it('muestra el error del backend y vuelve a habilitar el boton', async () => {
    await crear(3);
    component.form.setValue(datos);
    component.guardar();
    http.expectOne({ method: 'POST', url: `${URL_FORO}/temas` }).flush({ mensaje: 'El título es muy corto' }, { status: 400, statusText: 'Bad Request' });
    await fixture.whenStable();
    expect(elemento.querySelector('.alert-danger')?.textContent).toContain('El título es muy corto');
    expect(elemento.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBeFalse();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('muestra un error si ms-foro no responde al cargar', async () => {
    await crear(3, {}, false);
    http.expectOne(`${URL_FORO}/categorias`).error(SIN_CONEXION);
    await fixture.whenStable();
    expect(http.match(() => true).every((r) => r.cancelled)).toBeTrue();
    expect(elemento.querySelector('.alert-danger')?.textContent).toContain('No se pudo conectar');
  });

  it('cancelar vuelve al tema o al inicio', async () => {
    await crear(3, { id: '1' });
    component.cancelar();
    expect(router.navigate).toHaveBeenCalledWith(['/temas', '1']);
    fixture.componentRef.setInput('id', undefined);
    component.cancelar();
    expect(router.navigate).toHaveBeenCalledWith(['/inicio']);
  });
});
