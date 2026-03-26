# -----------------------------
#  Image Node légère
# -----------------------------
FROM node:20.20-alpine3.23

WORKDIR /app

# Installer les dependances de maniere reproductible
COPY package.json package-lock.json ./
RUN npm ci

# Copier le code source Vite/React
COPY . .

EXPOSE 3000

# Serveur de developpement Vite
CMD ["npm", "start"]
