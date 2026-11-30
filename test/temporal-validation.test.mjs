import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {scapCSV,nycJSON} from '../src/data/temporal-fixtures.mjs';
import {parseSCAP,runSCAP,runNYC,derivePairs,temporalSplit,provenance,temporalReport} from '../src/lib/temporal-studies.mjs';
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<=tol,a+' vs '+b);
const hash=s=>createHash('sha256').update(s).digest('hex');
test('frozen fixture byte hashes and source cohort counts match',()=>{
 assert.equal(hash(scapCSV),provenance.scap.fixtureSHA256);
 assert.equal(hash(nycJSON),provenance.nyc.fixtureSHA256);
 assert.equal(parseSCAP(scapCSV).length,304);
 assert.equal(JSON.parse(nycJSON).pairs.length,74);
});
test('SCAP in-domain and full-cohort extrapolation both match independent calculation',()=>{
 const r=runSCAP();assert.equal(r.model.all.n,303);assert.equal(r.model.primary.n,151);assert.equal(r.model.secondary.n,152);
 assert.equal(r.excluded.length,1);assert.equal(r.excluded[0].name,'City of London');assert.equal(r.excluded[0].phase,'Primary');near(r.excluded[0].growth,-11.7391304348);
 near(r.model.all.baseline.mae,347.2442244224);near(r.model.all.model.mae,295.4219602174);near(r.model.all.baseline.wape,1.3291601297);near(r.model.all.model.wape,1.1307980474);near(r.model.all.baseline.bias,265.6006600660);near(r.model.all.model.bias,279.8999705675);
 near(r.model.primary.baseline.mae,502.1655629139);near(r.model.primary.model.mae,296.0841408260);
 near(r.model.secondary.baseline.mae,193.3421052632);near(r.model.secondary.model.mae,294.7641360602);
 assert.equal(r.model.all.wins,173);assert.equal(r.model.primary.wins,125);assert.equal(r.model.secondary.wins,48);assert.equal(r.model.all.ties,0);
 assert.equal(r.fullExtrapolation.all.n,304);near(r.fullExtrapolation.all.baseline.mae,346.1184210526);near(r.fullExtrapolation.all.model.mae,294.5450144100);
});
test('SCAP parser retains quoted location names; invalid or duplicate joins fail closed',()=>{
 const rows=parseSCAP(scapCSV);assert.ok(rows.some(r=>r.name==='Kingston upon Hull, City of'));
 const lines=scapCSV.trimEnd().split(/\r?\n/);assert.throws(()=>parseSCAP(lines.concat(lines[1]).join('\n')),/Duplicate/);
 assert.throws(()=>parseSCAP(lines[0]+'\nE06000001,Primary,Hartlepool,0,7688,7640,9243,9243,30,30,30'),/Nonapplicable/);
});
test('SCAP target capacity does not feed prior-only demand forecasts',()=>{
 const altered=scapCSV.replace('7690,7688,7640,9243,9243,30,30,30','7690,7688,7640,9243,100,30,30,30');
 assert.notEqual(altered,scapCSV);assert.deepEqual(runSCAP(scapCSV).model,runSCAP(altered).model);
});
test('NYC temporal split excludes 31 immature early observations; includes cutoff ties in held out',()=>{
 const d=JSON.parse(nycJSON),r=runNYC(d),p=derivePairs(d),split=temporalSplit(p);
 assert.equal(r.rawCount,533);assert.equal(r.pidCount,215);assert.equal(r.eligible,74);assert.equal(r.cutoff,'2024-04-22');assert.equal(r.earlier,55);assert.equal(r.maturedTrain,24);assert.equal(r.excludedImmature,31);assert.equal(r.holdout,19);
 assert.equal(split.holdout.filter(x=>x.origin===r.cutoff).length,2);
 assert.ok(split.train.every(x=>x.origin<r.cutoff&&x.known<r.cutoff));assert.ok(split.immature.every(x=>x.origin<r.cutoff&&x.known>=r.cutoff));assert.ok(split.holdout.every(x=>x.origin>=r.cutoff));
 assert.deepEqual(r.trainOrigins,['2023-06-21']);
 assert.deepEqual(temporalSplit(p.reverse()).train,split.train);
});
test('NYC exact out-of-time retrospective results and interval tradeoff match independent calculation',()=>{
 const r=runNYC();near(r.quantiles[10],.38095238095);near(r.quantiles[50],.95495495495);near(r.quantiles[80],2.28205128205);near(r.quantiles[90],5.33333333333);
 near(r.comparisons.baseline.mae,2.3517180186);near(r.comparisons.model.mae,2.3984376950);near(r.comparisons.baseline.bias,1.11706605885);near(r.comparisons.model.bias,.56971833373);
 assert.equal(r.comparisons.wins,7);assert.equal(r.intervalHits,19);assert.equal(r.p80Hits,19);near(r.meanIntervalWidth,60.1769727508);
 assert.ok(r.comparisons.model.mae>r.comparisons.baseline.mae);
});
test('known-date ties are excluded from training, and changing holdout outcomes cannot affect frozen thresholds',()=>{
 const d=JSON.parse(nycJSON),r=runNYC(d),p=derivePairs(d);const revised=structuredClone(p);
 const candidate=revised.find(x=>x.origin<r.cutoff&&x.known<r.cutoff);candidate.known=r.cutoff;
 assert.equal(temporalSplit(revised).train.length,23);
 const q=structuredClone(d),h=q.pairs.find(x=>x.origin>=r.cutoff);h.actual=h.forecast;h.known=h.forecast;h.actualMonths=h.planned;
 assert.deepEqual(runNYC(q).quantiles,r.quantiles);
});
test('NYC malformed dates, duplicate IDs and stored duration mismatches reject',()=>{
 const d=JSON.parse(nycJSON),bad=structuredClone(d);bad.pairs[0].origin='2023-02-30';assert.throws(()=>derivePairs(bad),/Gregorian/);
 const dup=structuredClone(d);dup.pairs[1].pid=dup.pairs[0].pid;assert.throws(()=>derivePairs(dup),/Duplicate/);
 const wrong=structuredClone(d);wrong.pairs[0].planned+=1;assert.throws(()=>derivePairs(wrong),/reconcile/);
});
test('temporal report never declares prospective or universal validation',()=>assert.match(temporalReport().status,/no prospective or general predictive certification/));
