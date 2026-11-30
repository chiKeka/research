// Independent educational reference-class duration-ratio method with fixed chronological holdout.
export const SYNTHETIC_CSV='planned_remaining_months,actual_remaining_months\n12,12\n8,9\n10,9\n15,18\n16,21.6\n12,13\n20,21\n10,14.2\n11,13\n15,14.25\n18,23.4\n14,16.1\n10,16.2\n12,15\n8,8.16\n10,11\n16,20.48\n12,18\n20,19\n8,14';
export const DEFAULT_COMPLETION={baseline:12,asOf:'2026-11',percentile:80,mode:'synthetic',source:'Independent fictional example',comparable:false,csv:SYNTHETIC_CSV};
const number=(v,min,max,int=false)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max&&(!int||Number.isInteger(v));
export function parseHistory(csv){
 if(typeof csv!=='string'||csv.length>24000)throw RangeError('Use a two-column CSV of up to 200 observations.');
 const lines=csv.replace(/^\uFEFF/,'').trim().split(/\r?\n/).filter(s=>s.trim().length);
 if(lines[0]?.trim().toLowerCase()==='planned_remaining_months,actual_remaining_months')lines.shift();
 if(lines.length<12||lines.length>200)throw RangeError('Use 12–200 completed, comparable observations (oldest first).');
 return lines.map((line,i)=>{
  const parts=line.split(',').map(s=>s.trim());
  if(parts.length!==2||parts.some(s=>!/^\d+(?:\.\d+)?$/.test(s)))throw RangeError('History row '+(i+1)+' must be two nonnegative decimal month values.');
  const [planned,actual]=parts.map(Number);
  if(!number(planned,.25,240)||!number(actual,0,240))throw RangeError('History row '+(i+1)+': planned remaining 0.25–240 months; actual remaining 0–240 months.');
  return {index:i+1,planned,actual,ratio:actual/planned};
 });
}
// Nearest-rank empirical quantile; neither a parametric confidence interval nor a calibrated probability.
export function empirical(sorted,p){
 if(!sorted.length||!number(p,0,100))throw RangeError('Invalid percentile.');
 return sorted[Math.max(0,Math.ceil(p/100*sorted.length)-1)];
}
export function approximateMonth(asOf,duration){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(asOf)||!Number.isFinite(duration)||duration<0)throw RangeError('Invalid calendar assumptions.');
 const [y,m]=asOf.split('-').map(Number),k=y*12+m-1+Math.round(duration);
 const year=Math.floor(k/12),month=k%12+1;
 return year>9999?'Beyond supported calendar':String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0');
}
export function completion(x){
 if(!number(x.baseline,.25,240)||!number(x.percentile,50,95,true)||!/^(19\d{2}|20\d{2}|21\d{2}|2200)-(0[1-9]|1[0-2])$/.test(x.asOf))throw RangeError('Check baseline, planning percentile and as-of month (1900–2200).');
 if(!['synthetic','user'].includes(x.mode)||typeof x.source!=='string'||!x.source.trim()||x.source.length>240)throw RangeError('Specify historical data provenance.');
 if(x.mode==='user'&&!x.comparable)throw RangeError('Confirm completed, comparable records in chronological order before using your history.');
 const rows=parseHistory(x.csv),testN=Math.max(3,Math.ceil(rows.length*.25)),train=rows.slice(0,-testN),holdout=rows.slice(-testN),sorted=train.map(r=>r.ratio).sort((a,b)=>a-b);
 const q=Object.fromEntries([...new Set([10,50,80,90,x.percentile])].map(p=>[p,empirical(sorted,p)]));
 const forecast=Object.fromEntries(Object.entries(q).map(([p,r])=>[p,{ratio:r,months:x.baseline*r,month:approximateMonth(x.asOf,x.baseline*r)}]));
 const tests=holdout.map(r=>({...r,baselineError:Math.abs(r.actual-r.planned),medianError:Math.abs(r.actual-r.planned*q[50]),p80Within:r.ratio<=q[80],intervalWithin:r.ratio>=q[10]&&r.ratio<=q[90]}));
 const sum=(k)=>tests.reduce((s,r)=>s+r[k],0);
 return {train,holdout:tests,forecast,selected:forecast[x.percentile],testN,trainN:train.length,baselineMAE:sum('baselineError')/testN,medianMAE:sum('medianError')/testN,p80Hits:sum('p80Within'),intervalHits:sum('intervalWithin'),minRatio:sorted[0],maxRatio:sorted.at(-1),scope:'Empirical historical comparison, not a validated probability or critical-path forecast.'};
}
