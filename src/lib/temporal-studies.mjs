// Two frozen retrospective, time-ordered experiments. Result fields are
// calculated from dated public-input extracts, not hardcoded report values.
import {capitalNeeds} from './capital-needs-model.mjs';
import {empirical} from './completion-model.mjs';
import {scapCSV,nycJSON} from '../data/temporal-fixtures.mjs';
const sum=values=>values.reduce((a,b)=>a+b,0);
const mean=values=>{if(!values.length)throw Error('Empty evaluation cohort');return sum(values)/values.length;};
export const MONTH_DAYS=30.436875;
export const provenance={
 scap:{name:'School capacity, England',publisher:'Department for Education',originRelease:'2025-03-27',outcomeRelease:'2026-03-19',priorObservation:'May 2023',originObservation:'May 2024',targetObservation:'May 2025',sourceOrigin:'https://explore-education-statistics.service.gov.uk/data-catalogue/data-set/9e3f5a9d-335f-4a10-931a-c2f837c0a659',sourceOutcome:'https://explore-education-statistics.service.gov.uk/data-catalogue/data-set/7e6c8c7d-7dc5-4914-bac5-55472c20c939',originRows:6891,outcomeRows:7386,originSourceSHA256:'6a7b11691895d38ba333bf066a40a354f0a2f69686b1a7d04249e9fc6fa3f1df',outcomeSourceSHA256:'4810a8db4d1491baa32420715469cd13fc011666e27d43f433822b4cb09945e3',fixtureSHA256:'482fe56eca436fd06d201fb4aa4b38976256c02fdb91b71f5ebc2dabefc5bc3b',fixtureHref:'/laboratory/scap-fixture.csv'},
 nyc:{name:'NYC playground completion reports',publisher:'NYC Capital Projects Dashboard',source:'https://catalog.data.gov/dataset/capital-projects-dashboard-citywide-schedule-history-and-variance',sourceExtractSHA256:'a228e86b49cad83a909c5582abcd3ba5f0dbd863d4c20ba9f9236fa892e71867',sourceExtractHashBasis:'Compact reserialized selected-column source JSON plus line feed; raw source rows not published here.',fixtureSHA256:'705cedffaab3d51275e56d7b3bd179734fed9f5b75a9d2b13f44038c490e6b22',fixtureHref:'/laboratory/nyc-playground-pairs.json'}
};
const csvFields=['la_code','phase','la_name','prior_pupils','origin_pupils','target_pupils','origin_capacity','target_capacity','prior_count_schools','origin_count_schools','target_count_schools'];
// Strict RFC 4180 subset: quotes containing commas, doubled quotes, CRLF
// supported; this fixture has no newline inside a field.
function cells(line){
 const result=[];let value='',quoted=false,after=false;
 for(let i=0;i<line.length;i++){const c=line[i];if(quoted){if(c==='"'){if(line[i+1]==='"'){value+='"';i++}else{quoted=false;after=true}}else value+=c}
 else if(c===','){result.push(value);value='';after=false}
 else if(c==='"'&&!value&&!after){quoted=true}
 else if(after||c==='"'){throw Error('Invalid quoted CSV field')}
 else value+=c;
 }
 if(quoted)throw Error('Unclosed quoted CSV field');result.push(value);return result;
}
const integer=v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
export function parseSCAP(csv){
 const rows=csv.trimEnd().split(/\r?\n/);
 if(cells(rows.shift()??'').join(',')!==csvFields.join(','))throw Error('Unexpected SCAP columns');
 const seen=new Set();
 return rows.map(line=>{
 const vs=cells(line);if(vs.length!==csvFields.length)throw Error('Unexpected SCAP field count');
 const [code,phase,name,...numbers]=vs;if(!/^E\d{8}$/.test(code)||!['Primary','Secondary'].includes(phase)||!name)throw Error('Invalid stable authority/phase key');
 const key=code+'|'+phase;if(seen.has(key))throw Error('Duplicate SCAP authority and phase');seen.add(key);
 if(numbers.some(v=>!/^\d+$/.test(v)||!integer(Number(v))))throw Error('Invalid SCAP numeric count');
 const [prior,origin,target,originCapacity,targetCapacity,priorSchools,originSchools,targetSchools]=numbers.map(Number);
 if(prior===0||origin===0||target===0)throw Error('Nonapplicable SCAP rows must be excluded during source join');
 return {code,phase,name,prior,origin,target,originCapacity,targetCapacity,priorSchools,originSchools,targetSchools};
 });
}
function stats(rows,a,b,target){
 const errors=key=>rows.map(r=>r[key]-r[target]);const ae=key=>errors(key).map(Math.abs);const total=sum(rows.map(r=>r[target]));if(!(total>0))throw Error('No positive observed total in evaluation cohort');
 return {n:rows.length,baseline:{mae:mean(ae(a)),wape:100*sum(ae(a))/total,bias:mean(errors(a))},model:{mae:mean(ae(b)),wape:100*sum(ae(b))/total,bias:mean(errors(b))},wins:rows.filter(r=>Math.abs(r[b]-r[target])<Math.abs(r[a]-r[target])).length,ties:rows.filter(r=>Math.abs(r[b]-r[target])===Math.abs(r[a]-r[target])).length};
}
function phases(rows,a,b,target){return {all:stats(rows,a,b,target),primary:stats(rows.filter(r=>r.phase==='Primary'),a,b,target),secondary:stats(rows.filter(r=>r.phase==='Secondary'),a,b,target)};}
function demandUsingModel(row,growth){
 const r=capitalNeeds({horizon:1,budget:0,currency:'CU',weights:{severity:100,benefit:0,feasibility:0},services:[{name:row.phase,population:row.origin,growth,rate:1000,capacity:row.originCapacity,loss:0,maxUnits:0,unitCost:1,benefit:0,feasibility:0}]});
 return r.rows[0].demand;
}
export function runSCAP(csv=scapCSV){
 const rows=parseSCAP(csv).map(r=>{
 const growth=100*(r.origin/r.prior-1);
 // Full cohort descriptive extrapolation is deliberately separate from the
 // unchanged calculator's supported range; never silently clamp.
 const extrapolated=r.origin*(1+growth/100);
 const supported=growth>=-10&&growth<=20;
 return {...r,growth,baseline:r.origin,extrapolated,supported,prediction:supported?demandUsingModel(r,growth):null};
 });
 const eligible=rows.filter(r=>r.supported),excluded=rows.filter(r=>!r.supported);
 return {source:provenance.scap,protocol:{eligibleJoin:'Stable local authority code × phase; primary/secondary state-funded school counts, exclude officially nonapplicable z (2 source combinations) before the 304-row matched extract.',domain:'Growth −10% to +20% inclusive, no clipping. Population is May 2024 pupils; rate 1,000 per 1,000; growth from May 2023–May 2024 only, 1 observation-year horizon, origin capacity fixed, no loss, budget zero.',baseline:'Persistence (May 2024 pupil count).',metric:'Bias = forecast minus actual; WAPE = sum absolute error / sum actual × 100; wins = strictly smaller absolute error.',timing:'Origin vintage publicly released 27 March 2025; May 2025 target measured about one month later and released 19 March 2026. The observation-to-observation interval is one year, not a one-year-ahead public forecast.',boundary:'Pupils on roll are a realized enrollment count, not latent unmet demand; school counts and capacity can change. One annual retrospective comparison across correlated authority phases; neither target capacity nor subsequent releases enter predictions. No causal, prioritization, local capacity-gap, or general predictive-validity claim.'},rawMatched:rows.length,officialNonapplicable:2,excluded:excluded.map(r=>({code:r.code,phase:r.phase,name:r.name,growth:r.growth,reason:'Outside supported annual growth range'})),model:phases(eligible,'baseline','prediction','target'),fullExtrapolation:phases(rows,'baseline','extrapolated','target')};
}
const date=s=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))throw Error('Expected ISO date');const d=new Date(s+'T00:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==s)throw Error('Invalid Gregorian date');return d.getTime()/86400000;};
export function derivePairs(dataset){
 if(!Array.isArray(dataset.pairs)||dataset.pairs.length!==dataset.eligible)throw Error('Pair manifest count mismatch');
 if(!integer(dataset.rawCount)||!integer(dataset.pidCount)||Object.values(dataset.excluded).some(v=>!integer(v))||dataset.pidCount!==dataset.eligible+sum(Object.values(dataset.excluded)))throw Error('Source cohort manifest does not reconcile');
 const seen=new Set();
 return dataset.pairs.map(r=>{
 if(typeof r.pid!=='string'||!r.pid||seen.has(r.pid))throw Error('Duplicate or invalid PID');seen.add(r.pid);
 const origin=date(r.origin),known=date(r.known),forecast=date(r.forecast),actual=date(r.actual);
 if(actual<=origin||forecast<=origin||known<actual)throw Error('Invalid chronology');
 const planned=(forecast-origin)/MONTH_DAYS,actualMonths=(actual-origin)/MONTH_DAYS;
 if(planned<.25||planned>240||actualMonths>240)throw Error('Outside completion model duration range');
 if(!Number.isFinite(r.planned)||!Number.isFinite(r.actualMonths)||Math.abs(planned-r.planned)>1e-8||Math.abs(actualMonths-r.actualMonths)>1e-8)throw Error('Stored durations do not reconcile with dates');
 return {pid:r.pid,origin:r.origin,known:r.known,planned,actualMonths,ratio:actualMonths/planned};
 });
}
export function temporalSplit(pairs){
 if(pairs.length<12)throw Error('Insufficient completed observations');
 const sorted=[...pairs].sort((a,b)=>a.origin.localeCompare(b.origin)||a.pid.localeCompare(b.pid));
 const cutoff=sorted[sorted.length-Math.max(3,Math.ceil(sorted.length*.25))].origin;
 const prior=sorted.filter(r=>r.origin<cutoff),holdout=sorted.filter(r=>r.origin>=cutoff);
 // The date of actual outcome is not the date the report was available.
 // Strictly earlier reported-actual proxy is required for frozen training.
 const train=prior.filter(r=>r.known<cutoff),immature=prior.filter(r=>r.known>=cutoff);
 if(train.length<1||holdout.length<1)throw Error('No matured training or holdout after temporal split');
 return {cutoff,prior,holdout,train,immature};
}
export function runNYC(dataset=JSON.parse(nycJSON)){
 const pairs=derivePairs(dataset),{cutoff,prior,holdout,train,immature}=temporalSplit(pairs);
 if(dataset.cutoff!==cutoff)throw Error('Stored cutoff does not match tie-aware split');
 const sorted=train.map(r=>r.ratio).sort((a,b)=>a-b);
 const q=Object.fromEntries([10,50,80,90].map(p=>[p,empirical(sorted,p)]));
 const tested=holdout.map(r=>({...r,baseline:r.planned,median:r.planned*q[50],p10:r.planned*q[10],p80:r.planned*q[80],p90:r.planned*q[90]}));
 const comparisons=stats(tested,'baseline','median','actualMonths');
 return {source:{...provenance.nyc,query:dataset.query,retrieved:dataset.retrieved},protocol:{selection:'Managing agency DPR, project name contains PLAYGROUND, non-null completion dates and Construction forecast or Actual records. For each PID use earliest valid construction forecast after requiring both forecast and actual completion to follow origin; earliest-origin conflicting forecasts are excluded; all actuals must agree; first actual report proxy must be on or after actual completion. Source query selects up to 1,000 ordered rows, returned 533.',dates:'Origin = later of agency data_date and reporting-period month end; known = first actual-report date proxy. Neither is independently verified public availability. Remaining months = UTC date difference / 30.436875.',split:'Latest 25% by origin date; include every cutoff-date tie in holdout. Training includes only earlier origins with actual-report proxy strictly before the cutoff. All matured training origins share 21 June 2023. Freeze nearest-rank ratio quantiles before evaluating holdout; no refitting on outcomes.',baseline:'Agency forecast remaining duration.',metric:'Bias = forecast minus actual; median prediction = planned months × frozen median ratio. P80 hit = actual ≤ P80; central interval = P10 ≤ actual ≤ P90; width = P90 − P10. Wins are strictly smaller absolute errors.',boundary:'Completed-only, convenience sample of one benign recreation project type; unfinished/right-censored projects excluded, uncertain as-of availability, dependencies/correlations between reporting batches possible. This is a retrospective proxy-time comparison of the calculator’s empirical quantile primitive, not the full completion UI holdout function, a prospective trial, or calibrated general predictive certainty.'},rawCount:dataset.rawCount,pidCount:dataset.pidCount,sourceExclusions:dataset.excluded,eligible:pairs.length,cutoff,earlier:prior.length,maturedTrain:train.length,excludedImmature:immature.length,holdout:tested.length,trainOrigins:[...new Set(train.map(r=>r.origin))],quantiles:q,comparisons,p80Hits:tested.filter(r=>r.actualMonths<=r.p80).length,intervalHits:tested.filter(r=>r.actualMonths>=r.p10&&r.actualMonths<=r.p90).length,meanIntervalWidth:mean(tested.map(r=>r.p90-r.p10))};
}
export function temporalReport(){return {schemaVersion:1,studyDate:'2026-11-30',status:'Two limited retrospective temporal experiments; no prospective or general predictive certification',scap:runSCAP(),nyc:runNYC()};}
