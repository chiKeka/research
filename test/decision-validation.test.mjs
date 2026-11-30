import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {VERSION,DFE,PUB,TITLE,ORIGINAL_HASH,INPUT_HASH,SCAP_COLUMNS,NONAPPLICABLE,sha,parseCSV,parseInputs,freezeFromInputs,verifyFreeze,loadModelHash,findDataset,crosscheckDataset,discoverSCAP,selectSCAP,stableCohort,evaluateTarget,nextInputs,serializeInputs,GateError,boundedFetch} from '../scripts/lib/decision-validation.mjs';
import {aggregateNYC} from '../scripts/lib/nyc-validation-probe.mjs';
import {loadBaseline,loadAdmittedCycle,execute,verifyReferenceLock,REFERENCE_FILES} from '../scripts/run-decision-validation.mjs';
const historic=JSON.parse(readFileSync(new URL('../validation/scap-2026-freeze.json',import.meta.url)));
const baselineLoader=()=>loadAdmittedCycle({targetYear:2026,freezeSHA256:historic.integritySHA256,admission:'retrospective-prepublication',admittedAtUTC:null});
const {freeze,bytes}=baselineLoader();
const near=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<=tol,a+' vs '+b);
const clone=structuredClone;
const pub={id:PUB,slug:'school-capacity',title:'School capacity',latestRelease:{slug:'2025-26'},nextReleaseDate:{year:2027,month:3}};
const description='Number of school places (which includes sixth form places and excludes nursery places) as at 1 May 2026. Pupils on roll from the May 2026 school census.';
const id='f4e67b00-a100-4a9a-a1cd-072a75ee1def',fileId='f4e67b00-a100-4a9a-a1cd-072a75ee1dea',releaseId='f4e67b00-a100-4a9a-a1cd-072a75ee1deb',published='2027-03-19T09:30:00Z';
const schoolName=k=>k===NONAPPLICABLE[0]?'Isles of Scilly':'City of London';
function sourceRow(period,code,phase,name,pupils,capacity){
 const values={time_period:period,time_identifier:'Academic year',geographic_level:'Local authority',country_code:'E92000001',country_name:'England',new_la_code:code,la_name:name,education_phase:phase,school_places:capacity,pupils_on_roll_count:pupils,school_count:1};
 const csv=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
 return SCAP_COLUMNS.map(c=>csv(values[c])).join(',');
}
// Deliberately synthetic future input, generated only for tests, never published
// as observed data or reused for real forecast evaluation.
function synthetic({omit=false,duplicate=false,rename=false,add=false,zMismatch=false,old=false}={}){
 const rows=freeze.rows.flatMap(r=>[sourceRow('202425',r.code,r.phase,r.name,r.origin,r.capacity),sourceRow(old?'202425':'202526',r.code,r.phase,rename&&r===freeze.rows[0]?'Changed authority':r.name,r.origin+1,r.capacity)]);
 for(const k of NONAPPLICABLE){const [c,p]=k.split('|');rows.push(sourceRow('202425',c,p,schoolName(k),'z','z'),sourceRow('202526',c,p,schoolName(k),zMismatch?1:'z','z'))}
 if(omit)rows.splice(1,1);if(duplicate)rows.push(rows[1]);if(add)rows.push(sourceRow('202526','E00000001','Primary','New authority',123,123));
 const raw=Buffer.from(SCAP_COLUMNS.join(',')+'\n'+rows.join('\n')+'\n'),a={slug:'2025-26',published,dataSetId:id,dataFileId:fileId,releaseVersionId:releaseId,rawRows:rows.length,description,rawSHA256:sha(raw),csvURL:DFE+'/data-catalogue/data-set/'+id+'/csv'};
 return {status:'source_discovered',source:a,raw};
}
const html=p=>Buffer.from('<html><script id="__NEXT_DATA__" type="application/json">'+JSON.stringify({props:{pageProps:p}})+'</script></html>');
function pages(rows){
 const meta={numDataFileRows:rows,geographicLevels:['Local authority','National','Regional'],indicators:['Number of school places','Number of pupils on roll']};
 const release={id:releaseId,slug:'2025-26',title:'Academic year 2025/26',type:'OfficialStatistics',published,publication:{id:PUB}};
 return {latest:{publicationSummary:pub},explore:{publicationSummary:pub,releaseVersionSummary:{...release,publishingOrganisations:[{title:'Department for Education'}]},dataContent:{dataSets:[{title:TITLE,dataSetFileId:id,fileId,summary:description,meta:{...meta,timePeriodRange:{end:'2025/26'}}}]}},catalog:{publicationSummary:pub,dataSetFile:{id,title:TITLE,summary:description,release:{...release,isSuperseded:false},file:{id:fileId,meta:{...meta,timePeriodRange:{to:'2025/26'}},dataCsvPreview:{headers:SCAP_COLUMNS}}}}};
}
test('immutable 2026 source and baseline identity, full cohort and calculations',()=>{
 assert.equal(sha(bytes),INPUT_HASH);assert.equal(freeze.source.rawSHA256,ORIGINAL_HASH);assert.equal(freeze.classification,'retrospective-prepublication');assert.equal(freeze.targetDate,'2026-05-01');assert.equal(freeze.frozenAt,'2026-11-30');assert.equal(freeze.eligible,304);
 assert.equal(freeze.rows.filter(r=>r.phase==='Primary').length,152);assert.equal(freeze.rows.filter(r=>r.phase==='Secondary').length,152);
 assert.ok(freeze.rows.every(r=>r.growth>=-10&&r.growth<=20));
 for(const r of freeze.rows){near(r.prediction,r.origin*r.origin/r.prior);assert.equal(r.baseline,r.origin);near(r.forecastGap,Math.max(0,r.prediction-r.capacity));assert.ok(!('observed' in r))}
 assert.equal(verifyFreeze(freeze,bytes,loadModelHash()),true);
 const active=loadBaseline();assert.equal(active.freeze.integritySHA256,active.admission.freezeSHA256);assert.equal(active.freeze.targetDate,active.admission.targetYear+'-05-01');
});
test('tampered freeze, changed model hash, changed input bytes fail closed',()=>{
 const f=clone(freeze);f.rows[0].prediction+=1;assert.throws(()=>verifyFreeze(f,bytes,loadModelHash()),/integrity/);
 assert.throws(()=>verifyFreeze(freeze,bytes,'0'.repeat(64)),/Model code hash changed/);
 assert.throws(()=>verifyFreeze(freeze,Buffer.concat([bytes,Buffer.from('x')]),loadModelHash()),/input hash/);
});
test('CSV parser preserves quoted names and rejects changed header/ambiguous rows',()=>{
 assert.deepEqual(parseCSV('a,b\r\n"x,y","hello ""world"""\r\n',['a','b']),[{a:'x,y',b:'hello "world"'}]);
 assert.throws(()=>parseCSV('x,b\n1,2',['a','b']),/schema changed/);
 assert.throws(()=>parseCSV('a,b\n"x"oops,2',['a','b']),/quoting/);
 assert.ok(parseInputs(bytes).some(r=>r.name==='Kingston upon Hull, City of'));
});
test('official exact dataset title, publication, definition/vintage, schema are crosschecked',()=>{
 const m=pages(612);const a=findDataset(m.explore,'2025-26');assert.equal(a.dataSetId,id);assert.equal(crosscheckDataset(m.catalog,a),true);
 const ambiguous=clone(m.explore);ambiguous.dataContent.dataSets.push(ambiguous.dataContent.dataSets[0]);assert.throws(()=>findDataset(ambiguous,'2025-26'),/ambiguous/);
 const wrong=clone(m.explore);wrong.dataContent.dataSets[0].summary='January school census';assert.throws(()=>findDataset(wrong,'2025-26'),/definition/);
 const old=clone(m.catalog);old.dataSetFile.release.isSuperseded=true;assert.throws(()=>crosscheckDataset(old,a),/metadata/);
 const diff=clone(m.catalog);diff.dataSetFile.file.dataCsvPreview.headers=['x'];assert.throws(()=>crosscheckDataset(diff,a),/schema/);
});
test('unchanged official release returns awaiting without requesting outcomes',async()=>{
 let n=0;const r=await discoverSCAP('2025-26',{get:async u=>{n++;assert.equal(u,DFE+'/find-statistics/school-capacity');return {status:200,body:html({publicationSummary:{...pub,latestRelease:{slug:'2024-25'}}})}}});
 assert.equal(n,1);assert.equal(r.status,'awaiting_official_release');assert.equal(r.metrics,null);
});
test('advanced official index but missing exact source route requires admission, no guesses',async()=>{
 const r=await discoverSCAP('2025-26',{get:async u=>u.endsWith('/explore')?{status:404,body:null}:{status:200,body:html({publicationSummary:pub})}});
 assert.equal(r.status,'requires_source_admission');assert.equal(r.metrics,null);
});
test('new source ID resolved solely from exact structured official release and catalogue',async()=>{
 const input=synthetic(),m=pages(input.source.rawRows),visited=[];
 const r=await discoverSCAP('2025-26',{get:async u=>{visited.push(u);if(u===DFE+'/find-statistics/school-capacity')return {body:html(m.latest)};if(u.endsWith('/explore'))return {body:html(m.explore)};if(u.endsWith('/csv'))return {body:input.raw,url:u};return {body:html(m.catalog)}}});
 assert.equal(r.status,'source_discovered');assert.equal(r.source.dataSetId,id);assert.equal(r.source.rawSHA256,sha(input.raw));assert.deepEqual(visited,[DFE+'/find-statistics/school-capacity',DFE+'/find-statistics/school-capacity/2025-26/explore',DFE+'/data-catalogue/data-set/'+id,DFE+'/data-catalogue/data-set/'+id+'/csv']);
});
test('same source candidate evaluation deterministic and aggregate, no target tuning',()=>{
 const r=synthetic(),a=evaluateTarget(freeze,r.source,r.raw),b=evaluateTarget(freeze,r.source,r.raw);
 assert.deepEqual(a,b);assert.equal(a.eligible,304);assert.equal(a.status,'candidate-evaluated-review-required');
 near(a.enrollment.all.baseline.mae,1);near(a.enrollment.all.baseline.bias,-1);
 near(a.enrollment.all.model.mae,freeze.rows.reduce((s,x)=>s+Math.abs(x.prediction-(x.origin+1)),0)/304);
 assert.equal(a.enrollment.primary.n,152);assert.equal(a.enrollment.secondary.n,152);assert.ok(!('rows' in a));
 assert.equal(freeze.eligible,304);
});
test('source reuse, stale release, content alteration, boundary shifts, duplicate and missing outcomes fail closed',()=>{
 const r=synthetic();
 assert.throws(()=>evaluateTarget(freeze,{...r.source,published:'2026-10-01T00:00:00Z'},r.raw),/untouched/);
 assert.throws(()=>evaluateTarget(freeze,{...r.source,dataSetId:freeze.source.dataSetId},r.raw),/distinct/);
 assert.throws(()=>evaluateTarget(freeze,{...r.source,rawSHA256:'0'.repeat(64)},r.raw),/SHA mismatch/);
 for(const mod of [{omit:true},{duplicate:true},{rename:true},{add:true},{zMismatch:true},{old:true}]){
  const v=synthetic(mod);assert.throws(()=>evaluateTarget(freeze,v.source,v.raw),GateError);
 }
});
test('future candidate timestamp must precede measurement, and source input remains target-free',()=>{
 const r=synthetic(),inputs=nextInputs(freeze,r.source,r.raw),csv=serializeInputs(inputs);
 const opts={source:r.source,inputHash:sha(csv),modelHash:loadModelHash(),frozenAt:'2027-03-20',frozenAtUTC:'2027-03-20T10:00:00Z',targetDate:'2027-05-01',priorPeriod:'202425',originPeriod:'202526',targetPeriod:'202627',classification:'prospective-candidate'};
 const next=freezeFromInputs(inputs,opts);assert.equal(next.eligible,304);assert.equal(next.frozenAtUTC,opts.frozenAtUTC);assert.equal(verifyFreeze(next,Buffer.from(csv),loadModelHash()),true);
 assert.throws(()=>freezeFromInputs(inputs,{...opts,frozenAt:'2027-05-01',frozenAtUTC:'2027-05-01T10:00:00Z'}),/prospective/);
 assert.throws(()=>freezeFromInputs(inputs,{...opts,frozenAtUTC:null}),/timestamp/);
});
test('offline replay cannot fetch; live failures withhold metrics; later source candidate remains review-only',async()=>{
 const bad=async()=>{throw Error('should not be called')};
 const offline=await execute({mode:'offline',discover:bad,probe:bad,baselineLoader});assert.equal(offline.report.referenceReplay.phase1.matched,47);assert.equal(offline.report.scap.metrics,null);assert.equal(offline.next,null);
 const failed=await execute({mode:'live',discover:bad,probe:bad,baselineLoader});assert.equal(failed.report.scap.status,'held_review_required');assert.equal(failed.report.nyc.status,'held_review_required');assert.equal(failed.next,null);
 const valid=synthetic(),probe=async()=>({status:'source-observed-review-required',accuracyMetrics:null});
 const before=await execute({mode:'live',now:new Date('2027-03-20T10:00:00Z'),discover:async()=>valid,probe,baselineLoader});assert.equal(before.report.scap.status,'candidate-evaluated-review-required');assert.equal(before.report.nextFreeze.status,'candidate-review-admission-required-before-target');assert.ok(before.next);assert.equal(before.next.year,2027);
 const late=await execute({mode:'live',now:new Date('2027-05-01T10:00:00Z'),discover:async()=>valid,probe,baselineLoader});assert.equal(late.report.nextFreeze.status,'measurement_date_reached_no_prospective_candidate');assert.equal(late.next,null);
});
test('NYC drift probe returns aggregate counts only; no raw records or identifiers, timestamps, new metrics',()=>{
 const base={reporting_period:'202305',data_date:'2023-06-21T00:00:00.000',completion_date:'2023-09-01T00:00:00.000',completion_date_type:'Forecast',current_phase:'Construction'};
 const rows=[{pid:'900001',...base},{pid:'900001',reporting_period:'202309',data_date:'2024-02-23T00:00:00.000',completion_date:'2023-10-01T00:00:00.000',completion_date_type:'Actual',current_phase:'Close-out'},{pid:'900002',...base}];
 const r=aggregateNYC(rows),serial=JSON.stringify(r);assert.equal(r.eligibleCompletedCount,1);assert.equal(r.excludedCounts.noForecastOrActual,1);assert.equal(r.accuracyMetrics,null);assert.ok(!serial.includes('900001')&&!serial.includes('900002')&&!serial.includes('2023-09-01T'));
 assert.throws(()=>aggregateNYC(Array.from({length:1000},()=>rows[0])),/limit/);
 assert.throws(()=>aggregateNYC([{...rows[0],completion_date:'broken'}]),/date/);
});
test('bounded source transport rejects unsafe origins, cross-origin redirects, byte excess and 500 response',async()=>{
 await assert.rejects(boundedFetch('https://example.com'),/allowlisted/);
 await assert.rejects(boundedFetch(DFE+'/x',{fetchImpl:async()=>new Response('',{status:302,headers:{location:'https://example.com/'}})}),/Cross-origin/);
 await assert.rejects(boundedFetch(DFE+'/x',{fetchImpl:async()=>new Response('123456789'),maxBytes:3}),/byte limit/);
 await assert.rejects(boundedFetch(DFE+'/x',{fetchImpl:async()=>new Response('',{status:500})}),/HTTP 500/);
 const csv=DFE+'/data-catalogue/data-set/'+id+'/csv',content='https://content.explore-education-statistics.service.gov.uk/api/data-set-files/'+id+'/download';
 const r=await boundedFetch(csv,{fetchImpl:async u=>u.href===csv?new Response('',{status:307,headers:{location:content}}):new Response('a,b')});assert.equal(r.body.toString(),'a,b');
 await assert.rejects(boundedFetch(csv,{fetchImpl:async()=>new Response('',{status:307,headers:{location:content+'?key=invalid'}})}),/Cross-origin/);
});
test('workflow is scheduled standard public runner, immutable action pins, bounded, no repo/deploy writes or caches',()=>{
 const s=readFileSync(new URL('../.github/workflows/decision-validation.yml',import.meta.url),'utf8');
 assert.match(s,/cron: '20 14 1 \* \*'/);assert.match(s,/cron: '35 14 \* 3 1'/);assert.match(s,/push:\s*branches: \[main\]\s*paths:/);assert.match(s,/contents: read/);assert.match(s,/runs-on: ubuntu-latest/);assert.match(s,/persist-credentials: false/);assert.match(s,/package-manager-cache: false/);assert.match(s,/timeout-minutes: 8/);assert.match(s,/retention-days: 7/);
 assert.equal((s.match(/uses: actions\/[a-z-]+@[0-9a-f]{40}/g)||[]).length,3);
 assert.ok(!/git push|vercel deploy|contents: write|pull-requests: write|secrets\./.test(s));
});

