import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { redirects } = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url)));
const legacy = 'research-azure-omega.vercel.app';
const canonical = 'brunochikeka.com';
const legacyRules = redirects.filter(r => r.has.some(h => h.type === 'host' && new RegExp(h.value).test(legacy)));

// Local contract check for the deliberately restricted named-route expressions.
// Deployment is separately checked against Vercel's actual redirects and HTTP statuses.
function simulate(host, path, query = '') {
  for (const r of redirects) {
    if (!r.has.some(h => h.type === 'host' && new RegExp(h.value).test(host))) continue;
    const source = r.source === '/:path*' ? '/(?<path>.*)' :
      r.source.replace(/:([A-Za-z]+)\(([^)]*)\)/g, (_, name, pattern) => '(?<' + name + '>' + pattern + ')');
    const match = new RegExp('^' + source + '$').exec(path);
    if (match) return {
      status: r.permanent ? 308 : 307,
      location: r.destination.replace(/:([A-Za-z]+)\*?/g, (_, name) => match.groups?.[name] ?? '') + query,
    };
  }
  return null;
}

test('only exact old hostname receives temporary HTML redirect', () => {
  assert.equal(legacyRules.length, 6);
  for (const r of legacyRules) {
    assert.equal(r.permanent, false);
    assert.equal(r.has.length, 1);
    assert.equal(r.has[0].value, '^research-azure-omega\\.vercel\\.app$');
    assert.notEqual(r.source, '/:path*');
  }
  for (const path of ['/', '/laboratory', '/about', '/concepts', '/frameworks', '/ledger', '/methodology', '/projects', '/reference', '/research', '/writing', '/about/cv', '/research/psi', '/laboratory/validation', '/laboratory/validation-pipeline', '/laboratory/temporal-validation', '/concepts/p3-value-for-money', '/ledger/claim-20260610-001', '/writing/sand-as-a-stakeholder']) {
    assert.deepEqual(simulate(legacy, path, '?source=pmi&campaign=2026'), {status:307, location:'https://' + canonical + path + '?source=pmi&campaign=2026'});
  }
});

test('machine endpoints, images and media retain old-host direct service', () => {
  for (const path of ['/reference.json', '/llms.txt', '/robots.txt', '/rss.xml', '/sitemap-index.xml', '/laboratory/validation.json', '/laboratory/temporal-validation.json', '/laboratory/nyc-playground-pairs.json', '/laboratory/scap-fixture.csv', '/social-research-v2.png', '/og.png', '/exhibits/laboratory.svg', '/media/sand-stakeholder-poster.webp', '/_astro/index.css', '/web-analytics.js', '/favicon.ico', '/bruno-chikeka-public-cv.pdf', '/api/health', '/unknown']) {
    assert.equal(simulate(legacy, path), null, path);
  }
});

test('existing www redirect, apex and deployment/preview hosts are unaffected', () => {
  assert.deepEqual(simulate('www.'+canonical, '/', '?source=pmi'), {status:308,location:'https://'+canonical+'/?source=pmi'});
  assert.deepEqual(simulate(canonical, '/sitemap.xml'), {status:308,location:'https://'+canonical+'/sitemap-index.xml'});
  assert.deepEqual(simulate('www.'+canonical, '/laboratory', '?source=pmi'), {status:308,location:'https://'+canonical+'/laboratory?source=pmi'});
  for (const host of [canonical, 'research-git-main-chikekas-projects.vercel.app', 'research-preview-chikekas-projects.vercel.app', legacy+'.example.com', 'prefix-'+legacy]) {
    assert.equal(simulate(host, '/laboratory'), null);
  }
});
