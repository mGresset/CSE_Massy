/* V11 · Fiche d'activité « Vie du CSE » : extraction OOXML, tarifs et images. */
'use strict';
const { assert, test, done } = require('./lib/assert-ext');
const { load, ROOT } = require('./lib/env');
const C = load();
const fs = require('fs');
const path = require('path');
const JSZip = require(path.join(ROOT, 'vendor/jszip.min.js'));
const I = require('../js/import/vie-du-cse.js');

const sourceFields = {13:'Découverte du Jura et randonnées guidées',14:'Week-end Jura',15:'Du 4 au 6 avril 2027',16:'Randonnées',17:'12 000 €',18:'3 500 €',19:'1 250 €',20:'Subvention du CSE',21:'T1 : 375 €\nT2 : 475 €\nT3 : 575 €\nT4 : 675 €\nT5 : 775 €\nT6 : 875 €\nSupplément single : 150 €',22:'Approuvé par la commission',23:'Du 1 au 20 janvier 2027',24:'20 janvier 2027',29:'15',30:'40',31:'Salariés et ayants droit'};
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function sp(idx, str) {return `<p:sp><p:nvSpPr><p:cNvPr id="${idx}" name="Zone${idx}"/><p:cNvSpPr/><p:nvPr><p:ph idx="${idx}" type="body"/></p:nvPr></p:nvSpPr><p:txBody>${String(str||'').split('\n').map(l=>`<a:p><a:r><a:t>${esc(l)}</a:t></a:r></a:p>`).join('')}</p:txBody></p:sp>`;}
function fixture(filled) {
  const z = new JSZip();
  const title='<p:sp><p:nvSpPr><p:cNvPr id="300" name="Fiche"/></p:nvSpPr><p:txBody><a:p><a:r><a:t>Fiche d’activité</a:t></a:r></a:p></p:txBody></p:sp>';
  const lab='<p:sp><p:nvSpPr><p:cNvPr id="301" name="Label"/></p:nvSpPr><p:txBody><a:p><a:r><a:t>NOM DE L’ACTIVITÉ</a:t></a:r></a:p></p:txBody></p:sp>';
  const cells=Object.keys(sourceFields).map(k=>sp(k,filled?sourceFields[k]:'' )).join('');
  const pic = `<p:pic><p:nvPicPr><p:cNvPr id="90" name="Photo Jura"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId9"/></p:blipFill><p:spPr><a:xfrm><a:off x="9336024" y="118872"/><a:ext cx="2788920" cy="1847088"/></a:xfrm></p:spPr></p:pic>`;
  z.file('ppt/slides/slide1.xml','<p:sld><p:spTree><p:sp><p:txBody><a:p><a:t>Présence</a:t></a:p></p:txBody></p:sp></p:spTree></p:sld>');
  z.file('ppt/slides/slide2.xml','<p:sld><p:spTree>'+title+lab+cells+(filled?pic:'')+'</p:spTree></p:sld>');
  z.file('ppt/slides/_rels/slide2.xml.rels', '<Relationships><Relationship Id="rId9" Target="../media/jura.jpg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image"/></Relationships>');
  z.file('ppt/media/jura.jpg',fs.readFileSync(path.join(ROOT,'assets/sri-lanka.jpg')));
  return z.generateAsync({type:'nodebuffer'});
}
test('la fiche vierge est identifiée, sans inventer des informations', async()=>{
  const r=await I.inspect(await fixture(false),{name:'reunion.pptm'});
  assert.equal(r.slideCount,2); assert.equal(r.slides.length,1); assert.equal(r.slides[0].slideNumber,2); assert.ok(r.slides[0].blank);
  const d=I.toDraft(r.slides[0], {}, C.model.defaultCategories());
  assert.equal(d.item.title,''); assert.equal(d.item.pricing.enabled,false); assert.ok(d.warnings.length);
});
test('la fiche remplie reprend prix, six tranches, commission, dates et photo',async()=>{
  const r=await I.inspect(await fixture(true),{name:'reunion.pptm'});
  assert.equal(r.slides.length,1); assert.equal(r.slides[0].images.length,1);
  const d=I.toDraft(r.slides[0], {}, C.model.defaultCategories());
  assert.equal(d.item.title,'Week-end Jura'); assert.equal(d.item.dateStart,'2027-04-04'); assert.equal(d.item.dateEnd,'2027-04-06');
  assert.equal(d.item.regStart,'2027-01-01'); assert.equal(d.item.regEnd,'2027-01-20');
  assert.equal(d.item.pricing.outside,'1250'); assert.equal(d.item.pricing.mode,'manual');
  assert.equal(d.item.pricing.manual[5],'875');assert.equal(d.item.pricing.manual[6],'');
  assert.match(d.item.pricing.notes,/single.*150/);assert.doesNotMatch(d.item.pricing.notes,/T1/);
  assert.equal(d.item.minPart,'15'); assert.equal(d.item.maxPart,'40');
  assert.ok(d.item.sourceImport.raw.comments.includes('commission'));
});
test('tarifs de subvention unique sans prix salarié inventé',()=>{
  const r=I.tariffParse('Subvention unique 40%', '200');
  assert.equal(r.pricing.mode,'subsidy'); assert.equal(r.pricing.percent,'40');assert.equal(r.pricing.fixed,'');
  const t=I.tariffParse('Le CSE participera, montant à confirmer', '200');
  assert.equal(t.pricing.enabled,false);assert.ok(t.warnings.length);
});
test('les images intégrées sont traitées comme binaires sans dépendance CORS',async()=>{
  const r=await I.inspect(await fixture(true),{name:'reunion.pptx'});
  const mem=[]; C.images={importBlob:async(blob)=>{mem.push(blob);return 'img:photo-jura';}};
  const out=await I.importImages(r,r.slides[0]);
  assert.deepEqual(out.refs,['img:photo-jura']);assert.equal(out.warnings.length,0); assert.ok(mem[0].size>1000);
});
done();
