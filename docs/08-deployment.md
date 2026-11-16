# 08 — Deployment Guide (VPS + Cloudflare R2)

Beginner-level, one action per step. Written for an Ubuntu 22.04/24.04 VPS (4 GB RAM, 2 vCPU) that already runs Nginx for other projects. Claude Code must verify these steps against a local prod-like run in phase 9 and update this file if anything differs.

Placeholders: `jotno.example.com` = your domain, `SERVER_IP` = your VPS IP.

---

## Part A — Things to prepare on your computer

1. Open your domain's DNS settings (Cloudflare or your registrar).
2. Add an **A record**: name `jotno` (or `@`), value `SERVER_IP`.
3. If using Cloudflare DNS, set the record to **DNS only** (grey cloud) for now. You can switch to proxied after TLS works.
4. Wait until `ping jotno.example.com` shows `SERVER_IP`.

## Part B — Create the R2 storage bucket

1. Log in to the Cloudflare dashboard.
2. Click **R2 Object Storage** in the left menu.
3. Click **Create bucket**.
4. Name it `jotno-files`. Location: Automatic. Click **Create bucket**.
5. Create a second bucket named `jotno-backups`.
6. Open `jotno-files` → **Settings** → **CORS policy** → **Add CORS policy**.
7. Paste this and save:
   ```json
   [
     {
       "AllowedOrigins": ["https://jotno.example.com"],
       "AllowedMethods": ["GET", "PUT", "HEAD"],
       "AllowedHeaders": ["content-type", "content-length"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
8. Open `jotno-backups` → **Settings** → **Object lifecycle rules** → add a rule: delete objects after 30 days.
9. Go back to **R2 Object Storage** overview → **Manage R2 API Tokens** → **Create API token**.
10. Permission: **Object Read & Write**. Buckets: select `jotno-files` and `jotno-backups`. Click **Create**.
11. Copy the **Access Key ID**, **Secret Access Key**, and the **S3 endpoint** (`https://<accountid>.r2.cloudflarestorage.com`). Keep them in a password manager. You will not see the secret again.

## Part C — Get AI keys

1. Go to platform.openai.com → **API keys** → **Create new secret key**. Copy it.
2. In OpenAI billing settings, set a **monthly budget limit** you are comfortable with.
3. One provider is used for everything (reading documents, answering questions, summaries): there is no second key to create.
4. Note the model names you will use: one for reading (`OPENAI_EXTRACTION_MODEL`), one small one (`OPENAI_SMALL_MODEL`), and optionally one for chat (`OPENAI_CHAT_MODEL`).

## Part D — Prepare the server

1. On your computer, open a terminal.
2. Connect: `ssh root@SERVER_IP` (or your sudo user).
3. Update packages: `sudo apt update && sudo apt upgrade -y`
4. Check whether Docker is installed: `docker --version`
5. If it says "command not found", install Docker: `curl -fsSL https://get.docker.com | sudo sh`
6. Check Docker Compose: `docker compose version` (should print a version).
7. Install Git if missing: `sudo apt install -y git`
8. Install the backup tools: `sudo apt install -y age awscli`
9. Create an app folder: `sudo mkdir -p /opt/jotno`
10. Give your user ownership: `sudo chown $USER:$USER /opt/jotno`
11. Go there: `cd /opt/jotno`
12. Clone the repo: `git clone <your-repo-url> .`

## Part E — Configure the environment

1. Copy the example file: `cp .env.example .env.production`
2. Open it: `nano .env.production`
3. Set `NODE_ENV=production`.
4. Set `APP_URL=https://jotno.example.com`.
5. Set a strong database password in `POSTGRES_PASSWORD` and the same password inside `DATABASE_URL`.
6. Set `S3_ENDPOINT` to the R2 endpoint, `S3_REGION=auto`, `S3_BUCKET=jotno-files`, and the two R2 keys.
7. Generate VAPID keys (run in another terminal on the server): `docker run --rm node:22-alpine npx -y web-push generate-vapid-keys`
8. Paste the two keys into `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`. Set `VAPID_SUBJECT=mailto:you@yourdomain`.
9. Set `AI_PROVIDER=live`, `OPENAI_API_KEY`, `OPENAI_EXTRACTION_MODEL`, `OPENAI_SMALL_MODEL` (and `OPENAI_CHAT_MODEL` if chat should use another model).
10. Set `SMTP_URL` and `MAIL_FROM` (any SMTP provider, e.g. Brevo, Resend SMTP, or Zoho Mail).
11. Set `PUSH_MODE=webpush` and `TEST_ROUTES=0`.
12. Set `PLATFORM_ADMIN_PHONE` (your number) and a temporary `PLATFORM_ADMIN_PASSWORD`.
13. Save: press `Ctrl+O`, `Enter`, then `Ctrl+X`.
14. Protect the file: `chmod 600 .env.production`

