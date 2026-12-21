#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-$HOME/eprocurement}"

cd "$APP_DIR"
git pull origin master

cd "$APP_DIR/procurement-backend"
npm ci --omit=dev
pm2 restart rajarambapu-procurement-api --update-env

sleep 2
node "$APP_DIR/scripts/health-check.js"
