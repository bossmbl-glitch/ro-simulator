import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/catalog.json' with {type:'json'};
import source from '../docs/HANS_V0260_SOURCE.json' with {type:'json'};
import {cardAbilityText,cardSetEffect,HERO_BASE_CARD} from '../src/card-abilities.ts';
import {cardAbilities} from '../src/card-combat-score.ts';
import {chapter4CardClass} from '../src/chapter4-live.ts';
import {fusionTier} from '../src/card-fusion.ts';

const card=id=>catalog.cards.find(c=>c.id===id);

test('Hero cards carry a class, a fusion tier and no unverified monster drop',()=>{
 assert.equal(source.heroCardIds.length,41);
 for(const id of source.heroCardIds){
  const c=card(id);assert.ok(c,String(id));
  assert.match(chapter4CardClass(id),/^c[45]h_(mvp|mini|elite)$/);
  assert.equal(fusionTier(c),chapter4CardClass(id).endsWith('_mvp')?'mvp':'mini');
  assert.deepEqual(c.sources.map(s=>[s.sourceType,s.monsterId,s.stageRefs.length]),[['event',null,0]]);
 }
});
test('Hero MVP cards reuse the original mechanic with higher values',()=>{
 assert.equal(Object.keys(HERO_BASE_CARD).length,17);
 for(const [hero,base] of Object.entries(HERO_BASE_CARD)){
  if(+hero<4968)continue;
  const strong=cardAbilities[+hero].levels,weak=cardAbilities[base].levels;
  assert.deepEqual(Object.keys(strong[0]),Object.keys(weak[0]),hero);
  assert.ok(Object.keys(weak[0]).every(key=>weak[0][key]===strong[0][key])===false,hero);
  assert.doesNotMatch(cardAbilityText(+hero,22),/undefined|NaN/);
 }
});
test('festival NPC-draw cards are not listed as monster drops; set effects render',()=>{
 for(const id of [4463,4998])assert.equal(card(id).sources[0].sourceType,'event');
 for(const id of [4376,4462,4996,4997])assert.equal(card(id).sources[0].sourceType,'monsterDrop');
 assert.match(cardSetEffect(4996,1),/1\.5 公尺.+3 隻/);
 assert.match(cardSetEffect(4997,1),/×2/);
});