test('reference lock covers all seven models and exact reference implementations; drift fails closed',()=>{
 const lock=JSON.parse(readFileSync(new URL('../validation/reference-lock.json',import.meta.url)));
 const result=verifyReferenceLock(lock);assert.equal(result.fileCount,REFERENCE_FILES.length);assert.equal(REFERENCE_FILES.filter(f=>f.endsWith('-model.mjs')).length,7);
 const missing=clone(lock);delete missing.files['src/lib/completion-model.mjs'];assert.throws(()=>verifyReferenceLock(missing),/coverage/);
 const extra=clone(lock);extra.files['fake.mjs']='0'.repeat(64);assert.throws(()=>verifyReferenceLock(extra),/coverage/);
 for(const file of REFERENCE_FILES){const drift=clone(lock);drift.files[file]='0'.repeat(64);assert.throws(()=>verifyReferenceLock(drift),/Reference version drift/)}
});
test('NYC rejects a premature first actual report even if a later report agrees, and invalid dates fail closed',()=>{
 const forecast={pid:'900001',reporting_period:'202305',data_date:'2023-06-21T00:00:00.000',completion_date:'2023-09-01T00:00:00.000',completion_date_type:'Forecast',current_phase:'Construction'};
 const actual={...forecast,reporting_period:'202309',data_date:'2023-09-30T00:00:00.000',completion_date:'2023-10-01T00:00:00.000',completion_date_type:'Actual'};
 const later={...actual,data_date:'2024-02-23T00:00:00.000'};
 const r=aggregateNYC([forecast,actual,later]);assert.equal(r.eligibleCompletedCount,0);assert.equal(r.excludedCounts.actualUnavailable,1);
 assert.equal(aggregateNYC([forecast,later]).eligibleCompletedCount,1);
 assert.throws(()=>aggregateNYC([forecast,{...actual,data_date:'2023-02-30T00:00:00.000'},later]),/date invalid/);
});
