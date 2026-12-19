# 1. Données : la chaîne complète, des sources publiques aux fichiers exposés
FROM python:3.13-slim AS donnees
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY pipeline/requirements.txt pipeline/requirements.txt
RUN pip install --no-cache-dir -r pipeline/requirements.txt
COPY pipeline pipeline
# Conversion CRLF -> LF des scripts (dépôt extrait sous Windows)
RUN find pipeline -type f \( -name '*.sh' -o -name '*.conf' \) -exec sed -i 's/\r$//' {} +
COPY src/data src/data
RUN bash pipeline/bin/run.sh || { \
      echo "Mise à jour des données impossible : utilisation des fichiers src/data/*.json existants." >&2; \
      test -s src/data/metiers.json && test -s src/data/formations.json; \
    }

# 2. Site : compilation avec les données fraîches
FROM node:22-slim AS site
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
COPY --from=donnees /app/src/data ./src/data
RUN npm run build

# 3. Image finale : un serveur Node, sans droits d'administration
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=site --chown=node:node /app/.next/standalone ./
COPY --from=site --chown=node:node /app/.next/static ./.next/static
COPY --from=site --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
