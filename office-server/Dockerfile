FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY src ./src
COPY plugins ./plugins
RUN mkdir -p /app/storage
EXPOSE 3001
CMD ["npm", "start"]
