import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const source = readFileSync(new URL('../public/web-analytics.js', import.meta.url), 'utf8');
function run(url, opts = {}) {
  const nodes = [];
  const document = {
    querySelector: () => opts.duplicate ? {} : null,
    createElement: (tag) => ({ tag, setAttribute(k, v) { this[k] = v; } }),
    body: { appendChild: (node) => nodes.push(node) },
  };
  runInNewContext(source, { document, window: { location: new URL(url), doNotTrack: opts.windowDnt }, navigator: { doNotTrack: opts.dnt, globalPrivacyControl: opts.gpc } });
  return nodes;
}
test('loads the official manual beacon only on the HTTPS research origin', () => {
  for (const path of ['/', '/laboratory', '/concepts/consent-horizon', '/writing/sample', '/ledger/record']) {
    const [node] = run('https://brunochikeka.com' + path);
    assert.equal(node.tag, 'script');
    assert.equal(node.type, 'module');
    assert.equal(node.src, 'https://static.cloudflareinsights.com/beacon.min.js');
    assert.deepEqual(JSON.parse(node['data-cf-beacon']), { token: '4ab501027c194a8495af2ab024175231', spa: false });
  }
});
test('no beacon on other origins, non-public paths, queries or fragments', () => {
  for (const url of [
    'https://research-azure-omega.vercel.app/', 'https://www.brunochikeka.com/',
    'https://preview.brunochikeka.com/', 'http://brunochikeka.com/',
    'https://brunochikeka.com.example.com/', 'https://brunochikeka.com/admin',
    'https://brunochikeka.com/writing/private/article', 'https://brunochikeka.com/laboratory?input=test',
    'https://brunochikeka.com/ledger#selected', 'https://brunochikeka.com/404'
  ]) assert.deepEqual(run(url), []);
});
test('respects explicit browser privacy signals and avoids duplicate initialization', () => {
  for (const opts of [{ dnt: '1' }, { windowDnt: '1' }, { gpc: true }, { duplicate: true }]) {
    assert.deepEqual(run('https://brunochikeka.com/', opts), []);
  }
});
