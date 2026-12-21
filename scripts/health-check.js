#!/usr/bin/env node

const BASE_URL = (process.env.API_BASE_URL || 'http://127.0.0.1:8075').replace(/\/+$/, '');

async function checkEndpoint(path) {
  const url = `${BASE_URL}${path}`;
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));

  if (!res.ok || body.success === false) {
    throw new Error(`${url} failed (${res.status}): ${JSON.stringify(body)}`);
  }

  console.log(`[OK] ${url} ->`, JSON.stringify(body));
}

async function main() {
  await checkEndpoint('/api/v1/health');
  await checkEndpoint('/api/v1/health/db');
}

main().catch((err) => {
  console.error('[FAIL]', err.message);
  process.exit(1);
});
