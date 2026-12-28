import test from 'node:test';
import assert from 'node:assert/strict';
import {loadoutStorageKey,isGearFavorites,isFavoritesOnly,readFavoriteEnvelope,updateGearFavorite,persistLoadoutWithFavorites} from '../src/gear-favorites.ts';
const a={itemId:1104,version:'normal:4'},b={itemId:1105,version:'normal:4'},c={itemId:1104,version:'normal:5'};
const make=(snapshot,fail=false)=>{
 const map=new Map(snapshot===undefined?[]:[[loadoutStorageKey,JSON.stringify(snapshot)]]);
 return {map,storage:{getItem:key=>map.get(key)??null,setItem:(key,value)=>{if(fail&&key===loadoutStorageKey)throw Error('Quota');map.set(key,value);}}};
};
test('favorite identity is exact item and version; legacy/empty snapshots can be collected without inventing a draft',()=>{
 const {storage}=make();
 assert.deepEqual(updateGearFavorite(storage,a,true,()=>false),[a]);
 assert.deepEqual(updateGearFavorite(storage,b,true,()=>false),[a,b]);
 assert.deepEqual(updateGearFavorite(storage,c,true,()=>false),[a,b,c]);
 assert.deepEqual(updateGearFavorite(storage,a,true,()=>false),[a,b,c]);
 assert.deepEqual(updateGearFavorite(storage,b,false,()=>false),[a,c]);
 assert.ok(isFavoritesOnly(readFavoriteEnvelope(storage).snapshot));
 assert.equal(isGearFavorites([a,a]),false);
 assert.equal(isGearFavorites([{itemId:0,version:'normal:4'}]),false);
});
test('favorite writes preserve other raw data; normal editor persistence retains newest collection from storage',()=>{
 const raw={owned:{x:2},draft:{gearLoadout:{main:{itemId:7}}},unknown:{keep:true}};
 const {storage}=make(raw);
 updateGearFavorite(storage,a,true,()=>true);
 assert.deepEqual(readFavoriteEnvelope(storage).snapshot,{...raw,gearFavorites:[a]});
 updateGearFavorite(storage,b,true,()=>true);
 persistLoadoutWithFavorites(storage,{...raw,owned:{x:3},gearFavorites:[]});
 assert.deepEqual(readFavoriteEnvelope(storage).snapshot,{...raw,owned:{x:3},gearFavorites:[a,b]});
 assert.deepEqual(JSON.parse(storage.getItem(loadoutStorageKey+':before-v1-core')),raw);
});
test('quota and malformed collection or unvalidated legacy record cannot overwrite raw snapshot',()=>{
 const current={owned:{x:2},gearFavorites:[a]};
 const {storage}=make(current,true);
 assert.throws(()=>updateGearFavorite(storage,b,true,()=>true),/Quota/);
 assert.deepEqual(readFavoriteEnvelope(storage).snapshot,current);
 const corrupt=make({gearFavorites:[a,a],owned:{x:1}});
 const before=corrupt.storage.getItem(loadoutStorageKey);
 assert.throws(()=>updateGearFavorite(corrupt.storage,b,true,()=>true),/收藏格式/);
 assert.throws(()=>persistLoadoutWithFavorites(corrupt.storage,{}),/收藏格式/);
 assert.equal(corrupt.storage.getItem(loadoutStorageKey),before);
 const unverified=make({owned:{x:1}});
 assert.throws(()=>updateGearFavorite(unverified.storage,a,true,()=>false),/未通過/);
 assert.deepEqual(readFavoriteEnvelope(unverified.storage).snapshot,{owned:{x:1}});
});

import {loadoutWriteBaseline,StaleLoadoutError,requireLoadoutBaseline} from '../src/loadout-write-baseline.ts';
test('a stale editor cannot overwrite already-committed cardbook/history but favorites-only edits are preserved',()=>{
 const current={owned:{x:23},draft:{label:'A'},inventoryJournal:{revision:0}};
 const {storage}=make(current);
 const baseline=loadoutWriteBaseline(storage.getItem(loadoutStorageKey));
 updateGearFavorite(storage,a,true,()=>true);
 const after= persistLoadoutWithFavorites(storage,{...current,owned:{x:42},inventoryJournal:{revision:1}},baseline);
 assert.deepEqual(readFavoriteEnvelope(storage).favorites,[a]);
 const saved=storage.getItem(loadoutStorageKey);
 assert.throws(()=>persistLoadoutWithFavorites(storage,{...current,draft:{label:'B'}},baseline),StaleLoadoutError);
 assert.equal(storage.getItem(loadoutStorageKey),saved);
 assert.equal(readFavoriteEnvelope(storage).snapshot.owned.x,42);
 assert.equal(readFavoriteEnvelope(storage).snapshot.inventoryJournal.revision,1);
 assert.doesNotThrow(()=>requireLoadoutBaseline(saved,after));
 assert.throws(()=>requireLoadoutBaseline(saved,null),StaleLoadoutError);
 assert.doesNotThrow(()=>requireLoadoutBaseline('bad',loadoutWriteBaseline('bad')));
 assert.throws(()=>requireLoadoutBaseline('changed bad',loadoutWriteBaseline('bad')),StaleLoadoutError);
});
