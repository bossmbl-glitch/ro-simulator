import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/catalog.json' with {type:'json'};
import {cardAbilityText,cardSets,chapterSets,cardSetsOf,splitSetText,setTierLines,chapterSetNotes} from '../src/card-abilities.ts';
import {catalogCardVariants} from '../src/card-ranking.ts';
import {entryMatches,queryMatches,PRIMARY_ATTRIBUTES,toggleAttribute} from '../src/search.ts';
import {fixedAffixes,equipmentOtherEffects,equipmentSearchEffects} from '../src/equipment-stats.ts';
import {equipmentVersionOptions} from '../src/tier.ts';
import {hasConfirmedAcquisition} from '../src/acquisition.ts';
import {findLookupResults} from '../src/site-lookup.ts';

const variants=catalogCardVariants(catalog.cards,catalog.lapRules);
const stages=new Map(catalog.stages.map(s=>[s.id,s]));
const item=id=>catalog.items.find(i=>i.id===id);

test('27 組卡片套裝：17 組多卡（含無際 9 組）＋10 組王卡，每組名稱都搜得到全部成員與其週目、副本變體',()=>{
 assert.equal(chapterSets.length,17);
 assert.equal(cardSets.length,10);
 const groups=[...chapterSets.map(set=>({name:set.name,members:set.members})),...cardSets.map(set=>({name:set.name,members:[set.sealed,set.partner]}))];
 assert.equal(new Set(groups.map(g=>g.name)).size,27);
 for(const {name,members} of groups){
  const listed=variants.filter(card=>members.includes(card.id%1000000));
  assert.ok(listed.length>=members.length,name+' 成員卡不在目錄中');
  // 改造週目的卡片 ID 為原卡＋N×cardStep（列表與詳情沿用），副本版本由 catalogCardVariants 產生。
  const laps=listed.filter(card=>card.id<1000000).flatMap(card=>[1,2,3,4,5].map(n=>({...card,id:card.id+n*catalog.lapRules.cardStep})));
  for(const card of [...listed,...laps])assert.ok(queryMatches(card,name),name+' 搜不到 #'+card.id);
 }
});

test('王卡套裝名稱不會拉進非成員卡；多卡套裝反查維持原成員',()=>{
 for(const set of cardSets){
  const nameHit=card=>[card.name,card.originalName,...(card.nameAliases||[])].join(' ').includes(set.name);
  const viaSet=catalog.cards.filter(card=>entryMatches(card,set.name,'all')&&!nameHit(card)).map(card=>card.id).sort((a,b)=>a-b);
  for(const id of [set.sealed,set.partner])assert.ok(viaSet.includes(id)||nameHit(catalog.cards.find(c=>c.id===id)),set.name+' #'+id);
  // 卡片自身能力敘述含同名詞（如無際「月蝕夢魘」「夢魘標記」）屬正常命中，不是被套裝名稱拉進來。
  const ownText=id=>catalog.cards.find(c=>c.id===id).bonuses.some(b=>b.includes(set.name))||Boolean(cardAbilityText(id,1)?.includes(set.name));
  assert.ok(viaSet.every(id=>id===set.sealed||id===set.partner||ownText(id)),set.name+' '+viaSet);
 }
 for(const set of chapterSets)
  assert.deepEqual(catalog.cards.filter(c=>entryMatches(c,set.name,'all')).map(c=>c.id),[...set.members].sort((a,b)=>a-b));
});

test('cardSetsOf 依原卡 ID 回報兩種套裝，列表標籤與分頁共用',()=>{
 const sealed=cardSets[0].sealed;
 assert.deepEqual(cardSetsOf(sealed).map(r=>r.kind),['pair']);
 assert.ok(cardSetsOf(chapterSets[0].members[0]).some(r=>r.kind==='group'&&r.id==='S1'));
 const tagged=new Set(catalog.cards.filter(c=>cardSetsOf(c.id).length).map(c=>c.id));
 const all=new Set([...chapterSets.flatMap(s=>s.members),...cardSets.flatMap(s=>[s.sealed,s.partner])].filter(id=>catalog.cards.some(c=>c.id===id)));
 assert.deepEqual([...tagged].sort(),[...all].sort());
});

