// Render the share card using the same exhibit artwork as the public homepage.
// Run from the repository root with npm dependencies installed.
import sharp from 'sharp';
const assets=['rail-atlas','laboratory','ledger'];
const overlays=await Promise.all(assets.map(async (name,i)=>({
  input:await sharp('public/exhibits/'+name+'.svg').resize(314,190,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).png().toBuffer(),
  left:77+i*366,
  top:247,
})));
await sharp('scripts/og-card.svg').composite(overlays).png().toFile('public/social-research-v2.png');
