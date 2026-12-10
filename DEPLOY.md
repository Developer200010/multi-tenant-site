# Deploying Domia to Vercel

The whole app runs as **one Vercel project on one domain**:

- The React site (`client/`) is served as static files.
- The Express API (`server/`) runs as a Vercel function at `/api/*`, through [api/index.js](api/index.js).
- Photos are stored on **Cloudinary**, because Vercel servers can't keep uploaded files.

[vercel.json](vercel.json) tells Vercel how to install, build and route the app, so you don't need to set any of that in the dashboard.

Allow about 15 minutes for the first deploy.

---

## 1. MongoDB Atlas: allow Vercel to connect

1. In Atlas, open **Network Access** and choose **Add IP Address**, then **Allow access from anywhere** (`0.0.0.0/0`).
   Vercel's server addresses change all the time, so a fixed IP allowlist won't work.
2. Go to **Database → Connect → Drivers** and copy the connection string. That is your `MONGO_URI`.

## 2. Cloudinary: create the photo storage

1. Sign up for free at https://cloudinary.com.
2. On the **Dashboard**, copy the **API Environment variable**. It looks like:
   `cloudinary://123456789:abcDEF...@your-cloud-name`
   That is your `CLOUDINARY_URL`.

## 3. Push the code to GitHub

1. Create a new, empty repository on github.com. Don't add a README.
2. In this folder, run:
   ```
   git add .
   git commit -m "Prepare for Vercel"
   git branch -M main
   git remote add origin https://github.com/<you>/<repo>.git
   git push -u origin main
   ```
   `server/.env`, which holds your passwords, is listed in `.gitignore` and won't be uploaded.

## 4. Create the Vercel project

1. Go to https://vercel.com, then **Add New… → Project**, and import your GitHub repo.
2. Leave **Root Directory** set to the repo root (`./`), and set **Framework Preset** to **Other**.
3. Before clicking **Deploy**, open **Environment Variables** and add these:

| Name | Value |
|---|---|
| `NODE_ENV` | `production` |
| `MONGO_URI` | the connection string from step 1 |
| `JWT_ACCESS_SECRET` | a long random string, made with the command below |
| `JWT_REFRESH_SECRET` | another long random string, different from the first |
| `CLOUDINARY_URL` | the value from step 2 |
| `CLIENT_URL` | `https://<your-project>.vercel.app` |

Run this command twice, once for each JWT secret:
```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Don't add `VITE_API_URL`. The site already calls its own `/api`.

4. Click **Deploy**. When it finishes, Vercel shows your URL. If it differs from what you put in `CLIENT_URL`, correct `CLIENT_URL` and go to **Deployments → ⋯ → Redeploy**.

## 5. Create the Super Admin (once)

On your own computer, set `MONGO_URI` in `server/.env` to the **production** database and fill in `SUPERADMIN_EMAIL` and `SUPERADMIN_PASSWORD`. Then run:
```
npm run seed:admin --prefix server
```

## 6. Optional: move photos you already uploaded locally

Do this only if production uses the **same** database you've been developing with. Put `CLOUDINARY_URL` in `server/.env`, then run:
```
npm run migrate:uploads --prefix server
```
This uploads the files in `server/uploads/` to Cloudinary and updates their links in the database. Running it again is safe.

---

## Check that it works

- [ ] `https://<your-app>.vercel.app/api/health` shows `"db":"connected"`.
- [ ] The home page loads, and refreshing any inner page doesn't show a 404.
- [ ] Logging in works, and you stay logged in after reloading the page.
- [ ] Uploading photos works, and they're still there after a redeploy.

From now on, **every `git push` to `main` redeploys automatically**.

## If something goes wrong

| Symptom | Fix |
|---|---|
| `/api/health` returns 503 or `"db":"disconnected"` | Check `MONGO_URI` and that Atlas allows `0.0.0.0/0`. |
| Error "Missing required env vars" in Vercel → Logs | An environment variable is missing. Add it and redeploy. |
| Photos don't upload | Check `CLOUDINARY_URL`. |
| You keep getting logged out | Make sure `NODE_ENV=production` is set and you're on the `https://` URL. |
| Environment variable changes have no effect | Changes apply only to new deployments. Redeploy. |

## Running locally (unchanged)

```
npm run install:all
npm run dev
```
Without `CLOUDINARY_URL` in `server/.env`, photos are saved to `server/uploads/` exactly as before.

## Good to know

- The first request after a quiet period takes 1–2 seconds while the database connects.
- The rate limit counts requests separately on each server instance, so it's a little looser in production.
