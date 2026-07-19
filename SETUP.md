# Fund tracker — setup (Supabase edition)

Data now lives in Supabase (a hosted Postgres database) instead of local CSV files, so any computer running this app sees the same donations, settings, and admin password.

## One-time setup

1. **Create the database tables.** Open your Supabase project → **SQL Editor** → New query → paste the contents of `supabase-schema.sql` → Run. This creates the `entries` and `config` tables and seeds them with your existing data (already done once for this project — you only need to repeat this on a *new* Supabase project).
2. **Set your credentials.** The `.env` file in this folder already has `SUPABASE_URL` and `SUPABASE_SECRET_KEY` filled in for this project. If you ever move to a different Supabase project, update both values there.
   - **Never commit `.env` to GitHub** — the secret key gives full read/write access to your database, bypassing all access rules. It's already excluded via `.gitignore`.
3. Run `npm install` once (installs the Supabase client library into `node_modules/`, which is also excluded from git).

## Run it

Double-click **start.bat**. It prints:

```
On this computer:  http://localhost:4247/
On your wifi:       http://192.168.1.42:4247/
Admin login:       add /admin to either URL above
```

- The **wifi** link works from any phone/laptop on the same wifi network — use that one for a QR code at the bar.
- Add `/admin` to log in and manage entries.
- Closing the console window stops the local web server, but your data stays in Supabase — nothing is lost, and another computer can pick up right where you left off by running this same project (with the same `.env`).

## Password

The admin password is stored (hashed) in Supabase now, not in a local file — change it any time from the admin **Settings** tab. That change applies everywhere this app runs, not just this computer.

## On a new computer

1. Copy this whole project folder over (or clone from GitHub if you set that up).
2. Make sure `.env` has the same `SUPABASE_URL` / `SUPABASE_SECRET_KEY` (copy that file separately and securely — don't put it in GitHub).
3. Run `npm install`, then `start.bat`. Same data, same password, immediately.

## Notes

- `data/` folder is no longer used by the app — it's your old local backup from before the Supabase move. Safe to keep as an archival copy or delete.
- `apps-script/` folder is an even older Google Sheets–based prototype, also unused. Safe to delete.