## Part F — Start the app

1. Build and start: `docker compose -f infra/docker-compose.prod.yml --env-file .env.production up -d --build`
2. Wait 2–3 minutes for the first build.
3. Check containers are running: `docker compose -f infra/docker-compose.prod.yml ps` (all should be "running"/"healthy").
4. Database migrations, reference data (plans, the DGDA medicine register, lab tests, EPI schedule) and the file bucket check run by themselves on every start (the `migrate` service). Check it finished: `docker compose -f infra/docker-compose.prod.yml ps -a migrate` → "Exited (0)". If not, read why: `docker compose -f infra/docker-compose.prod.yml logs migrate`.
5. (Only if you ever need to run them by hand) `docker compose -f infra/docker-compose.prod.yml run --rm migrate`
6. Create the platform admin: `docker compose -f infra/docker-compose.prod.yml exec api bun run admin:ensure`
7. Test the API locally: `curl http://127.0.0.1:3001/api/health` → should return `{"ok":true,...}`.
8. Test the web app locally: `curl -I http://127.0.0.1:3000/` → should return `200`.

## Part G — Nginx and HTTPS

1. Copy the site config: `sudo cp infra/nginx/jotno.conf /etc/nginx/sites-available/jotno.conf`
2. Edit it: `sudo nano /etc/nginx/sites-available/jotno.conf` and replace `jotno.example.com` with your domain. Save and exit.
3. Enable it: `sudo ln -s /etc/nginx/sites-available/jotno.conf /etc/nginx/sites-enabled/jotno.conf`
4. Test the config: `sudo nginx -t` (must say "syntax is ok").
5. Reload Nginx: `sudo systemctl reload nginx`
6. Install Certbot if missing: `sudo apt install -y certbot python3-certbot-nginx`
7. Get a certificate: `sudo certbot --nginx -d jotno.example.com`
8. Choose the option to redirect HTTP to HTTPS when asked.
9. Open `https://jotno.example.com` on your phone. You should see the landing page.
10. Log in with the admin phone and temporary password. Set a new password when asked.
11. Open `https://jotno.example.com/admin` and set the bKash number and prices under **Plans & settings**.

## Part H — Backups

1. Create a backup key pair: `age-keygen -o ~/jotno-backup-key.txt`
2. Copy the line starting with `# public key:` — that is your public key.
3. **Download `~/jotno-backup-key.txt` to your computer and store it safely** (password manager). Without it, backups cannot be restored. Then delete it from the server: `rm ~/jotno-backup-key.txt`
4. Open `.env.production` and set `BACKUP_AGE_RECIPIENT=<public key>` and `BACKUP_S3_BUCKET=jotno-backups`.
5. Test the backup script once: `bash infra/backup.sh` → it should print the uploaded file name.
6. Open the crontab: `crontab -e`
7. Add this line to run every night at 03:30: `30 3 * * * cd /opt/jotno && bash infra/backup.sh >> /var/log/jotno-backup.log 2>&1`
8. Save and exit.

Restore (practice this once): download a backup from R2, `age -d -i jotno-backup-key.txt backup.sql.gz.age | gunzip | docker compose -f infra/docker-compose.prod.yml exec -T postgres psql -U jotno jotno`.

## Part I — Updating to a new version

1. `cd /opt/jotno`
2. `git pull`
3. `docker compose -f infra/docker-compose.prod.yml --env-file .env.production up -d --build`
4. Migrations run by themselves when the containers start (the `migrate` service).
5. Open the app; you should see the "Update available" toast on phones that had it open.

## Part J — Monitoring basics

1. Logs: `docker compose -f infra/docker-compose.prod.yml logs -f --tail=100 api worker`
2. Disk space: `df -h` (keep at least 20% free).
3. Memory: `docker stats --no-stream`
4. Admin dashboard → **Jobs** for failed background jobs; **AI usage** for spending.

## Part K — Trying the production setup on your computer (optional)

Before touching a server you can run the same containers locally, with a local file store and mail catcher in place of R2 and SMTP:

1. `cp infra/prodlike.env .env.production`
2. `docker compose -f infra/docker-compose.prod.yml -f infra/docker-compose.prodlike.yml --env-file .env.production up -d --build`
3. `docker compose -f infra/docker-compose.prod.yml -f infra/docker-compose.prodlike.yml --env-file .env.production exec api bun run admin:ensure`
4. Open `http://localhost:3000`, sign up, add a photo — it should appear for checking within a few seconds.
5. Stop and remove it: `docker compose -f infra/docker-compose.prod.yml -f infra/docker-compose.prodlike.yml --env-file .env.production down -v`, then delete `.env.production`.
