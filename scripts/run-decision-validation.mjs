// Runner writes a bounded local artifact directory only. Repository is read-only
// under Actions; candidate forecast/admission is never committed by this script.
import {readFileSync,mkdirSync,writeFileSync,realpathSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {VERSION,sha,verifyFreeze,loadModelHash,discoverSCAP,evaluateTarget,nextInputs,serializeInputs,freezeFromInputs,GateError} from './lib/decision-validation.mjs';
import {probeNYC} from './lib/nyc-validation-probe.mjs';
import {validationReport} from '../src/lib/lab-validation.mjs';
import {temporalReport} from '../src/lib/temporal-studies.mjs';
const ROOT=new URL('../',import.meta.url);
const loadPath=p=>readFileSync(new URL(p,ROOT));
// Explicitly enumerate the reference engine boundary. Missing or extra entries
// cannot silently weaken the gate; changes require independent version review.
export const REFERENCE_FILES=Object.freeze(["src/data/lab-validation.mjs", "src/data/temporal-fixtures.mjs", "src/lib/appraisal-model.mjs", "src/lib/capital-needs-model.mjs", "src/lib/completion-model.mjs", "src/lib/employment-model.mjs", "src/lib/evidence-arithmetic.mjs", "src/lib/lab-validation.mjs", "src/lib/schedule-model.mjs", "src/lib/temporal-studies.mjs", "src/lib/vfm-model.mjs", "src/lib/workforce-model.mjs", "src/pages/laboratory/temporal-validation.json.ts", "src/pages/laboratory/validation.json.ts"]);
export function verifyReferenceLock(lock=JSON.parse(loadPath('validation/reference-lock.json')),read=loadPath){
 if(lock.version!=='decision-lab-reference/v1'||!lock.files||Object.keys(lock.files).sort().join('|')!==REFERENCE_FILES.join('|'))throw new GateError('Reference version lock schema or coverage changed');
 for(const file of REFERENCE_FILES){if(!/^[a-f0-9]{64}$/.test(lock.files[file])||sha(read(file))!==lock.files[file])throw new GateError('Reference version drift: '+file+'; reviewed release required')}
 return {version:lock.version,fileCount:REFERENCE_FILES.length,manifestSHA256:sha(JSON.stringify(lock))};
}
export const loadAdmittedCycle=admission=>{
 if(!Number.isInteger(admission.targetYear)||admission.targetYear<2026||admission.targetYear>2100)throw new GateError('Invalid active SCAP vintage pointer');
 const bytes=loadPath('validation/scap-'+admission.targetYear+'-input.csv'),freeze=JSON.parse(loadPath('validation/scap-'+admission.targetYear+'-freeze.json'));
 if(admission.freezeSHA256!==freeze.integritySHA256||freeze.targetDate!==admission.targetYear+'-05-01'||admission.admission!==freeze.classification)throw new GateError('Active freeze admission pointer mismatch');
 if(freeze.classification==='prospective-candidate'&&(!admission.admittedAtUTC||!Number.isFinite(Date.parse(admission.admittedAtUTC))||!(Date.parse(admission.admittedAtUTC)>=Date.parse(freeze.frozenAtUTC)&&Date.parse(admission.admittedAtUTC)<Date.parse(freeze.targetDate+'T00:00:00Z'))))throw new GateError('Candidate was not admitted before outcome measurement');
 verifyFreeze(freeze,bytes,loadModelHash());return {freeze,bytes,admission};
};
export const loadBaseline=()=>loadAdmittedCycle(JSON.parse(loadPath('validation/scap-active.json')));
const reason=e=>e instanceof GateError?e.message:'Source request, parse or integrity failure; manual review required.';
const safeFailure=e=>({status:'held_review_required',reason:reason(e),metrics:null});
export async function execute({mode='offline',now=new Date(),discover=discoverSCAP,probe=probeNYC,baselineLoader=loadBaseline}={}){
 const referenceLock=verifyReferenceLock();
 const retrievedAt=now.toISOString(),date=retrievedAt.slice(0,10),modelHash=loadModelHash();
 const {freeze,admission:active}=baselineLoader();
 const targetYear=Number(freeze.targetDate.slice(0,4)),nextYear=targetYear+1,nextTargetDate=nextYear+'-05-01',targetSlug=freeze.targetPeriod.slice(0,4)+'-'+freeze.targetPeriod.slice(-2);
 const p1=validationReport(),p2=temporalReport();
 if(p1.checksPassed!==47||p1.checkCount!==47||p2.scap.model.all.n!==303||p2.nyc.holdout!==19)throw new GateError('Committed reference replay changed');
 const report={schemaVersion:1,protocol:VERSION,mode,executedAt:retrievedAt,repositoryCommit:process.env.GITHUB_SHA??null,modelCodeSHA256:modelHash,protocolSourceSHA256:sha(loadPath('scripts/lib/decision-validation.mjs')),nycProbeSHA256:sha(loadPath('scripts/lib/nyc-validation-probe.mjs')),baseline:{classification:freeze.classification,frozenAt:freeze.frozenAt,frozenAtUTC:freeze.frozenAtUTC,admission:active,targetDate:freeze.targetDate,targetPeriod:freeze.targetPeriod,inputSHA256:freeze.inputSHA256,freezeSHA256:freeze.integritySHA256,eligible:freeze.eligible},referenceLock,referenceReplay:{phase1:{caseCount:p1.totalCases,checks:p1.checkCount,matched:p1.checksPassed},phase2:{schoolComparisons:p2.scap.model.all.n,nycMatureTraining:p2.nyc.maturedTrain,nycHoldout:p2.nyc.holdout}},scap:{status:'offline_replay_only',metrics:null},nyc:{status:'offline_replay_only',metrics:null},nextFreeze:{status:'not_created',candidate:null},publication:'Review candidate artifacts only. No public model-accuracy claim, no automated tuning, repository write, or website deployment.'};
 if(mode==='offline')return {report,next:null};
 if(mode!=='live')throw new GateError('Unknown execution mode');
 let next=null;
 try{
  const result=await discover(targetSlug);
  if(result.status!=='source_discovered')report.scap=result;
  else{
   const a=result.source;
   if(Date.parse(a.published)>now.getTime())throw new GateError('Official source publication timestamp is in the future');
   const e=evaluateTarget(freeze,a,result.raw);report.scap={status:e.status,evaluation:e};
   // Create future candidate only from this newly discovered source vintage.
   // A dated artifact is not a prospective claim or admission. Reviewer must
   // verify and admit before the public target observation date.
   if(date<nextTargetDate){
    try{
     const inputs=nextInputs(freeze,a,result.raw),csv=serializeInputs(inputs),f=freezeFromInputs(inputs,{source:a,inputHash:sha(csv),modelHash,frozenAt:date,frozenAtUTC:retrievedAt,targetDate:nextTargetDate,priorPeriod:freeze.originPeriod,originPeriod:freeze.targetPeriod,targetPeriod:String(targetYear)+String(nextYear).slice(-2),classification:'prospective-candidate'});
     next={freeze:f,inputCSV:csv,year:nextYear};report.nextFreeze={status:'candidate-review-admission-required-before-target',candidate:{classification:f.classification,createdAt:retrievedAt,targetDate:f.targetDate,eligible:f.eligible,inputSHA256:f.inputSHA256,freezeSHA256:f.integritySHA256,inputIdentity:sha(JSON.stringify({protocol:VERSION,target:f.targetPeriod,source:f.source.rawSHA256,input:f.inputSHA256,model:f.modelSHA256}))},boundary:'Timestamped candidate only. Not a prospective issued forecast unless independently reviewed and immutably admitted before measurement; workflow has no write authority.'};
    }catch(e){report.nextFreeze={status:'held_review_required',reason:reason(e),candidate:null}}
   }else report.nextFreeze={status:'measurement_date_reached_no_prospective_candidate',candidate:null};
  }
 }catch(e){report.scap=safeFailure(e)}
 try{report.nyc=await probe()}catch(e){report.nyc=safeFailure(e)}
 return {report,next};
}
async function cli(){
 const args=process.argv.slice(2),mode=args[0]==='--live'?'live':'offline';
 const out=args[2];
 if(args.length!==3||!['--live','--offline'].includes(args[0])||args[1]!=='--out'||!out)throw new GateError('Usage: node scripts/run-decision-validation.mjs [--offline|--live] --out ARTIFACT_DIRECTORY');
 // Never write into source-controlled inputs; output paths are supplied to the
 // workflow under RUNNER_TEMP, default local use must also choose new directory.
 const safe=path.resolve(out),root=realpathSync(fileURLToPath(ROOT));
 if(safe===root||safe.startsWith(root+path.sep))throw new GateError('Output directory must be outside repository');
 mkdirSync(safe,{recursive:true});
 const actualPath=realpathSync(safe);if(actualPath===root||actualPath.startsWith(root+path.sep))throw new GateError('Output resolves inside repository');
 let result;
 try{result=await execute({mode})}catch(e){result={report:{schemaVersion:1,protocol:VERSION,mode,executedAt:new Date().toISOString(),status:'integrity_failed',reason:reason(e),metrics:null,publication:'No candidate publication.'},next:null}}
 writeFileSync(path.join(safe,'candidate-metrics.json'),JSON.stringify(result.report,null,2)+'\n',{flag:'wx'});
 if(result.next){writeFileSync(path.join(safe,'candidate-scap-'+result.next.year+'-input.csv'),result.next.inputCSV,{flag:'wx'});writeFileSync(path.join(safe,'candidate-scap-'+result.next.year+'-freeze.json'),JSON.stringify(result.next.freeze,null,2)+'\n',{flag:'wx'});}
 // Summary contains only aggregate statuses. No source rows or project IDs.
 console.log(JSON.stringify({protocol:VERSION,mode,scap:result.report.scap?.status??result.report.status,nyc:result.report.nyc?.status??result.report.status,nextFreeze:result.report.nextFreeze?.status??'none'}));
 if(result.report.status==='integrity_failed'||result.report.scap?.status==='held_review_required'||result.report.scap?.status==='requires_source_admission'||result.report.nyc?.status==='held_review_required'||result.report.nextFreeze?.status==='held_review_required')process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await cli();
