import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { author } from '../src/data/author.mjs';
import { externalWriting, archivedMedia } from '../src/data/writing.mjs';
import { projects } from '../src/data/projects.mjs';

test('public author records accurately qualify the Oxford degree and omit private contact details', () => {
  assert.match(author.bio,/completing the MSc in Major Programme Management at Saïd Business School, University of Oxford\./i);
  assert.equal(author.educationStatus,'Completing MSc in Major Programme Management at Saïd Business School, University of Oxford.');
  assert.equal(author.credentials.find(c=>c.name==='MSc Major Programme Management').status,'Completing');
  assert.doesNotMatch(JSON.stringify(author),/dissertation|result pending|result is pending/i);
  assert.equal(author.name,'Bruno Chikeka');
  assert.equal(author.socials.find(s=>s.label==='LinkedIn').href,'https://www.linkedin.com/in/brunochikeka/');
  assert.deepEqual(author.credentials.filter(c=>c.name==='PMP'||c.name==='CompTIA Project+').map(c=>c.name),['PMP','CompTIA Project+']);
  assert.equal(author.credentials.find(c=>c.name==='Major Programme Management Prize').status,'For academic achievement');
  assert.deepEqual(author.contact,{email:'mchikeka@yahoo.com',mailto:'mailto:mchikeka@yahoo.com',professionalChannel:'LinkedIn professional messaging'});
  const {contact,...profile}=author;
  assert.doesNotMatch(JSON.stringify(profile),/mailto:|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|\b\d{3}[- ]\d{3}[- ]\d{4}\b|acentrium\.com|PhD|Oxon/i);
});

test('curated Substack entries are distinct dated source links; media remains qualified', () => {
  assert.equal(externalWriting.length,8);
  assert.equal(new Set(externalWriting.map(w=>w.href)).size,externalWriting.length);
  for(const w of externalWriting){
    assert.match(w.date,/^\d{4}-\d{2}-\d{2}$/);
    assert.equal(new URL(w.href).hostname,'chikeka.substack.com');
    assert.ok(w.description.length>10);
  }
  assert.match(archivedMedia[0].description,/Archived launch announcement.*inaugural episode/);
});

test('unverified concepts remain distinguishable from public code and deployed services', () => {
  for(const id of ['afrigent','akinke','gradient']){
    const p=projects.find(p=>p.id===id);
    assert.match(p.type,/^Concept/);
    assert.equal(p.publicUrl,undefined);
    assert.equal(p.repoUrl,undefined);
    assert.doesNotMatch(p.role,/Founder|Advisor|production/);
  }
  const akanke=projects.find(p=>p.id==='akanke');
  assert.equal(akanke.name,'Akanké');
  assert.match(akanke.repoUrl,/github\.com/);
});

test('public CV file is a PDF and PSI method retains explicit non-validation boundaries',()=>{
  const pdf=readFileSync(new URL('../public/bruno-chikeka-public-cv.pdf',import.meta.url));
  assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
  const cv=readFileSync(new URL('../src/pages/about/cv.astro',import.meta.url),'utf8');
  assert.doesNotMatch(cv,/Credentials and experience are self-reported|Public version\./i);
  const catalog=readFileSync(new URL('../src/lib/content-catalog.ts',import.meta.url),'utf8');
  assert.match(catalog,/Concise professional profile, qualifications and selected research/);
  assert.doesNotMatch(catalog,/Sanitized concise professional profile/i);
  const psi=readFileSync(new URL('../src/pages/research/psi.astro',import.meta.url),'utf8');
  assert.match(psi,/no binary dependency edges/);
  assert.match(psi,/not a completed validated pipeline/);
  assert.match(psi,/not forecasts, causal validation or official decisions/);
});

