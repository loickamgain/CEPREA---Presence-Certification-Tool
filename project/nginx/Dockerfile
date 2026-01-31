# 1) Build React
FROM node:20-alpine AS build
WORKDIR /app

COPY frontend_web/package.json frontend_web/package-lock.json* ./
RUN npm ci

COPY frontend_web/ ./
RUN npm run build

# 2) Serve with Nginx
FROM nginx:alpine
COPY nginx/default.conf /etc/nginx/conf.d/default.conf

# Vite -> dist ; CRA -> build (adapte si nécessaire)
COPY --from=build /app/dist /usr/share/nginx/html
