# syntax=docker/dockerfile:1
FROM node:26.14.0-bookworm-slim AS build
WORKDIR /src
COPY package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY angular.json tsconfig*.json ./
COPY src/ src/
RUN npm run build

FROM nginx:1.30.2-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/dist/folio/browser/ /usr/share/nginx/html/
EXPOSE 8080
