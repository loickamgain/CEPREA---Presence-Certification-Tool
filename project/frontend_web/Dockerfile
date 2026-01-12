# -----------------------------
#  Image Node légère
# -----------------------------
FROM node:20-alpine

WORKDIR /app

# Installer dépendances
COPY package*.json ./
RUN npm install

# Copier le code source React
COPY . .

EXPOSE 3000

# Serveur DEV (Create React App)
CMD ["npm", "start"]