test('多卡套裝效果與主戰場、世界王、PVP 限制分開顯示，王卡套裝不加未收錄的限制',()=>{
 for(const set of chapterSets){
  const {effect,limit}=splitSetText(set.text);
  assert.ok(effect.length>10&&!effect.includes('主戰場、世界王、PVP'),set.id);
  assert.match(limit??'',/套裝傷害減半.*控場不生效/,set.id);
  assert.ok(!effect.startsWith('套裝【'),set.id);
 }
 assert.deepEqual(splitSetText('效果'),{effect:'效果',limit:null});
});

test('站內搜尋「卡片套裝」與王卡套裝名導向新分頁',()=>{
 assert.equal(findLookupResults([],'卡片套裝','route')[0]?.href,'?page=cards&mode=sets');
 assert.equal(findLookupResults([],'焰王套裝','route')[0]?.href,'?page=cards&mode=sets');
 assert.equal(findLookupResults([],'王卡套裝','route')[0]?.href,'?page=cards&mode=sets');
});

test('固定詞綴膠囊：單一版本給數值、多版本給範圍、無版本只給屬性名',()=>{
 const cape=item(2581),boots=item(2480),beach=item(2546);
 const capeVersions=equipmentVersionOptions(cape,stages);
 assert.deepEqual(capeVersions,[{tier:10,raid:false}]);
 assert.deepEqual(fixedAffixes(cape,capeVersions).map(a=>[a.name,a.value]),[['INT','+10']]);
 assert.deepEqual(fixedAffixes(boots,equipmentVersionOptions(boots,stages)).map(a=>[a.name,a.value]),[['INT','+10']]);
 assert.deepEqual(fixedAffixes(beach,equipmentVersionOptions(beach,stages)).map(a=>[a.name,a.value]),[['STR','+6～8'],['INT','+6～8']]);
 assert.deepEqual(fixedAffixes(beach).map(a=>[a.name,a.value]),[['STR',null],['INT',null]]);
 // 副本難度倍率與有效 Tier 沿用詳情頁同一套計算。
 assert.equal(fixedAffixes(cape,[{tier:10,raid:true,difficulty:0}])[0].value,'+11');
 // 灰字只留 ATK／DEF 類別，不再重複固定詞綴。
 assert.deepEqual(equipmentOtherEffects(cape),equipmentSearchEffects(cape).filter(line=>line!=='INT'));
 assert.ok(!equipmentOtherEffects(cape).includes('INT'));
});

test('主屬性快篩與更多篩選共用同一個 attr：披肩＋INT 篩出惡魔羽翼斗篷與海灘斗篷',()=>{
 assert.deepEqual(PRIMARY_ATTRIBUTES.map(([id])=>id),['str','agi','vit','int','dex','luk']);
 assert.equal(toggleAttribute('all','int'),'int');
 assert.equal(toggleAttribute('int','int'),'all');
 assert.equal(toggleAttribute('str','int'),'int');
 const garments=catalog.items.filter(i=>i.slot==='garment'&&hasConfirmedAcquisition(i)&&entryMatches(i,'','int')).map(i=>i.id);
 assert.ok(garments.includes(2581)&&garments.includes(2546),String(garments));
 assert.ok(garments.every(id=>fixedAffixes(item(id)).some(a=>a.key==='int')||item(id).bonuses.some(b=>/^INT/.test(b))));
});

test('套裝分頁每個門檻各一行，必要卡片與變異版說明取自資料',()=>{
 for(const set of chapterSets){
  const lines=setTierLines(splitSetText(set.text).effect);
  assert.equal(lines.length,set.tiers.length,set.id+' '+lines.join(' | '));
  set.tiers.slice(1).forEach((n,i)=>assert.match(lines[i+1],new RegExp('^'+n+' (件|對)[（：]'),set.id));
 }
 const ants=chapterSets.find(s=>s.id==='S5');
 const lines=setTierLines(splitSetText(ants.text).effect);
 assert.match(lines[0],/^4 件：/);assert.match(lines[1],/^7 件（要有蟻后卡）：/);
 const name=id=>catalog.cards.find(c=>c.id===id)?.name??'#'+id;
 assert.deepEqual(chapterSetNotes(ants,name),['7 件效果需包含「'+name(4146)+'」。']);
 assert.deepEqual(chapterSetNotes(chapterSets.find(s=>s.id==='S1'),name),['變異版與同職業原卡合計一件。']);
 assert.deepEqual(chapterSetNotes(chapterSets.find(s=>s.id==='S4'),name),[]);
});
