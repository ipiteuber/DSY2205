# Etapa 1: Compilar la aplicacion Angular
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx ng build --configuration production

# Etapa 2: Servir los archivos estaticos con nginx
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/foro-duoc/browser /usr/share/nginx/html
# nginx ejecuta los scripts de /docker-entrypoint.d antes de arrancar
COPY --chmod=755 docker-config.sh /docker-entrypoint.d/40-config-foro.sh
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
