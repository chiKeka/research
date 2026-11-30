import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  classify,
  counts,
  outcomeBinary,
  scoredClaims,
  brierContribution,
  brierScore,
  confidenceBuckets,
  groupCount,
  horizonByMonth,
  attribution, outcomeValue, recordStatus, frameLabel,
} from '../src/lib/ledger-stats.mjs';

const fixtures = [
  { id: 'a', status: 'open', confidence: 0.6, committed_by: 'twin', frame: 'in', resolve_by: '2026-09-30' },
  { id: 'b', status: 'resolved', confidence: 0.8, committed_by: 'twin', resolution: { outcome: 'confirmed' } },
  { id: 'c', status: 'resolved', confidence: 0.3, committed_by: 'bruno', resolution: { outcome: 'refuted' } },
  // resolved but invalid → excluded from live + scoring:
  { id: 'd', status: 'resolved', confidence: 0.9, committed_by: 'twin', validity: { status: 'invalid' }, resolution: { outcome: 'confirmed' } },
  // withdrawn → excluded:
  { id: 'e', status: 'open', confidence: 0.5, committed_by: 'twin', withdrawal: { reason: 'x' } },
  // open with unknown outcome shape:
  { id: 'f', status: 'open', confidence: 0.95, committed_by: 'twin', frame: 'out', resolve_by: '2026-12-01' },
];

test('classify separates live/open/resolved/invalid/withdrawn', () => {
  const c = classify(fixtures);
  assert.deepEqual(c.open.map((x) => x.id), ['a', 'f']);
  assert.deepEqual(c.resolved.map((x) => x.id), ['b', 'c']);
  assert.deepEqual(c.invalid.map((x) => x.id), ['d']);
  assert.deepEqual(c.withdrawn.map((x) => x.id), ['e']);
});

test('counts excludes invalid+withdrawn from open/resolved', () => {
  assert.deepEqual(counts(fixtures), { open: 2, resolved: 2, invalid: 1, withdrawn: 1 });
});

test('outcomeBinary maps confirmed→1, refuted→0, unknown→null', () => {
  assert.equal(outcomeBinary({ resolution: { outcome: 'confirmed' } }), 1);
  assert.equal(outcomeBinary({ resolution: { outcome: 'REFUTED' } }), 0);
  assert.equal(outcomeBinary({ resolution: { outcome: 'pending' } }), null);
  assert.equal(outcomeBinary({}), null);
});

test('scoredClaims = resolved, valid, with known outcome', () => {
  assert.deepEqual(scoredClaims(fixtures).map((x) => x.id), ['b', 'c']);
});

test('brierContribution and mean Brier', () => {
  assert.ok(Math.abs(brierContribution(fixtures[1]) - 0.04) < 1e-9); // (0.8-1)^2
  assert.ok(Math.abs(brierContribution(fixtures[2]) - 0.09) < 1e-9); // (0.3-0)^2
  const b = brierScore(fixtures);
  assert.equal(b.n, 2);
  assert.ok(Math.abs(b.mean - 0.065) < 1e-9);
});

test('brierScore on empty/unscored set returns null mean', () => {
  assert.deepEqual(brierScore([]), { n: 0, mean: null });
  assert.deepEqual(brierScore([{ status: 'open', confidence: 0.5 }]), { n: 0, mean: null });
});

test('confidenceBuckets places values into 10-pt buckets', () => {
  const b = confidenceBuckets([{ confidence: 0.0 }, { confidence: 0.65 }, { confidence: 1.0 }]);
  assert.equal(b[0].n, 1); // 0%
  assert.equal(b[6].n, 1); // 60–70
  assert.equal(b[9].n, 1); // 100% clamps into last bucket
  assert.equal(b.length, 10);
});

test('groupCount tallies a categorical field', () => {
  assert.deepEqual(groupCount(fixtures, 'committed_by'), { twin: 5, bruno: 1 });
});

test('horizonByMonth groups open resolve_by months sorted', () => {
  assert.deepEqual(horizonByMonth(classify(fixtures).open), [
    { month: '2026-09', n: 1 },
    { month: '2026-12', n: 1 },
  ]);
});

test('attribution reads committed_by (the bug fix), unknown stays unknown', () => {
  assert.equal(attribution({ committed_by: 'bruno' }), 'bruno');
  assert.equal(attribution({ committed_by: 'twin' }), 'twin');
  // The old code keyed on confidence_source==='bruno-stated'; ensure that no
  // longer drives attribution:
  assert.equal(attribution({ committed_by: 'bruno', confidence_source: 'twin-estimated' }), 'bruno');
  assert.equal(attribution({}), 'unknown');
});

test('canonical partial score, unresolvable and withdrawn status, frame semantics', () => {
  const partial = {status:'resolved', confidence:0.2,resolution:{outcome:'partial'}};
  assert.equal(outcomeValue(partial),0.5);
  assert.equal(recordStatus(partial),'partial');
  assert.equal(brierContribution(partial),0.09);
  assert.equal(recordStatus({status:'unresolvable'}),'unresolvable');
  assert.equal(recordStatus({status:'withdrawn'}),'withdrawn');
  assert.equal(recordStatus({status:'resolved'}),'unscored');
  assert.equal(brierContribution({...partial,status:'open'}),null);
  assert.equal(brierContribution({...partial,validity:{status:'invalid'}}),null);
  assert.equal(frameLabel({frame:'in'}),'Worldview');
  assert.equal(frameLabel({frame:'out'}),'World');
});

test('public snapshot scoring and attribution agree with canonical aggregates', async () => {
  const { readFileSync } = await import('node:fs');
  const snapshot = JSON.parse(readFileSync(new URL('../src/data/ledger.json',import.meta.url),'utf8'));
  const claims = snapshot.claims;
  const count = key => claims.filter(c => recordStatus(c) === key).length;
  assert.equal(count('open'),classify(claims).open.length);
  assert.equal(count('unresolvable'),classify(claims).unresolvable.length);
  assert.equal(Number(brierScore(claims).mean.toFixed(4)), snapshot.stats.brier);
  for (const who of ['twin','bruno']) {
    const b = brierScore(claims.filter(c => attribution(c) === who));
    assert.equal(b.n,snapshot.stats.committers[who].n);
    assert.equal(b.mean === null ? null : Number(b.mean.toFixed(4)),snapshot.stats.committers[who].brier);
  }
});
