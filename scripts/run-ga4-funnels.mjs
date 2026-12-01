#!/usr/bin/env node
/**
 * Executes the official GA4 Data API v1alpha `runFunnelReport` for all active funnels
 * defined in `analytics/ga4-funnels.json` across 7, 28, and 90-day windows.
 *
 * Authentication:
 *   Set GA4_ACCESS_TOKEN (OAuth2 bearer token with `analytics.readonly` scope),
 *   e.g. via `gcloud auth application-default print-access-token`.
 *
 * Usage:
 *   GA4_ACCESS_TOKEN="..." node scripts/run-ga4-funnels.mjs [--breakdown=deviceCategory]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const configPath = path.resolve(__dirname, '../analytics/ga4-funnels.json');
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

const token = process.env.GA4_ACCESS_TOKEN;
const propertyId = process.env.GA4_PROPERTY_ID || config.property.propertyId;
const breakdownArg = process.argv.find((a) => a.startsWith('--breakdown='));
const breakdown = breakdownArg ? breakdownArg.split('=')[1] : 'deviceCategory';

if (!token) {
  console.error(
    'Missing GA4_ACCESS_TOKEN environment variable.\n' +
      'Provide a Google OAuth2 access token with https://www.googleapis.com/auth/analytics.readonly scope.\n' +
      `Target property: properties/${propertyId} (${config.property.measurementId})`
  );
  process.exit(1);
}

const endpoint = `https://analyticsdata.googleapis.com/v1alpha/properties/${encodeURIComponent(propertyId)}:runFunnelReport`;

async function runFunnel(funnel, dateRange) {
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
  const results = [];
  for (const funnel of config.funnels.filter((f) => f.active)) {
    const funnelOut = { id: funnel.id, name: funnel.name, windows: {} };
    for (const range of config.dateRanges) {
      const data = await runFunnel(funnel, range);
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
