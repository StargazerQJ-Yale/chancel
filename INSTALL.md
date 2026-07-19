# Chancellery Fund Tracker — Install Guide (New Computer)

A step-by-step guide for setting this app up on a computer that's never run it before. No prior experience needed — just follow each step in order.

Total time: about 10 minutes.

---

## Step 1: Install Git

Git is the tool that downloads the project's code from GitHub.

- **Windows:** go to [git-scm.com/downloads](https://git-scm.com/downloads), download the installer, run it, and click "Next" through every screen using the defaults.
- **Mac:** open the **Terminal** app and type `git --version`. If it's not installed, macOS will offer to install it for you — click Install.

**Check it worked:** open a terminal (Windows: search for "Command Prompt" in the Start menu; Mac: open "Terminal") and type:

```
git --version
```

You should see something like `git version 2.43.0`. If you see an error, restart your computer and try again.

---

## Step 2: Install Node.js

Node.js is what actually runs the app.

- Go to [nodejs.org](https://nodejs.org), download the version labeled **LTS**, run the installer, and click "Next" through every screen using the defaults.

**Check it worked:** in the same terminal, type:

```
node --version
```

You should see something like `v20.11.0` or higher. If you see an error, restart your computer and try again.

---

## Step 3: Download the project

In your terminal, go to wherever you want the project to live (Desktop is fine), then download it:

```
cd Desktop
git clone <YOUR_GITHUB_REPO_URL_HERE>
```

Replace `<YOUR_GITHUB_REPO_URL_HERE>` with the actual GitHub link (looks like `https://github.com/yourname/chancellary-app.git`). This creates a new folder on your Desktop with all the project files inside.

---

## Step 4: Get the `.env` file

This one file is **not** included when you download from GitHub — it's deliberately kept out because it holds a secret key that lets the app talk to the database.

- Ask whoever set this project up to send you the `.env` file directly (USB drive, AirDrop, a private message — **not** email or any public chat, and never post it anywhere public).
- Drop that file into the project folder you just downloaded, right next to `server.js`.

Without this file, the app will refuse to start.

---

## Step 5: Install dependencies

Still in your terminal, move into the project folder (adjust the name if it's different) and install what the app needs:

```
cd chancellary-app
npm install
```

This downloads one small package (the Supabase client library) into a `node_modules` folder. Takes a few seconds. You'll see a line like `added 9 packages` when it's done.

---

## Step 6: Run it

- **Windows:** double-click `start.bat` inside the project folder. A black console window will pop up.
- **Mac/Linux:** in your terminal, inside the project folder, run `node server.js`.

You'll see something like:

```
Chancellery fund tracker running (data stored in Supabase).
  On this computer:  http://localhost:4247/
  On your wifi:      http://192.168.1.42:4247/
  Admin login:       add /admin to either URL above
```

Open the "On this computer" link in your browser to see the public donate page. Add `/admin` to the end of the URL to log in as admin — use the same admin password as on any other computer running this app (it's shared, since the data lives in Supabase, not on your computer).

Keep that console window open while you're using the app. Closing it stops the local web server (your data stays safe in Supabase either way).

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `'node' is not recognized...` | Node.js didn't install correctly, or your terminal needs to be reopened (or your computer restarted) after installing it. |
| `Cannot find module '@supabase/supabase-js'` | You skipped Step 5 — run `npm install` inside the project folder. |
| `Missing SUPABASE_URL / SUPABASE_SECRET_KEY in .env` | You skipped Step 4 — the `.env` file is missing or in the wrong folder. It must sit next to `server.js`, not inside a subfolder. |
| `listen EADDRINUSE: address already in use :::4247` | The app (or an old copy of it) is already running somewhere. Close the other console window first. |
| Can't log in on `/admin` | Double check the password with whoever manages the club's account — it's the same for everyone, everywhere. |
