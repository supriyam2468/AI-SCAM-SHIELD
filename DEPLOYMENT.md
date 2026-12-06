# AI Scam Shield — Deployment Guide

## 1. Local Production Deployment (Single Port)
Build the React app and run the unified Express server (serves both `/api/*` and the built React SPA on port `5000`):

```bash
npm run build
npm start
```
Then open `http://localhost:5000`.

## 2. Cloud Deployment on Render (Recommended — Free Tier + Persistent SQLite Disk)
This repository includes [`render.yaml`](./render.yaml):
1. Push this project to a GitHub repository.
2. Go to [Render Dashboard](https://dashboard.render.com) → **New +** → **Blueprint** and select your repository.
3. Render automatically installs dependencies, builds `frontend/dist`, starts `backend/src/server.js`, generates `JWT_SECRET`, and mounts a persistent disk at `backend/data` for `scamshield.db`.

## 3. Docker Deployment
```bash
docker build -t ai-scam-shield .
docker run -p 5000:5000 -e JWT_SECRET="your-long-random-secret" -v scamshield_data:/app/backend/data ai-scam-shield
```
