# RBPSSK E-Procurement — Standardized AWS Deployment Guide

Architecture:
- **Frontend (`procurement-frontend`)**: Angular 20 hosted on **AWS Amplify** (HTTPS)
- **Backend (`procurement-backend`)**: Express 5 + MySQL hosted on **AWS EC2** (Port `8075` behind Nginx + Certbot HTTPS)

---

## Part 1: Deploy Backend on AWS EC2 (Amazon Linux 2023)

### 1. Point Backend Subdomain in GoDaddy DNS
Add an **`A` record** in GoDaddy DNS:
- **Type**: `A`
- **Name**: `api` *(creates `api.rbpssk.in`)*
- **Value**: `<YOUR_EC2_PUBLIC_IP>`
- **TTL**: `600` seconds

### 2. Install MySQL (MariaDB), Clone & Import `purchase_db.sql`
```bash
sudo dnf install -y mariadb105-server nginx git nodejs22
sudo npm install -g pm2
sudo systemctl enable --now mariadb nginx

sudo mysql -e "CREATE DATABASE IF NOT EXISTS purchase_enquiry_db; CREATE USER IF NOT EXISTS 'proc_user'@'localhost' IDENTIFIED BY 'StrongPass123'; GRANT ALL PRIVILEGES ON purchase_enquiry_db.* TO 'proc_user'@'localhost'; FLUSH PRIVILEGES;"

cd ~
git clone -b master https://github.com/RBPSSK-IT-Team/RBPSSK_eprocurement.git eprocurement
cd eprocurement
sudo mysql purchase_enquiry_db < purchase_db.sql
```

### 3. Configure `procurement-backend/.env`
```bash
cd ~/eprocurement/procurement-backend
npm ci --omit=dev
cp .env.example .env
```
Generate fresh keys:
```bash
node -e "const c=require('crypto'); console.log('JWT_SECRET=' + c.randomBytes(32).toString('hex')); console.log('ENCRYPTION_KEY=' + c.randomBytes(32).toString('hex')); console.log('VENDOR_DATA_ENCRYPTION_KEY=' + c.randomBytes(32).toString('hex'));"
```
Update `procurement-backend/.env` with:
- `HOST=0.0.0.0`, `PORT=8075`, `NODE_ENV=production`
- `DB_HOST=127.0.0.1`, `DB_USER=proc_user`, `DB_PASSWORD=StrongPass123`, `DB_NAME=purchase_enquiry_db`
- Generated `JWT_SECRET`, `ENCRYPTION_KEY`, `VENDOR_DATA_ENCRYPTION_KEY`
- `CORS_ALLOWED_ORIGINS=https://main.YOUR_AMPLIFY_ID.amplifyapp.com,https://procurement.rbpssk.in`

### 4. Start Backend with PM2
```bash
cd ~/eprocurement/procurement-backend
pm2 start ecosystem.config.js
pm2 save
pm2 startup
curl http://127.0.0.1:8075/api/v1/health
curl http://127.0.0.1:8075/api/v1/health/db
```

### 5. Configure Nginx + Free HTTPS (Certbot)
```bash
sudo cp ~/eprocurement/nginx/api.rbpssk.in.conf /etc/nginx/conf.d/api.rbpssk.in.conf
sudo nginx -t && sudo systemctl reload nginx
sudo dnf install -y certbot python3-certbot-nginx
sudo certbot --nginx -d api.rbpssk.in --non-interactive --agree-tos --email it@rajarambapusugar.com --redirect
```

---

## Part 2: Deploy Frontend on AWS Amplify

1. Open **AWS Console → AWS Amplify → Create new app → GitHub**.
2. Select `RBPSSK-IT-Team/RBPSSK_eprocurement` (`master` branch).
3. Enable **"My app is a monorepo"** → set **Root directory** to `procurement-frontend`.
4. Amplify will automatically use the root `amplify.yml` (`baseDirectory: dist/pdf-frontend/browser`).
5. In Amplify Console → **Hosting → Rewrites and redirects**, add these two rules **in this exact order**:
   - **Rule 1 (API Proxy to EC2 Backend)**:
     - Source: `/api/v1/<*>`
     - Target: `https://api.rbpssk.in/api/v1/<*>`
     - Type: `200 (Rewrite)`
   - **Rule 2 (Angular SPA Fallback)**:
     - Source: `</^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json)$)([^.]+$)/>`
     - Target: `/index.html`
     - Type: `200 (Rewrite)`
