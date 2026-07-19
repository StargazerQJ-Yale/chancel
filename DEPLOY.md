# Deploying to Render (so classmates can use it without your laptop)

Right now the app only works while your computer runs `start.bat` and everyone's on the same wifi. Deploying to Render puts it on a real public URL (like `https://chancellery.onrender.com`) that works for anyone, anywhere, all the time — no laptop required.

Your data doesn't move — it already lives in Supabase. This step just moves *where the server code runs*.

---

## Before you start

Your code needs to be on GitHub first (Render deploys straight from a GitHub repo). If you haven't pushed yet, do that first — and double check `.env` and `data/secrets.json` are **not** in what you pushed (they're in `.gitignore`, but worth a quick look at your repo on GitHub to confirm).

---

## Step 1: Create a Render account

Go to [render.com](https://render.com) and sign up — easiest is "Sign up with GitHub," which also makes Step 2 simpler.

## Step 2: Create a new Web Service

1. From the Render dashboard, click **New +** → **Web Service**.
2. Connect your GitHub account if it asks, then select your `chancellary-app` repo (or whatever you named it).
3. Fill in the settings:
   - **Name:** anything, e.g. `chancellery` (this becomes part of your URL: `chancellery.onrender.com`)
   - **Region:** closest to you/your classmates
   - **Branch:** `main` (or whatever your default branch is)
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** **Free**

## Step 3: Add your environment variables

Still on that setup page, find **Environment Variables** and add these two (same values as your local `.env` file):

| Key | Value |
|---|---|
| `SUPABASE_URL` | `https://kdubrqxbvtrrytrpymlv.supabase.co` |
| `SUPABASE_SECRET_KEY` | (your secret key — copy it from your local `.env` file) |

This is the cloud equivalent of the `.env` file — Render injects these directly, so you don't upload `.env` itself (and shouldn't).

## Step 4: Deploy

Click **Create Web Service**. Render will install dependencies and start the app — takes a couple of minutes the first time. When it's done, you'll get a URL like:

```
https://chancellery.onrender.com
```

That's the link to share with classmates. Add `/admin` to log in.

---

## Good to know

- **Free tier sleeps.** If nobody visits for 15 minutes, Render puts the app to sleep. The next visitor waits ~30 seconds while it wakes back up, then it's normal speed. Fine for a club site; annoying if you want instant access all the time (Railway's paid tier avoids this, if it ever matters).
- **Redeploying:** any time you `git push` new changes to GitHub, Render automatically redeploys the new version within a minute or two. You don't need to touch the Render dashboard again after this initial setup.
- **Admin sessions reset on sleep.** Since the free tier's server restarts after sleeping, anyone logged into `/admin` gets logged out after a period of inactivity site-wide. Just log back in — no data is affected, since everything lives in Supabase, not in the server's memory.
- **Custom domain (optional):** Render lets you point a real domain name (like `chancellery.club`) at your app for free if you ever buy one — under your service's **Settings → Custom Domain**.
