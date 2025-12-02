# -----------------------------
#  Image Node légère
# -----------------------------
FROM node:20-alpine

# Dossier de travail
WORKDIR /app

# -----------------------------
#  Copier et installer dépendances
# -----------------------------
COPY package*.json ./
RUN npm install

# -----------------------------
#  Copier le code source React
# -----------------------------
COPY . .

# Exposer le port du serveur React
EXPOSE 3000

# -----------------------------
#  Commande pour lancer React
#  (Create React App)
# -----------------------------
CMD ["npm", "start"]
