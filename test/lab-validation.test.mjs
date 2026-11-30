import test from 'node:test';
import assert from 'node:assert/strict';
import {fixtures,tools} from '../src/data/lab-validation.mjs';
import {evaluateFixture,validationReport} from '../src/lib/lab-validation.mjs';
import {economicFromPresentValues,discountValue,comparePresentCosts} from '../src/lib/evidence-arithmetic.mjs';

test('every evidence fixture is uniquely keyed and has explicit source, basis, boundaries, expected values and tolerances',()=>{
 assert.equal(new Set(fixtures.map(c=>c.id)).size,fixtures.length);
 assert.equal(tools.length,7);
 for(const f of fixtures){
  assert.ok(tools.some(t=>t.id===f.tool));
  assert.match(f.source.url,/^https:\/\//);
  for(const field of [f.source.publisher,f.source.locator,f.basis,f.interpretation,f.boundary])assert.ok(field.length>8);
  assert.ok(f.expected.length>0);
  assert.equal(new Set(f.expected.map(e=>e.key)).size,f.expected.length);
  for(const e of f.expected){assert.ok(Number.isFinite(e.value));assert.ok(Number.isFinite(e.tolerance)&&e.tolerance>=0);assert.ok(e.unit.length>0)}
 }
});
for(const f of fixtures)test('published/declared benchmark: '+f.id,()=>{
 const r=evaluateFixture(f);
 for(const c of r.checks)assert.ok(c.pass,c.label+': computed '+c.calculated+', expected '+c.value+' ± '+c.tolerance);
});
test('context-only duration sample do not create predictive evidence',()=>{
 const r=validationReport();
 assert.equal(r.tools.find(t=>t.id==='completion').strongest,'pending');
 assert.ok(r.tools.every(t=>t.strongest!=='predictive'));
 assert.equal(r.tools.find(t=>t.id==='schedule').strongest,'arithmetic');
 assert.equal(r.tools.find(t=>t.id==='employment').strongest,'arithmetic');
 assert.equal(r.tools.filter(t=>t.strongest==='retrospective').length,4);
});
test('present-value input is not discounted again; dated flows support pre-base years and signed terminal residual',()=>{
 assert.deepEqual(economicFromPresentValues(561.3,273.1),{pvBenefit:561.3,pvCost:273.1,npv:561.3-273.1,bcr:561.3/273.1});
 assert.ok(Math.abs(discountValue(100,.1,-1)-110)<1e-9);
 assert.ok(discountValue(-22.6,.12,20)<0);
 assert.equal(comparePresentCosts(6656,5720).gap,936);
 assert.equal(comparePresentCosts(0,1).pct,null);
});
test('a perturbed fixture must fail, rather than merely report the matching source number',()=>{
 const f=structuredClone(fixtures.find(f=>f.id==='m1-economic-2017'));
 f.inputs.comparisons[0].cost=500;
 assert.equal(evaluateFixture(f).checks[0].pass,false);
});
