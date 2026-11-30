// check-ledger-fresh.mjs — compare the committed ledger snapshot with the live
// public ledger HEAD. Warns by default (the Vercel build fetches live anyway and
// the weekly mirror refreshes the committed fallback); pass --strict to fail CI.
import fs from 'node:fs';
import crypto from 'node:crypto';

const STRICT = process.argv.includes('--strict');
const REPO = 'chiKeka/ledger';
const FILE = 'ledger.json';

const local = JSON.parse(
  fs.readFileSync(new URL('../src/data/ledger.json', import.meta.url), 'utf8'),
);

// Compare complete public payloads, including attribution, withdrawals, evidence,
 // and scoring fields. Only the research mirror's provenance wrapper is excluded.
const normalize = (x) => Array.isArray(x) ? x.map(normalize) : x && typeof x === 'object'
  ? Object.fromEntries(Object.keys(x).sort().map(k => [k, normalize(x[k])])) : x;
const signature = ({source, ...publicPayload}) => crypto.createHash('sha256')
  .update(JSON.stringify(normalize(publicPayload))).digest('hex');

try {
  const res = await fetch(`https://raw.githubusercontent.com/${REPO}/main/${FILE}`, {
    headers: { 'User-Agent': 'ledger-fresh' },
  });
  if (!res.ok) throw new Error(`fetch ${res.status}`);
  const remote = await res.json();

  if (signature(local) === signature(remote)) {
    console.log(`[fresh] committed snapshot matches ${REPO}@main (${remote.claims.length} claims).`);
    process.exit(0);
  }

  const msg =
    `committed snapshot (${local.updated}, ${local.claims.length} claims) differs from ` +
    `${REPO}@main (${remote.updated}, ${remote.claims.length} claims). The Vercel build fetches ` +
    `live, but the offline fallback is behind — re-run the weekly mirror to refresh it.`;
  if (STRICT) {
    console.error(`[fresh] STALE: ${msg}`);
    process.exit(1);
  }
  console.log(`::warning::[ledger-fresh] ${msg}`);
  process.exit(0);
} catch (e) {
  console.log(`::warning::[ledger-fresh] could not compare with the live ledger (${e.message}).`);
  process.exit(STRICT ? 1 : 0);
}
