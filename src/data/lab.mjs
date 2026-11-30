import { projects } from './projects.mjs';
const project=id=>{const p=projects.find(x=>x.id===id);if(!p?.publicUrl)throw new Error('Missing laboratory exhibit '+id);return {name:p.name,href:p.publicUrl,art:p.art,description:p.subtitle}};
export const laboratory={name:'Major Programme Decision Laboratory',href:'/laboratory',art:'laboratory',description:'An independent educational collection of interactive scenarios and public evidence across the major-programme decision lifecycle. Global tools require locally evidenced inputs; examples are fictional.'};
export const labStages=[
 {number:'01',name:'Understand the need',question:'What service capacity will be required?',art:'capital-needs',tools:[project('capital-needs')]},
 {number:'02',name:'Appraise & choose delivery',question:'Is it worth doing, affordable and deliverable?',art:'appraisal',tools:[project('project-appraisal'),project('p3-vfm')]},
 {number:'03',name:'Plan the programme',question:'Can the portfolio be delivered with available skills?',art:'workforce',tools:[project('schedule-interdependencies'),project('workforce-capacity'),project('project-completion-forecast')]},
 {number:'04',name:'Trace impacts',question:'Where does investment land?',art:'employment-impact',tools:[project('capital-employment-impact'),project('aiio-canada')]},
 {number:'05',name:'Inspect the evidence',question:'What supports the reasoning?',art:'rail-atlas',tools:[project('programme-atlas'),project('ledger-project')]}
];
