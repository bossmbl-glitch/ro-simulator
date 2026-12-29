import {test} from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/catalog.json' with {type:'json'};
import {cardOptions} from '../src/card-loadout.ts';
import {cardSets,chapterSets} from '../src/card-abilities.ts';
import {automaticJerrySetAudit} from '../src/jerry-set-auto-audit.ts';
const options=cardOptions(catalog.cards,catalog.lapRules,'guillotine_cross'),step=catalog.lapRules.cardStep;
const get=id=>options.find(c=>c.card.id===id&&c.lap===6&&c.plus===0);
const audit=(cards,mode='raid',unresolved=false)=>automaticJerrySetAudit(cards,step,mode,unresolved);
const find=(result,id)=>result.rows.find(r=>r.membership.setId===id);
test('27 exact catalogue memberships, five known pair static operations follow selected mode without invented events or DPS',()=>{
 assert.equal(audit([]).rows.length,27);
 for(const id of [4490,4485,4487,4993,4995]){
  const set=cardSets.find(s=>s.sealed===id);const a=get(id),b=get(set.partner);assert.ok(a&&b);
  const cards=[a,b],ordinary=find(audit(cards,'expedition'),'K'+id),raid=find(audit(cards,'raid'),'K'+id);
  assert.equal(ordinary.status,'met-static');assert.deepEqual(ordinary.membership.activatedTiers,[2]);
  assert.ok(ordinary.effects.every(r=>r.operation?.kind==='card-param-override'));
  assert.deepEqual(ordinary.effects,raid.effects);
  const unknown=find(audit(cards,'unknown'),'K'+id);assert.equal(unknown.status,'met-unknown');assert.ok(unknown.effects.every(r=>r.operation===null));
  const competitive=find(audit(cards,'pvp'),'K'+id);
  if(id===4993)assert.equal(competitive.status,'met-static');else assert.equal(competitive.status,'met-unknown');
  const one=find(audit([a,a]),'K'+id);assert.equal(one.status,'not-met');assert.equal(one.membership.count,1);
 }
});
test('unresolved slot and corrupt exact key fail closed; valid duplicate version cannot select controlling rank',()=>{
 const set=cardSets.find(s=>s.sealed===4487),a=get(4487),b=get(set.partner);
 for(const result of [audit([a,b],'raid',true),audit([{...a,key:'bad'},b])]){
  assert.equal(result.error,true);assert.deepEqual(result.rows,[]);
 }
 const alternate=options.find(c=>c.card.id===a.card.id&&c.lap===5&&!c.plus);
 assert.ok(alternate);const mixed=find(audit([a,b,alternate]),'K4487');
 assert.equal(mixed.status,'met-unknown');assert.equal(mixed.membership.count,2);
});
test('HP, stationary and region conditions remain genuinely unknown even with eligible membership',()=>{
 const demon=cardSets.find(s=>s.sealed===4991),d=find(audit([get(demon.sealed),get(demon.partner)]),'K4991');
 assert.equal(d.status,'met-unknown');assert.ok(d.effects.every(r=>r.operation===null));
 for(const id of ['S9','S12','S16']){
  const set=chapterSets.find(s=>s.id===id),cards=set.members.map(get);assert.ok(cards.every(Boolean));
  const result=find(audit(cards),id);assert.ok(result.membership.activatedTiers.length);
  assert.equal(result.status,'met-unknown');assert.ok(result.effects.every(r=>r.operation===null));
 }
});
