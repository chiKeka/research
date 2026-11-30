// Versioned, read-only validation protocol. Only aggregate, admitted source
// measures are returned. No model tuning, user inputs, repo or deployment writes.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {capitalNeeds} from '../../src/lib/capital-needs-model.mjs';
export const VERSION='decision-lab-validation/v1';
export const DFE='https://explore-education-statistics.service.gov.uk';
export const PUB='fa591a15-ae37-41b5-98f6-4ce06e5225f4';
export const TITLE='Capacity - national, regional, local authority';
export const FROZEN_DATE='2026-11-30';
export const ORIGINAL_HASH='4810a8db4d1491baa32420715469cd13fc011666e27d43f433822b4cb09945e3';
export const INPUT_HASH='b5d9f03792ad48e40178911c4f63081e1bf15c72f17f1eec21ab8b5285720c9c';
export const sha=v=>createHash('sha256').update(v).digest('hex');
const jsonHash=v=>sha(JSON.stringify(v));
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
export class GateError extends Error {}
const assert=(c,m)=>{if(!c)throw new GateError(m);};
export const originalSource={slug:'2024-25',published:'2026-03-19T09:30:15.9869084+00:00',dataSetId:'7e6c8c7d-7dc5-4914-bac5-55472c20c939',releaseVersionId:'960750dd-6ed7-4e32-a9df-3cc9132bb1a4',dataFileId:'a8557b1c-fc23-4801-c5f4-08de7dbfba67',rawSHA256:ORIGINAL_HASH,rawRows:7386,description:'Same-vintage May 2024 and May 2025 mainstream school capacity and pupils on roll; six form places included, nursery excluded.'};
export const SCAP_COLUMNS=['time_period','time_identifier','geographic_level','country_code','country_name','region_code','region_name','old_la_code','new_la_code','la_name','education_phase','school_count','school_places','pupils_on_roll_count','school_at_or_over_capacity_count','school_at_or_over_capacity_percent','pupils_over_capacity_count','pupils_over_capacity_percent','school_under_capacity_count','school_under_capacity_percent','unfilled_places_count','unfilled_places_percent'];
const INPUT_COLUMNS=['la_code','phase','la_name','prior_pupils','origin_pupils','origin_capacity'];
export const NONAPPLICABLE=['E06000053|Primary','E09000001|Secondary'];
const key=r=>r.code+'|'+r.phase;
const num=v=>typeof v==='string'&&/^\d+$/.test(v)&&Number.isSafeInteger(Number(v))&&Number(v)>0;
const isPhase=v=>v==='Primary'||v==='Secondary';
const isCode=v=>typeof v==='string'&&/^E\d{8}$/.test(v);
const isHash=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
// Complete CSV reader: commas, doubled quotes, embedded CRLF in quoted fields,
// strict quote positions and unique headers. Reject schema changes.
export function parseCSV(bytes,columns){
 const s=typeof bytes==='string'?bytes:new TextDecoder('utf-8',{fatal:true}).decode(bytes);
 const text=s.replace(/^\uFEFF/,'');const rows=[];let row=[],field='',quoted=false,after=false;
 const finishField=()=>{row.push(field);field='';after=false};
 const finishRow=()=>{finishField();rows.push(row);row=[]};
 for(let i=0;i<text.length;i++){const c=text[i];
 if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++}else{quoted=false;after=true}}else field+=c;continue}
 if(c===','){finishField();continue}
 if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;finishRow();continue}
 if(c==='"'&&!field&&!after){quoted=true;continue}
 assert(c!=='"'&&!after,'Invalid CSV quoting');field+=c;}
 assert(!quoted,'Unclosed CSV quote');if(field||row.length||after)finishRow();
 assert(rows.length>1,'CSV empty');
 const head=rows.shift();assert(head.join('|')===columns.join('|'),'CSV schema changed');
 return rows.map(r=>{assert(r.length===head.length,'CSV field count changed');return Object.fromEntries(head.map((h,i)=>[h,r[i]]))});
}
export function parseInputs(bytes){
 const rows=parseCSV(bytes,INPUT_COLUMNS).map(r=>{
 assert(isCode(r.la_code)&&isPhase(r.phase)&&r.la_name.trim()&&[r.prior_pupils,r.origin_pupils,r.origin_capacity].every(num),'Invalid frozen SCAP input row');
 return {code:r.la_code,phase:r.phase,name:r.la_name,prior:Number(r.prior_pupils),origin:Number(r.origin_pupils),capacity:Number(r.origin_capacity)};
 });
 unique(rows);return rows.sort((a,b)=>key(a).localeCompare(key(b),'en'));
}
function unique(rows){assert(new Set(rows.map(key)).size===rows.length,'Duplicate local authority × phase key')}
const forecast=r=>{
 const growth=100*(r.origin/r.prior-1);assert(growth>=-10&&growth<=20,'Frozen growth outside model domain');
 const out=capitalNeeds({horizon:1,budget:0,currency:'CU',weights:{severity:100,benefit:0,feasibility:0},services:[{name:r.phase,population:r.origin,growth,rate:1000,capacity:r.capacity,loss:0,maxUnits:0,unitCost:1,benefit:0,feasibility:0}]}).rows[0];
 return {...r,growth,baseline:r.origin,prediction:out.demand,forecastGap:out.gap,baselineGap:Math.max(0,r.origin-r.capacity)};
};
export function freezeFromInputs(inputs,{source,inputHash,modelHash,frozenAt,frozenAtUTC=null,targetDate,priorPeriod,originPeriod,targetPeriod,classification}){
 assert(inputs.length>0&&isHash(inputHash)&&isHash(modelHash)&&isHash(source.rawSHA256),'Missing freeze input or SHA');
 assert(date(frozenAt)&&date(targetDate)&&Number.isFinite(Date.parse(source.published)),'Missing source/freeze/target date');
 const y=Number(targetDate.slice(0,4)),period=end=>String(end-1)+String(end).slice(-2);
 assert(targetDate===y+'-05-01'&&targetPeriod===period(y)&&originPeriod===period(y-1)&&priorPeriod===period(y-2)&&source.slug===originPeriod.slice(0,4)+'-'+originPeriod.slice(-2),'Freeze period and source vintage mismatch');
 assert(Date.parse(source.published)<Date.parse(frozenAt+'T23:59:59Z'),'Frozen before origin source was public');
 assert(classification==='retrospective-prepublication'||classification==='prospective-candidate','Invalid freeze classification');
 assert(classification!=='prospective-candidate'||(frozenAt<targetDate&&typeof frozenAtUTC==='string'&&Number.isFinite(Date.parse(frozenAtUTC))&&new Date(frozenAtUTC).toISOString().slice(0,10)===frozenAt&&Date.parse(frozenAtUTC)>=Date.parse(source.published)),'Cannot label candidate prospective without a valid timestamp before measurement');
 assert(classification!=='retrospective-prepublication'||frozenAt>=targetDate,'Retrospective label timing mismatch');
 unique(inputs);
 const rows=inputs.map(forecast).sort((a,b)=>key(a).localeCompare(key(b),'en'));
 const obj={protocol:VERSION,classification,frozenAt,frozenAtUTC,targetDate,priorPeriod,originPeriod,targetPeriod,source,inputSHA256:inputHash,modelSHA256:modelHash,method:'One-year last-observed growth; unrounded calculations. Persistence baseline is origin enrollment; frozen origin capacity, no loss, no budget. No target inputs.',eligible:rows.length,excludedNonapplicable:[...NONAPPLICABLE],rows};
 return {...obj,integritySHA256:jsonHash(obj)};
}
export function verifyFreeze(frozen,inputBytes,modelHash){
 const {integritySHA256,...body}=frozen;
 assert(frozen.protocol===VERSION&&isHash(integritySHA256)&&integritySHA256===jsonHash(body),'Freeze manifest integrity mismatch');
 assert(frozen.modelSHA256===modelHash&&isHash(modelHash),'Model code hash changed; human review required');
 assert(frozen.inputSHA256===sha(inputBytes),'Freeze input hash mismatch');
 const regenerated=freezeFromInputs(parseInputs(inputBytes),{source:frozen.source,inputHash:frozen.inputSHA256,modelHash,frozenAt:frozen.frozenAt,frozenAtUTC:frozen.frozenAtUTC,targetDate:frozen.targetDate,priorPeriod:frozen.priorPeriod,originPeriod:frozen.originPeriod,targetPeriod:frozen.targetPeriod,classification:frozen.classification});
 assert(regenerated.integritySHA256===integritySHA256,'Frozen model outputs no longer reproduce');
 return true;
}
export function pageProps(html){
 const match=html.match(/<script\b[^>]*\bid="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
 assert(match,'Official structured page metadata unavailable');
 const data=JSON.parse(match[1]);
 assert(data?.props?.pageProps&&typeof data.props.pageProps==='object','Official page metadata schema changed');
 return data.props.pageProps;
}
function pubMeta(props){
 const p=props.publicationSummary;
 assert(p?.id===PUB&&p?.slug==='school-capacity'&&p?.title==='School capacity','Wrong official publication');
 return p;
}
const slugYear=s=>{assert(typeof s==='string'&&/^20\d\d-\d\d$/.test(s)&&Number(s.slice(0,4))+1===2000+Number(s.slice(-2)),'Invalid release slug');return Number(s.slice(-2))+2000;};
const summaryMatches=(summary,y)=>typeof summary==='string'&&summary.toLowerCase().includes('includes sixth form places and excludes nursery places')&&summary.includes('1 May '+y)&&summary.includes('May '+y+' school census');
export function findDataset(props,slug){
 pubMeta(props);const y=slugYear(slug),r=props.releaseVersionSummary;
 assert(r?.slug===slug&&r.title==='Academic year '+slug.replace('-','/')&&r.type==='OfficialStatistics'&&r.publication?.id===PUB&&r.publishingOrganisations?.some(p=>p.title==='Department for Education'),'Unexpected official release identity');
 assert(Number.isFinite(Date.parse(r.published)),'Official publication date missing');
 const hits=props.dataContent?.dataSets?.filter(d=>d.title===TITLE)??[];
 assert(hits.length===1,'Exact local authority capacity dataset missing or ambiguous');
 const d=hits[0],m=d.meta;
 assert(/^[0-9a-f-]{36}$/.test(d.dataSetFileId)&&/^[0-9a-f-]{36}$/.test(d.fileId)&&summaryMatches(d.summary,y),'Dataset identifier or capacity definition changed');
 assert(m?.timePeriodRange?.end===slug.replace('-','/')&&m.geographicLevels?.includes('Local authority')&&m.indicators?.includes('Number of pupils on roll')&&m.indicators?.includes('Number of school places')&&Number.isSafeInteger(m.numDataFileRows),'Dataset vintage, indicators or row metadata changed');
 return {slug,published:r.published,releaseVersionId:r.id,dataSetId:d.dataSetFileId,dataFileId:d.fileId,rawRows:m.numDataFileRows,description:d.summary};
}
export function crosscheckDataset(props,admission){
 pubMeta(props);const d=props.dataSetFile,r=d?.release,f=d?.file,m=f?.meta;
 assert(d?.id===admission.dataSetId&&d.title===TITLE&&d.summary===admission.description&&f?.id===admission.dataFileId,'Catalogue identity or definition mismatch');
 assert(r?.id===admission.releaseVersionId&&r.slug===admission.slug&&r.type==='OfficialStatistics'&&r.published===admission.published&&r.publication?.id===PUB&&!r.isSuperseded,'Catalogue release metadata mismatch');
 assert(m?.numDataFileRows===admission.rawRows&&m.timePeriodRange?.to===admission.slug.replace('-','/')&&m.geographicLevels?.includes('Local authority'),'Catalogue vintage or count mismatch');
 assert(f?.dataCsvPreview?.headers?.join('|')===SCAP_COLUMNS.join('|'),'Catalogue CSV schema changed');
 return true;
}
export function selectSCAP(raw,period,expectedRows){
 const data=parseCSV(raw,SCAP_COLUMNS);assert(data.length===expectedRows,'Official CSV row count differs from metadata');
 const rows=data.filter(r=>r.time_period===period&&r.geographic_level==='Local authority'&&isPhase(r.education_phase)).map(r=>{
 assert(isCode(r.new_la_code)&&r.la_name.trim()&&r.country_code==='E92000001'&&r.time_identifier==='Academic year','Official cohort identifier changed');
 const base={code:r.new_la_code,phase:r.education_phase,name:r.la_name};
 if(r.pupils_on_roll_count==='z'&&r.school_places==='z')return {...base,status:'nonapplicable'};
 assert(num(r.pupils_on_roll_count)&&num(r.school_places),'Non-numeric or incompatible outcome data');
 return {...base,status:'numeric',pupils:Number(r.pupils_on_roll_count),capacity:Number(r.school_places)};
 });
 unique(rows);assert(rows.length>0,'Target vintage absent from official CSV');return rows;
}
export function stableCohort(frozen,selected){
 const actual=new Map(selected.map(r=>[key(r),r])),expected=new Set([...frozen.rows.map(key),...frozen.excludedNonapplicable]);
 assert(actual.size===expected.size&&[...expected].every(k=>actual.has(k)),'Cohort keys changed or missing; no partial scoring');
 for(const k of frozen.excludedNonapplicable)assert(actual.get(k)?.status==='nonapplicable','Nonapplicable cohort became comparable; review required');
 for(const r of frozen.rows){const a=actual.get(key(r));assert(a?.status==='numeric'&&a.name===r.name,'Outcome row became incompatible or authority name changed');}
 return actual;
}
function score(records,forecastKey,actualKey){
 const errs=r=>r[forecastKey]-r[actualKey],n=records.length,abs=records.reduce((s,r)=>s+Math.abs(errs(r)),0),den=records.reduce((s,r)=>s+r[actualKey],0);
 assert(n>0,'Empty score group');return {mae:abs/n,bias:records.reduce((s,r)=>s+errs(r),0)/n,wape:den>0?100*abs/den:null};
}
function compare(records,a,b,y){return {n:records.length,baseline:score(records,a,y),model:score(records,b,y),wins:records.filter(r=>Math.abs(r[b]-r[y])<Math.abs(r[a]-r[y])).length,ties:records.filter(r=>Math.abs(r[b]-r[y])===Math.abs(r[a]-r[y])).length};}
function grouped(rows,fn){return {all:fn(rows),primary:fn(rows.filter(r=>r.phase==='Primary')),secondary:fn(rows.filter(r=>r.phase==='Secondary'))};}
export function evaluateTarget(frozen,admission,raw){
 const published=Date.parse(admission.published),frozenEnd=Date.parse(frozen.frozenAtUTC??frozen.frozenAt+'T23:59:59Z');
 assert(published>frozenEnd,'No untouched named outcome: target release not after freeze');
 assert(admission.slug===frozen.targetPeriod.slice(0,4)+'-'+frozen.targetPeriod.slice(-2),'Wrong target source vintage');
 assert(published>=Date.parse(frozen.targetDate+'T00:00:00Z'),'Outcome publication predates target measurement');
 assert(admission.dataSetId!==frozen.source.dataSetId&&admission.rawSHA256!==frozen.source.rawSHA256&&isHash(admission.rawSHA256),'No new distinct source outcome');
 assert(sha(raw)===admission.rawSHA256,'Target source SHA mismatch');
 const selected=selectSCAP(raw,frozen.targetPeriod,admission.rawRows),actual=stableCohort(frozen,selected);
 const rows=frozen.rows.map(r=>{const a=actual.get(key(r));return {...r,observed:a.pupils,observedFrozenGap:Math.max(0,a.pupils-r.capacity),observedActualGap:Math.max(0,a.pupils-a.capacity)};});
 return {identity:jsonHash({protocol:VERSION,freeze:frozen.integritySHA256,targetSHA256:admission.rawSHA256}),status:'candidate-evaluated-review-required',classification:frozen.classification,freezeSHA256:frozen.integritySHA256,modelSHA256:frozen.modelSHA256,targetSource:admission,eligible:rows.length,excludedNonapplicable:frozen.excludedNonapplicable.length,enrollment:grouped(rows,r=>compare(r,'baseline','prediction','observed')),conditionalFrozenCapacityGap:grouped(rows,r=>compare(r,'baselineGap','forecastGap','observedFrozenGap')),actualTargetAggregateGap:grouped(rows,r=>({n:r.length,total:r.reduce((s,x)=>s+x.observedActualGap,0)})),boundary:(frozen.classification==='retrospective-prepublication'?'Retrospective prepublication replay, not prospective issuance. ':'Previously admitted timestamped candidate; independent receipt evidence is necessary for prospective status. ')+'Same cohort only. Enrollment and aggregate frozen-capacity gaps do not identify latent local need. No model tuning or public claim promotion.'};
}
export function nextInputs(frozen,admission,raw){
 const selected=selectSCAP(raw,frozen.targetPeriod,admission.rawRows),actual=stableCohort(frozen,selected);
 const prior=stableCohort(frozen,selectSCAP(raw,frozen.originPeriod,admission.rawRows));
 return frozen.rows.map(r=>({...{code:r.code,phase:r.phase,name:r.name},prior:prior.get(key(r)).pupils,origin:actual.get(key(r)).pupils,capacity:actual.get(key(r)).capacity}));
}
export function serializeInputs(rows){
 const csv=v=>'"'+String(v).replace(/"/g,'""')+'"';
 return INPUT_COLUMNS.join(',')+'\n'+rows.map(r=>[r.code,r.phase,csv(r.name),r.prior,r.origin,r.capacity].join(',')).join('\n')+'\n';
}
// Only a bounded, explicit public allowlist. Redirects must stay on same origin.
export async function boundedFetch(url,{fetchImpl=fetch,maxBytes=8_000_000,timeoutMs=35_000,allow404=false}={}){
 const initial=new URL(url),hosts=['explore-education-statistics.service.gov.uk','data.cityofnewyork.us'];
 assert(initial.protocol==='https:'&&hosts.includes(initial.hostname)&&!initial.username&&!initial.password&&(!initial.port||initial.port==='443'),'Source URL not allowlisted');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);let u=initial;
 try{for(let redirects=0;redirects<=2;redirects++){
 const response=await fetchImpl(u,{redirect:'manual',signal:controller.signal,headers:{'User-Agent':'Decision-Lab-Validation/1.0','Accept':'*/*'}});
 if([301,302,303,307,308].includes(response.status)){
 const to=new URL(response.headers.get('location')??'',u);
 const datasetId=initial.pathname.match(/^\/data-catalogue\/data-set\/([0-9a-f-]{36})\/csv$/)?.[1];
 const verifiedContent=initial.origin===DFE&&datasetId&&to.origin==='https://content.explore-education-statistics.service.gov.uk'&&to.pathname==='/api/data-set-files/'+datasetId+'/download'&&!to.search&&!to.hash&&!to.username&&!to.password;
 assert(to.origin===initial.origin||verifiedContent,'Cross-origin source redirect refused');u=to;continue;
 }
 if(response.status===404&&allow404)return {status:404,url:u.href,body:null};
 assert(response.status===200,'Public source HTTP '+response.status);
 const length=Number(response.headers.get('content-length')??0);assert(!length||length<=maxBytes,'Source exceeds bounded byte limit');
 assert(response.body,'Empty source response');const reader=response.body.getReader();const blocks=[];let total=0;
 for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>maxBytes){await reader.cancel();throw Error('Source exceeds bounded byte limit');}blocks.push(value)}
 assert(total>0,'Empty source response');return {status:200,url:u.href,body:Buffer.concat(blocks)};
 }throw Error('Too many source redirects');}finally{clearTimeout(timer);}
}
export async function discoverSCAP(targetSlug,{get=boundedFetch}={}){
 const latest=await get(DFE+'/find-statistics/school-capacity',{maxBytes:2_000_000});
 const p=pubMeta(pageProps(latest.body.toString('utf8'))),latestSlug=p.latestRelease?.slug;
 assert(typeof latestSlug==='string','Official latest release unknown');
 const latestYear=slugYear(latestSlug),targetYear=slugYear(targetSlug);
 if(latestYear<targetYear)return {status:'awaiting_official_release',latestSlug,targetSlug,nextRelease:p.nextReleaseDate??null,metrics:null};
 const explore=await get(DFE+'/find-statistics/school-capacity/'+targetSlug+'/explore',{maxBytes:2_000_000,allow404:true});
 if(explore.status===404)return {status:'requires_source_admission',reason:'Official index advanced but exact target release route is unavailable.',latestSlug,targetSlug,metrics:null};
 const admission=findDataset(pageProps(explore.body.toString('utf8')),targetSlug);
 const catalog=await get(DFE+'/data-catalogue/data-set/'+admission.dataSetId,{maxBytes:2_000_000});
 crosscheckDataset(pageProps(catalog.body.toString('utf8')),admission);
 const result=await get(DFE+'/data-catalogue/data-set/'+admission.dataSetId+'/csv');
 return {status:'source_discovered',source:{...admission,rawSHA256:sha(result.body),csvURL:DFE+'/data-catalogue/data-set/'+admission.dataSetId+'/csv'},raw:result.body};
}
export const loadModelHash=()=>sha(readFileSync(new URL('../../src/lib/capital-needs-model.mjs',import.meta.url)));
