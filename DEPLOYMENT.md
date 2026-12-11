# GAUWSA Free Deployment Guide

This repository contains two deployable applications:

- `client/`: React and Vite frontend
- `server/`: Express, Socket.IO, and Prisma backend

Deploy them separately while keeping the repository together on GitHub.

## Recommended zero-payment architecture

- Frontend: Vercel
- Backend: Render Web Service
- PostgreSQL: Neon
- Photo storage: Cloudinary
- Email: Gmail SMTP with an App Password

Before deployment, create accounts where needed and enable free plans only.

## 1. Push to GitHub

The repository already ignores secrets through `.gitignore`.

```bash
git add .
git commit -m "Prepare GAUWSA for deployment"
git push origin master
```

Verify that these files are not committed:

- `server/.env`
- `client/.env`
- `server/uploads/*`
- `node_modules/`

Use `.env.example` files only for templates.

## 2. Create the Neon PostgreSQL database

1. Create a free Neon project.
2. Copy the PostgreSQL connection string.
3. Set `DATABASE_URL` in Render to that connection string.
4. Use SSL mode as provided by Neon.

Do not use `localhost` or a local password in production.

## 3. Configure Cloudinary

Cloudinary is used because hosting disks on Render are unsuitable for permanent user uploads.

Create a free Cloudinary account and copy the Cloudinary URL. Render will receive:

```text
CLOUDINARY_URL=cloudinary://API_KEY:API_SECRET@CLOUD_NAME
```

If Cloudinary is unavailable, photo upload is disabled with a clear server response. The rest of the application continues working.

## 4. Configure free SMTP email

Password reset and notification emails require a real SMTP service.

Gmail option:

1. Enable 2-Step Verification on a Gmail account.
2. Create a Gmail App Password.
3. Use these Render environment variables:

```text
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
EMAIL_FROM=GAUWSA <your-email@gmail.com>
```

Never commit the app password. If SMTP is not configured, notification and password-reset emails are skipped or fail safely rather than exposing account information.

## 5. Deploy the backend to Render

The repository includes `render.yaml`.

1. Create a new Render Blueprint.
2. Connect the GitHub repository.
3. Set the required secret environment variables.
4. Set `DATABASE_URL` to the Neon URL.
5. Set `CLIENT_URL` to the exact Vercel frontend URL, for example:

```text
https://gauwsa.vercel.app
```

Multiple allowed origins can be comma-separated.

Render settings:

- Root directory: `server`
- Build command: `npm ci && npm run build`
- Start command: `npm run migrate && npm start`
- Health check: `/api/health`

Render will run Prisma migrations before starting the server.

## 6. Deploy the frontend to Vercel

1. Import the same GitHub repository into Vercel.
2. Set the project root directory to `client`.
3. Set `VITE_API_URL` to the public Render backend URL:

```text
VITE_API_URL=https://gauwsa-api.onrender.com
```

Do not include `/api` in `VITE_API_URL`.

The included `vercel.json` rewrites all React routes to `index.html`.

## 7. Final environment variables

Backend:

```text
NODE_ENV=production
DATABASE_URL=...
JWT_SECRET=long-random-secret
CLIENT_URL=https://gauwsa.vercel.app
CLOUDINARY_URL=cloudinary://...
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=...
SMTP_PASS=...
EMAIL_FROM=GAUWSA <...>
```

Frontend:

```text
VITE_API_URL=https://gauwsa-api.onrender.com
```

## 8. Test the public deployment

Test these in order:

1. `https://gauwsa-api.onrender.com/api/health`
2. Open the Vercel URL.
3. Register a new user.
4. Log in and log out.
5. Request a password reset.
6. Open the reset link and set a new password.
7. Upload an image.
8. Open chat in two browser sessions.
9. Create a notification from an administrator.
10. Refresh and confirm data is still present.

## Free-plan limitations

- Free backend services may sleep after inactivity; the next request can be slow.
- Database storage and bandwidth are limited.
- Cloudinary storage and transformations are limited.
- Gmail SMTP can have sending limits.
- Free service terms can change.

These limitations are acceptable for a student association pilot, but there is no guarantee of 24/7 enterprise availability while using free plans.
