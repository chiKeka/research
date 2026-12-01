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
  assert.doesNotMatch(JSON.stringify(author),/mailto:|@said\.oxford\.edu|\b\d{3}[- ]\d{3}[- ]\d{4}\b|acentrium\.com|PhD|Oxon/i);
});

test('curated Substack entries are distinct dated source links; media remains qualified', () => {
  assert.equal(externalWriting.length,8);
  assert.equal(new Set(externalWriting.map(w=>w.href)).size,externalWriting.length);
  for(const w of externalWriting){
    assert.match(w.date,/^\d{4}-\d{2}-\d{2}$/);
    assert.equal(new URL(w.href).hostname,'chikeka.substack.com');
    assert.ok(w.description.length>10);
  }
  assert.match(archivedMedia[0].description,/ongoing activity is not asserted/);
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
