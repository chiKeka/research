import { getCollection } from 'astro:content';
import frameworks from '../data/frameworks.json';
import { externalWriting } from '../data/writing.mjs';
import { projects, programmeAtlas, vfmProject, workforceProject, employmentProject, completionProject, capitalNeedsProject, scheduleProject, appraisalProject } from '../data/projects.mjs';

const framework = (name: string) => {
  const index = frameworks.findIndex(f => f.name === name);
  if (index < 0) throw new Error('Missing public framework: ' + name);
  return { ...frameworks[index], href: '/frameworks#framework-' + index };
};

export const sand = {
  id: 'sand-as-a-stakeholder', name: 'Sand as a Stakeholder', href: '/writing/sand-as-a-stakeholder',
  art: 'sand', medium: 'Film' as const, subtitle: '6½ minute explainer',
  description: 'A personal reflection and AI-generated visual explainer about the hidden assumptions in stakeholder models for major programmes.',
  question: 'What happens when we treat sand as a stakeholder in a major programme?',
  summary: 'This classroom provocation challenges the assumptions behind familiar definitions of impact and stakeholders. The reflection explores four lenses: conscious and subconscious assumptions, education versus training, architectural versus execution-oriented thinking, and the context in which practitioners apply knowledge.',
  conclusion: 'It invites programme leaders to question inherited categories and switch perspectives when established processes obscure new possibilities.',
  sourceUrl: 'https://www.linkedin.com/pulse/sand-became-key-stakeholder-community-secondary-bruno-chikeka-gnpqc/',
  contentUrl: '/media/sand-stakeholder.mp4', poster: '/media/sand-stakeholder-poster.webp',
  duration: 'PT6M32S', durationLabel: '06:32', publishedHere: '2026-11-30',
  status: 'AI-generated visual explainer of a personal reflection; no institutional endorsement.',
};
const stack = framework('Infrastructure Stack Model');
const ubc = framework('Universal Basic Compute');
export const gradient = {
  id: 'knowledge-gradient', name: 'Knowledge gradient', href: '/concepts/knowledge-gradient',
  art: 'governance', medium: 'Image' as const, subtitle: 'A conceptual diagram',
  description: 'A knowledge gradient is the gap between those who can shape a system and those who can only use it.',
  sourceUrl: '/research#governance',
  status: 'Conceptual illustration of the published research agenda; no measured scale.',
};
const consent = framework('Consent Horizon Model');
const institutional = framework('Institutional Adaptation Lag');
export const consentHorizon = {
  id:'consent-horizon',name:consent.name,href:'/concepts/consent-horizon',art:'consent',medium:'Interactive' as const,subtitle:'Explore the temporal boundary',
  description:consent.description,sourceUrl:consent.href,status:'Conceptual illustration of the framework; no measured horizon or project-specific assessment.',
};
export const adaptationLag = {
  id:'institutional-adaptation-lag',name:institutional.name,href:'/concepts/institutional-adaptation-lag',art:'adaptation',medium:'Image' as const,subtitle:'Two different rates of change',
  description:institutional.description,sourceUrl:institutional.href,status:'Conceptual illustration of the framework; no measured rates or actual institutional comparison.',
};
export const concepts = [
  sand,
  {id:appraisalProject.id,name:appraisalProject.name,href:appraisalProject.publicUrl,art:appraisalProject.art,medium:"Interactive" as const,subtitle:appraisalProject.subtitle,description:appraisalProject.text,sourceUrl:appraisalProject.researchUrl,status:"Distinct economic and fiscal scenarios with separate procurement screen; not a full appraisal or formal valuation."},
  {id:scheduleProject.id,name:scheduleProject.name,href:scheduleProject.publicUrl,art:scheduleProject.art,medium:"Interactive" as const,subtitle:scheduleProject.subtitle,description:scheduleProject.text,sourceUrl:scheduleProject.researchUrl,status:"Fixed fictional exhibition; deterministic precedence accounting, not actual project risk or prediction."},
  {id:capitalNeedsProject.id,name:capitalNeedsProject.name,href:capitalNeedsProject.publicUrl,art:capitalNeedsProject.art,medium:"Interactive" as const,subtitle:capitalNeedsProject.subtitle,description:capitalNeedsProject.text,sourceUrl:capitalNeedsProject.researchUrl,status:"Synthetic capacity/budget scenario and transparent weighted greedy allocation; not an optimal or official portfolio."},
  {id:completionProject.id,name:completionProject.name,href:completionProject.publicUrl,art:completionProject.art,medium:"Interactive" as const,subtitle:completionProject.subtitle,description:completionProject.text,sourceUrl:completionProject.researchUrl,status:"User-supplied or fictional reference class; empirically derived thresholds and descriptive holdout diagnostics, not calibrated predictions."},
  {id:employmentProject.id,name:employmentProject.name,href:employmentProject.publicUrl,art:employmentProject.art,medium:"Interactive" as const,subtitle:employmentProject.subtitle,description:employmentProject.text,sourceUrl:employmentProject.researchUrl,status:"Conditional gross job-years using user coefficients; no measured employment effect."},
  {id:workforceProject.id,name:workforceProject.name,href:workforceProject.publicUrl,art:workforceProject.art,medium:"Interactive" as const,subtitle:workforceProject.subtitle,description:workforceProject.text,sourceUrl:workforceProject.researchUrl,status:"Educational FTE workload scenario; not a calibrated workforce forecast."},
  {id:vfmProject.id,name:vfmProject.name,href:vfmProject.publicUrl,art:vfmProject.art,medium:"Interactive" as const,subtitle:vfmProject.subtitle,description:vfmProject.text,sourceUrl:vfmProject.researchUrl,status:"Independent educational fiscal screen; synthetic assumptions, not an official procurement decision."},
  {id:programmeAtlas.id,name:programmeAtlas.name,href:programmeAtlas.publicUrl,art:programmeAtlas.art,medium:"Interactive" as const,subtitle:programmeAtlas.subtitle,description:programmeAtlas.text,sourceUrl:programmeAtlas.researchUrl,status:"Frozen partial public evidence, separate fictional simulation; not validated causal prediction."},
  { id:'ai-infrastructure', name:'Where AI meets infrastructure', href:'/research#infrastructure-model', art:'infra', medium:'Interactive' as const, subtitle:'Explore four scenario lenses',description:'Explore the hypothesis linking private AI investment, enabling systems, allocation of costs and public projects.',sourceUrl:'/research#infrastructure', status:'Synthetic scenario, not a measured estimate or forecast.' },
  gradient,
  consentHorizon,
  adaptationLag,
  { id:'infrastructure-stack', name:stack.name, href:stack.href, art:'stack', medium:'Interactive' as const, subtitle:'Physical · digital · cognitive',description:stack.description, sourceUrl:stack.href,status:'Conceptual framework; select its layers.' },
  { id:'universal-basic-compute', name:ubc.name, href:ubc.href, art:'intelligence', medium:'Interactive' as const, subtitle:'Raw · usable · effective',description:ubc.description,sourceUrl:ubc.href,status:'Conceptual framework; select its layers.' },
  { id:'forecast-atlas', name:'Forecast atlas', href:'/ledger', art:'ledger', medium:'Data' as const, subtitle:'Public prediction record',description:'An interactive mirror of the public ledger of locked probabilities, falsifiers and outcomes.',sourceUrl:'https://github.com/chiKeka/ledger',status:'Dated, public snapshot; check provenance and date on the atlas, not a live feed.' },
];
export const frameworkRecords = frameworks.map((f,index)=>({...f,href:'/frameworks#framework-'+index}));
export const projectRecords = projects.map(p=>({name:p.name,description:p.text,category:p.category,status:p.type,visualUrl:'/exhibits/'+p.art+'.svg',href:'/projects#'+p.id,...(p.publicUrl?{sourceUrl:p.publicUrl}:{}),...(p.repoUrl?{repoUrl:p.repoUrl}:{}),...(p.researchUrl?{researchUrl:p.researchUrl}:{}),...(p.extraLinks?{extraLinks:p.extraLinks}:{})}));
export async function writingRecords(){
  const posts=(await getCollection('writing')).filter(w=>w.data.published!==false).sort((a,b)=>(b.data.date||'').localeCompare(a.data.date||''));
  const local=posts.map(p=>({name:p.id.includes('public-prediction-ledger')?'Public prediction ledger':p.id.includes('twin-keeps-score')?'The Twin That Keeps Score':p.data.title,fullTitle:p.data.title,href:'/writing/'+p.id,art:'book',medium:p.data.platform==='linkedin'?'Social post':'Social article',date:p.data.date,platform:p.data.platform,description:p.data.summary??p.data.title,sourceUrl:p.data.external_url,external:false}));
  const art:Record<string,string>={agents:'agents',infrastructure:'infra',governance:'governance',epistemics:'epistemics','major-programme-intelligence':'rail-atlas'};
  const linked=externalWriting.map(p=>({...p,fullTitle:p.name,art:art[p.line]??'book',medium:'Essay',platform:'substack',sourceUrl:p.href,external:true}));
  return [...local,...linked].sort((a,b)=>b.date.localeCompare(a.date));
}
export const majorRoutes = [
  { name:'Major Programme Decision Laboratory',href:'/laboratory',description:'Interactive educational decision scenarios and evidence across the lifecycle.'},
  { name:'Decision Laboratory validation record',href:'/laboratory/validation',description:'Source-backed numerical benchmark checks and evidence limits for seven tools. Download the reproducible evidence at /laboratory/validation.json.'},
  { name:'Decision Laboratory temporal experiments',href:'/laboratory/temporal-validation',description:'Two limited retrospective temporal baseline comparisons, frozen source extracts, mixed/failed results and boundaries; no prospective certification.'},
  { name:'Decision Laboratory validation pipeline',href:'/laboratory/validation-pipeline',description:'Versioned read-only source discovery, frozen forecasts, integrity gates and reviewed candidate evidence; workflow receipts are separate from the static page.'},
  { name:'Research agenda',href:'/research',description:'Five research lines, including Major Programme Intelligence.'},
  { name:'Program Structural Intelligence method',href:'/research/psi',description:'Proposed public-document workflow, civil infrastructure case explorations and explicit evidence limits; no causal validation.'},
  { name:'Public CV',href:'/about/cv',description:'Sanitized concise professional profile, qualifications and selected research.'},
  { name:'Framework canon',href:'/frameworks',description:'Published named conceptual frameworks.'},
  { name:'Applied work',href:'/projects',description:'Public project descriptions and available source links.'},
  { name:'Concept collection',href:'/concepts',description:'Visual explainers, interactive models and public data.'},
  { name:'Writing',href:'/writing',description:'Public essays, social posts and personal reflection film.'},
  { name:'Methodology',href:'/methodology',description:'Public forecasting and scoring rules.'},
  { name:'Forecast atlas',href:'/ledger',description:'Dated mirror of the canonical public prediction ledger.'},
  { name:'About',href:'/about',description:'Bruno Chikeka and his research practice.'},
];
