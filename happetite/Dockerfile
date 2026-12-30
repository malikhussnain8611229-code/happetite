
# Stage 1: Build React frontend
FROM node:22-alpine AS frontend-build

WORKDIR /frontend

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ .
RUN npm run build


# Stage 2: Django + Nginx
FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DJANGO_SETTINGS_MODULE=config.settings.prod

WORKDIR /app

# Install Nginx and Supervisor
RUN apt-get update && apt-get install -y --no-install-recommends \
    nginx \
    supervisor \
    && rm -rf /var/lib/apt/lists/*

# Install Django dependencies
COPY happetite/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# Copy Django backend
COPY happetite/ .

# Copy built React frontend
COPY --from=frontend-build /frontend/dist /usr/share/nginx/html

# Copy Render Nginx configuration
COPY happetite/deploy/render-nginx.conf /etc/nginx/conf.d/default.conf

# Copy Supervisor configuration
COPY happetite/deploy/supervisord.conf /etc/supervisor/conf.d/happetite.conf

# Create application user and media directories
RUN useradd --system app \
    && mkdir -p media private_media \
    && chown -R app:app media private_media

EXPOSE 8000

CMD ["supervisord", "-n", "-c", "/etc/supervisor/supervisord.conf"]
