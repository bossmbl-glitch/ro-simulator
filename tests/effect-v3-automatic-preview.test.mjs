import test from 'node:test';
import assert from 'node:assert/strict';
import {cardOptions} from '../src/card-loadout.ts';
import {catalogCardVariants} from '../src/card-ranking.ts';
import {bindAutomaticPreviewCards} from '../src/effect-v3-automatic-preview.ts';
import catalog from '../public/data/catalog.json' with {type:'json'};
const variants=catalogCardVariants(catalog.cards.filter(c=>[4988,4134,4472,4458,4357,4983].includes(c.id)),catalog.lapRules);
const options=cardOptions(variants,catalog.lapRules,'guillotine_cross');
const c=key=>{const found=options.find(c=>c.key===key);assert.ok(found,key);return found};
const slot=(id,current,extras={})=>({id,type:current?.card.equipSlot??'weapon',current,locked:false,...extras});
const selected=slots=>Object.fromEntries(slots.filter(s=>s.current).map(s=>[s.id,s.current.key]));
const bind=(cards,slots,selection=selected(slots))=>bindAutomaticPreviewCards(cards,slots,selection,catalog.lapRules.cardStep);

test('bind exact current slot order and card version key; ordinary lap, ascension and distinct raid keys',()=>{
 const cards=[c('4988:0:6'),c('4134:2'),c('4472:0:1'),c('6004983:0'),c('30004983:0')];
 const slots=[slot('garment:0',cards[0]),slot('main:0',cards[1]),slot('main:1',cards[2]),slot('head-top:0',null),slot('head-mid:0',cards[3]),slot('head-low:0',cards[4])];
 const r=bind(cards,slots);
 assert.deepEqual(r.map(({slotId,key,catalogId,level})=>[slotId,key,catalogId,level]),[['garment:0','4988:0:6',4988,6],['main:0','4134:2',4134,9],['main:1','4472:0:1',4472,1],['head-mid:0','6004983:0',6004983,7],['head-low:0','30004983:0',30004983,13]]);
 assert.ok(Object.isFrozen(r)&&Object.isFrozen(r[0]));
});
test('unresolved active selection, fake version, unopened or duplicate slot fail closed; inactive slots not invented',()=>{
 const a=c('4988:0:6'),b=c('4988:0:1'),s=[slot('garment:0',a)];
 assert.throws(()=>bind([a],s,{'garment:0':b.key}),/精確版本/);
 assert.throws(()=>bind([b],s),/順序或版本/);
 assert.throws(()=>bind([],s),/順序或版本/);
 assert.throws(()=>bind([a],[]),/卡片數/);
 assert.throws(()=>bind([a],[slot('garment:0',a,{unopened:true})]),/精確版本/);
 assert.throws(()=>bind([a,a],[s[0],s[0]]),/精確插槽/);
 assert.throws(()=>bind([],[slot('garment:0',null)],{'garment:0':'unknown'}),/無法核對/);
 assert.deepEqual(bind([],[],{'inactive-main:0':'4988:0:6'}),[]);
 assert.throws(()=>bindAutomaticPreviewCards([a],s,selected(s),10000),/精確插槽/);
});
