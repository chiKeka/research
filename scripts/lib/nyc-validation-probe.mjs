// Read-only, bounded source drift check. Unfinished source rows are ephemeral;
// no row, project, origin, report or completion identifier is returned.
import {nycJSON} from '../../src/data/temporal-fixtures.mjs';
import {boundedFetch,sha,GateError} from './decision-validation.mjs';
const frozen=JSON.parse(nycJSON);
const DAY=86400000,MONTH=30.436875;
const check=(c,m)=>{if(!c)throw new GateError(m);};
const date=s=>{check(typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(s),'NYC date schema changed');const t=s.slice(0,10),d=new Date(t+'T00:00:00Z');check(Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===t,'NYC date invalid');return d.getTime()/DAY};
const proxy=r=>{
 check(typeof r.reporting_period==='string'&&/^20\d{2}(0[1-9]|1[012])$/.test(r.reporting_period),'NYC reporting period changed');
 const y=+r.reporting_period.slice(0,4),m=+r.reporting_period.slice(4);
 return Math.max(date(r.data_date),Date.UTC(y,m,0)/DAY);
};
export function aggregateNYC(rows){
 check(Array.isArray(rows)&&rows.length>0&&rows.length<1000,'NYC source empty or query limit reached');
 const groups=new Map();
 for(const r of rows){
 check(r&&typeof r==='object'&&typeof r.pid==='string'&&/^\d+$/.test(r.pid)&&['Actual','Forecast'].includes(r.completion_date_type),'NYC source row schema changed');
 check(r.completion_date_type==='Actual'||r.current_phase==='Construction','NYC unsupported forecast phase');
 date(r.completion_date);proxy(r);
 if(!groups.has(r.pid))groups.set(r.pid,[]);groups.get(r.pid).push(r);
 }
 const counts={noForecastOrActual:0,conflictingActual:0,noValidOrigin:0,ambiguousForecast:0,outOfRange:0,actualUnavailable:0};const eligible=new Set();
 for(const [pid,records] of groups){
 const as=records.filter(r=>r.completion_date_type==='Actual'),fs=records.filter(r=>r.completion_date_type==='Forecast'&&r.current_phase==='Construction');
 if(!as.length||!fs.length){counts.noForecastOrActual++;continue}
 const actuals=new Set(as.map(r=>date(r.completion_date)));if(actuals.size!==1){counts.conflictingActual++;continue}
 const actual=[...actuals][0],firstActualReport=Math.min(...as.map(proxy));
 // A premature first Actual report cannot be repaired by a later report.
 if(firstActualReport<actual){counts.actualUnavailable++;continue}
 const valid=fs.map(r=>({origin:proxy(r),forecast:date(r.completion_date)})).filter(r=>r.origin<actual&&r.origin<r.forecast);
 if(!valid.length){counts.noValidOrigin++;continue}
 const origin=Math.min(...valid.map(r=>r.origin)),forecasts=new Set(valid.filter(r=>r.origin===origin).map(r=>r.forecast));
 if(forecasts.size!==1){counts.ambiguousForecast++;continue}
 const p=([...forecasts][0]-origin)/MONTH,a=(actual-origin)/MONTH;
 if(p<.25||p>240||a<0||a>240){counts.outOfRange++;continue}
 eligible.add(pid);
 }
 const old=new Set(frozen.pairs.map(r=>r.pid)),overlap=[...eligible].filter(id=>old.has(id)).length;
 const rawSHA256=sha(JSON.stringify(rows)+'\n');
 return {status:'source-observed-review-required',source:'NYC Open Data 95tx-snak',sourceQuery:frozen.query,sourceExtractSHA256:rawSHA256,sourceHashBasis:'Compact reserialized selected-column JSON plus LF',rowCount:rows.length,distinctProjectCount:groups.size,eligibleCompletedCount:eligible.size,excludedCounts:counts,overlapWithFrozenCompletedCohort:overlap,previousFrozenCompletedCount:old.size,changed:rawSHA256!=='a228e86b49cad83a909c5582abcd3ba5f0dbd863d4c20ba9f9236fa892e71867',accuracyMetrics:null,boundary:'Source drift check only. No new cohort forecast/admission. Earlier agency report-date proxies do not certify information-time availability. Completed-only sample, no active project identifiers, dates, names or source rows emitted.'};
}
export async function probeNYC({get=boundedFetch}={}){
 const source=await get(frozen.query,{maxBytes:2_000_000});return aggregateNYC(JSON.parse(source.body.toString('utf8')));
}
