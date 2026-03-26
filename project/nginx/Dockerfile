# 1) Build React
# Variantes Pin Alpine pour réduire la surface CVE des étiquettes de base flottantes.
FROM node:20-alpine3.21 AS build
WORKDIR /app

# Créez cette image à partir de la racine du dépôt afin que les paquets partagés soient disponibles.
COPY project/frontend_web/package.json project/frontend_web/package-lock.json* ./
RUN npm ci --no-audit --no-fund

COPY project/frontend_web/ ./
COPY packages/shared/ /packages/shared/
RUN npm run build

# 2) Serve with Nginx
FROM nginx:stable-alpine-slim AS runtime
RUN rm -f /etc/nginx/conf.d/default.conf
COPY project/nginx/default.conf /etc/nginx/conf.d/default.conf

# Vite -> dist ; CRA -> build
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
