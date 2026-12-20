// URLs de los microservicios. Se leen de config.js (public/config.js en local, generado por Docker en la nube)
interface UrlsApi {
  apiUsuarios: string;
  apiForo: string;
  apiModeracion: string;
}

const config = (globalThis as { configForo?: Partial<UrlsApi> }).configForo ?? {};

export const environment: UrlsApi = {
  apiUsuarios: config.apiUsuarios ?? 'http://localhost:8081/api',
  apiForo: config.apiForo ?? 'http://localhost:8082/api',
  apiModeracion: config.apiModeracion ?? 'http://localhost:8083/api',
};
