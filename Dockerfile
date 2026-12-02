# Multi-stage build: Vite values are compiled into static JS at image build time.
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .

# Values can be overridden with --build-arg (see docker-compose.yml).
ARG VITE_SERVER_IP=10.232.100.69
ARG VITE_FRONTEND_PORT=3005
ARG VITE_BACKEND_PORT=8085
ARG VITE_PROTOCOL=http
ENV VITE_SERVER_IP=${VITE_SERVER_IP} \
    VITE_FRONTEND_PORT=${VITE_FRONTEND_PORT} \
    VITE_BACKEND_PORT=${VITE_BACKEND_PORT} \
    VITE_PROTOCOL=${VITE_PROTOCOL}
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
# Nginx listens on port 80 INSIDE container; host maps 3005:80.
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
CMD ["nginx", "-g", "daemon off;"]
