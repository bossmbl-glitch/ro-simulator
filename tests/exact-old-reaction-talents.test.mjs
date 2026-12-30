import {test} from 'node:test';import assert from 'node:assert/strict';
import {OLD_REACTION_SOURCE as src,oldReactionTalentDefinitions as defs,replayExactOldReactionTalents as replay} from '../src/exact-old-reaction-talents.ts';
const node='assassin.0.s1af',p=(id,time,src='atk_dagger',part)=>({id,time,src,part,target:'a'}),r=(parentId,draw,aim)=>({parentId,nodeId:node,draw,...(aim===undefined?{}:{aim})}),base={version:'0.28.31',soulSha:src.soulSha,selected:[{nodeId:node,ownedRank:1}],parents:[],receipts:[],completeStream:true};
test('10 precise talent source rows; fallback divest and nonrounded sonic coefficient',()=>{assert.equal(defs().length,10);assert.equal(defs().find(x=>x.nodeId===node).mult,.1467);assert.equal(defs().find(x=>x.skill==='divest_weapon').mult,.6);});
test('random draw before gate; failed aim still consumes .4s; children do not activate basic-attack reaction',()=>{
 const x=replay({...base,parents:[p('a',0),p('b',.2),p('c',.4),p('d',.8,'sonic_blow'),p('e',.8,'atk_dagger','part')],receipts:[r('a',.1,'no-target'),r('b',.1),r('c',.1,'target')]});
 assert.deepEqual(x.decisions.map(x=>x.status),['no-target','gate-closed','free-cast']);assert.equal(x.totalFreeCasts,1);assert.equal(x.actualGameDps,null);
});
test('upgrade rank raises proc chance by .02 capped .3, not talent rank',()=>{
 const x=replay({...base,selected:[{nodeId:node,ownedRank:12}],parents:[p('a',0),p('b',.5)],receipts:[r('a',.29,'target'),r('b',.30)]});assert.deepEqual(x.decisions.map(x=>x.status),['free-cast','roll-miss']);assert.equal(x.decisions[0].chance,.3);
 const y=replay({...base,selected:[{nodeId:node,ownedRank:null}],parents:[p('a',0)],receipts:[r('a',.12)]});assert.equal(y.decisions[0].chance,.12);assert.equal(y.totalFreeCasts,0);
});
test('missing random/aim cannot become confirmed full count; duplicates and orphan receipts reject',()=>{
 assert.equal(replay({...base,parents:[p('a',0)]}).totalFreeCasts,null);
 const x=replay({...base,parents:[p('a',0),p('b',.1),p('c',1)],receipts:[r('b',.01,'target'),r('c',.01,'target')]});assert.deepEqual(x.decisions.map(d=>d.status),['receipt-unknown','gate-unknown','free-cast']);assert.equal(x.knownFreeCasts,1);assert.equal(x.totalFreeCasts,null);
 assert.equal(replay({...base,parents:[p('a',0)],receipts:[r('a',.1)]}).totalFreeCasts,null);
 assert.equal(replay({...base,parents:[p('a',0),p('a',1)]}),null);
 assert.equal(replay({...base,parents:[p('a',0)],receipts:[r('b',.1)]}),null);
});
