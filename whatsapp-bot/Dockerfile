FROM node:20-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY index.js ./

ENV NODE_ENV=production
ENV PORT=8080
ENV AUTH_DIR=/data/auth_info

EXPOSE 8080

CMD ["node", "index.js"]