test('project catalogue preserves material limits while concept and code labels carry status',()=>{
  const checks=[
    ['programme-atlas',/frozen, partial document sample.*fictional scenarios/i,/schematic positions do not measure geography or influence.*neither forecasts nor validated causal predictions/i],
    ['p3-vfm',/synthetic defaults/i,/not a full value-for-money assessment, official procurement decision or investment recommendation/i],
    ['workforce-capacity',/fictional baseline/i,/does not establish calibrated staffing forecasts/i],
    ['capital-employment-impact',/conditional gross job-years/i,/not permanent or net jobs/i],
    ['project-completion-forecast',/fictional records/i,/does not provide calibrated probabilities or critical-path forecasts/i],
    ['capital-needs',/fictional inputs/i,/not optimal or official rankings/i],
    ['schedule-interdependencies',/deterministic fictional/i,/fixed fictional deterministic illustration/i],
    ['project-appraisal',/fictional values/i,/not a full appraisal or formal valuation/i],
    ['aiio-canada',/scenario pilot/i,/Outputs are scenarios, not forecasts/i],
    ['programme-world-model',/static research overview.*unpublished/i,/no trained or empirically calibrated forecasting model/i],
    ['alberta-tax-agent',/not professional tax advice/i,/filing accuracy/i],
    ['competition-checker',/not legal advice/i,/not an application decision-maker/i],
  ];
  for(const [id,description,scope] of checks){const p=projects.find(p=>p.id===id);assert.match(p.text,description,id);assert.match(p.scope,scope,id)}
  const methods=[
    ['p3-value-for-money',/not an official methodology, procurement recommendation, affordability assessment or benefit–cost analysis/],
    ['workforce-capacity',/no local staffing standards, staffing forecasts or headcount recommendations/],
    ['capital-employment-impact',/neither permanent jobs nor net new jobs/],
    ['project-completion-forecast',/not calibrated probabilities or promised completion dates/],
    ['capital-needs',/No optimality or social-welfare maximization is asserted/],
    ['schedule-interdependencies',/deterministic planning exercise, not a live project model/],
    ['project-appraisal',/does not establish a formal valuation, full appraisal, affordability approval or delivery recommendation/],
  ];
  for(const [id,pattern] of methods){const source=readFileSync(new URL('../src/pages/concepts/'+id+'.astro',import.meta.url),'utf8');assert.match(source.slice(source.search(/<section class="(?:section )?method(?:ology)?"/)),pattern,id)}
  for(const id of ['afrigent','akinke','gradient'])assert.doesNotMatch(projects.find(p=>p.id===id).text,/is asserted|not verified/i);
  const ref=readFileSync(new URL('../src/pages/reference.astro',import.meta.url),'utf8');
  assert.match(ref,/Interactive exhibit above/);
  const catalog=readFileSync(new URL('../src/lib/content-catalog.ts',import.meta.url),'utf8');
  assert.match(catalog,/description:programmeAtlas.text,sourceUrl:programmeAtlas.researchUrl,status:programmeAtlas.type/);
});


test('research and About practice prose avoids unnecessary emphasis and preserves navigation',()=>{
  const research=readFileSync(new URL('../src/pages/research.astro',import.meta.url),'utf8');
  assert.doesNotMatch(research,/—|<b>|set:html=\{e.big\}/);
  const about=readFileSync(new URL('../src/pages/about.astro',import.meta.url),'utf8');
  const practice=about.slice(about.indexOf('<section class="about-records"'),about.indexOf('<ExhibitDialog/>'));
  assert.match(practice,/I study the relationship between technology, institutions, incentives and culture/);
  assert.doesNotMatch(practice,/—|<b>/);
  for(const href of ['/ledger','/methodology','#author-links'])assert.ok(practice.includes(`href="${href}"`));
});


test('concept illustration captions are concise while conceptual status remains visible',()=>{
  for(const id of ['institutional-adaptation-lag','knowledge-gradient','consent-horizon']){const source=readFileSync(new URL('../src/pages/concepts/'+id+'.astro',import.meta.url),'utf8');assert.match(source,/<header>.*Conceptual (?:illustration|model)/);assert.doesNotMatch(source,/not measured rates|No measured scale|No measured time scale|no measured rates or actual institutional comparison/i)}
});
