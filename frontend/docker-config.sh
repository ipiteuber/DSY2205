#!/bin/sh
# Escribe config.js con las URLs de las APIs que llegan por variables de entorno (docker-compose y .env)
cat > /usr/share/nginx/html/config.js <<FIN
window.configForo = {
  apiUsuarios: '${API_USUARIOS:-http://localhost:8081/api}',
  apiForo: '${API_FORO:-http://localhost:8082/api}',
  apiModeracion: '${API_MODERACION:-http://localhost:8083/api}',
};
FIN
echo "config.js: usuarios=${API_USUARIOS:-localhost:8081} foro=${API_FORO:-localhost:8082} moderacion=${API_MODERACION:-localhost:8083}"
