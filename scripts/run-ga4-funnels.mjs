#!/usr/bin/env node
/**
 * Executes the official GA4 Data API v1alpha `runFunnelReport` for all active funnels
 * defined in `analytics/ga4-funnels.json` across 7, 28, and 90-day windows.
 *
 * Authentication (in priority order):
 *   1. GA4_ACCESS_TOKEN environment variable (OAuth2 bearer token with analytics.readonly scope)
 *   2. GOOGLE_APPLICATION_CREDENTIALS path to a Google Cloud Service Account JSON key
 *      (mints a short-lived OAuth2 bearer token via built-in node:crypto RS256 JWT — zero extra deps)
 *
 * Usage:
 *   GOOGLE_APPLICATION_CREDENTIALS="C:\Users\Alexi\.gemini\secrets\rosanostudio\rosano1-gsc.json" node scripts/run-ga4-funnels.mjs [--breakdown=deviceCategory]
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const configPath = path.resolve(__dirname, '../analytics/ga4-funnels.json');
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

const propertyId = process.env.GA4_PROPERTY_ID || config.property.propertyId;
const breakdownArg = process.argv.find((a) => a.startsWith('--breakdown='));
const breakdown = breakdownArg ? breakdownArg.split('=')[1] : 'deviceCategory';
const onlyArg = process.argv.find((a) => a.startsWith('--funnel='));
const onlyId = onlyArg ? onlyArg.split('=')[1] : null;

function base64url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function mintServiceAccountToken(keyPath) {
  const key = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
  if (key.type !== 'service_account' || !key.private_key || !key.client_email) {
    throw new Error('GOOGLE_APPLICATION_CREDENTIALS is not a valid service_account JSON key.');
  }
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64url(
    JSON.stringify({
      iss: key.client_email,
      scope: 'https://www.googleapis.com/auth/analytics.readonly',
      aud: key.token_uri || 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    })
  );
  const unsigned = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsigned);
  const signature = base64url(signer.sign(key.private_key));
  const assertion = `${unsigned}.${signature}`;

  const tokenRes = await fetch(key.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`Service account token exchange failed (${tokenRes.status}): ${errText}`);
  }
  const json = await tokenRes.json();
  return json.access_token;
}

async function resolveAccessToken() {
  if (process.env.GA4_ACCESS_TOKEN) {
    return process.env.GA4_ACCESS_TOKEN;
  }
  const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (credPath && fs.existsSync(credPath)) {
    return mintServiceAccountToken(credPath);
  }
  throw new Error(
    'Missing credentials. Set GA4_ACCESS_TOKEN or GOOGLE_APPLICATION_CREDENTIALS (service account JSON).\n' +
      `Target property: properties/${propertyId} (${config.property.measurementId})`
  );
}

const endpoint = `https://analyticsdata.googleapis.com/v1alpha/properties/${encodeURIComponent(propertyId)}:runFunnelReport`;

async function runFunnel(token, funnel, dateRange) {
  const body = {
    dateRanges: [{ startDate: dateRange.startDate, endDate: dateRange.endDate }],
    funnel: {
      isOpenFunnel: Boolean(funnel.openFunnel),
      steps: funnel.steps,
    },
    funnelBreakdown: breakdown ? { breakdownDimension: { name: breakdown } } : undefined,
  };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`HTTP ${res.status} for ${funnel.id} (${dateRange.label}): ${errText}`);
  }
  return res.json();
}

async function main() {
  const token = await resolveAccessToken();
  const funnels = config.funnels.filter((f) => f.active && (!onlyId || f.id === onlyId));
  const results = [];
  for (const funnel of funnels) {
    const funnelOut = { id: funnel.id, name: funnel.name, windows: {} };
    for (const range of config.dateRanges) {
      const data = await runFunnel(token, funnel, range);
      funnelOut.windows[range.label] = data.funnelTable || { rows: [] };
    }
    results.push(funnelOut);
  }
  console.log(JSON.stringify({ propertyId, measurementId: config.property.measurementId, breakdown, results }, null, 2));
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
