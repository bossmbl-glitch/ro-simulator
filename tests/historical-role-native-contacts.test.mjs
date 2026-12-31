import test from 'node:test';import assert from 'node:assert/strict';
import catalog from '../public/data/skills.json' with {type:'json'};
import {auditHistoricalSkillCatalog,scanHistoricalNativeRole,buildHistoricalRoleNativeContacts} from '../src/historical-role-native-contacts.ts';
const base={catalog,job:'guillotine_cross',talentCatalog:null,packedTalent:'',gearSkillDamage:[],observedLearnedSkillIds:['rolling_cutter','cross_ripper_slasher','fan_of_knives'],duration:20,completeNativeStream:true,mode:'raid',panel:{meleeAtk:100,damageBonus:0,bossUndead:0,bossElite:0,areaSkillDmgPct:0},advanced:false,cb:1,initialRollingStacks:0,targets:[{id:'a',kind:'normal',undead:false},{id:'b',kind:'normal',undead:false}]};
const cast=(id,skillId,time)=>({kind:'cast',id,skillId,time,released:true});
const contact=(id,castId,skillId,time,target,slot=1,extra={})=>({kind:'contact',id,castId,skillId,time,target,slot,outcome:'normal-hit',...extra});
test('all forty professions and 246 unique exact archived skills classified, not labeled runtime complete',()=>{
 const a=auditHistoricalSkillCatalog(catalog);
 assert.equal(a.jobs,40);assert.equal(a.rows.length,246);
 assert.equal(Object.values(a.counts).reduce((n,x)=>n+x,0),246);
 assert.deepEqual(a.counts,{'explicit-native-contact':14,'scheduled-reference-only':103,'base-reference-only':63,'non-damage-reference':44,missing:22});
 assert.equal(a.completeRuntime,false);
 assert.equal(auditHistoricalSkillCatalog({...catalog,source:{...catalog.source,version:'0.38.0'}}),null);
 const mage=scanHistoricalNativeRole({...base,job:'mage',observedLearnedSkillIds:['firebolt']});
 assert.equal(mage.coverage.find(r=>r.skillId==='firebolt').capability,'scheduled-reference-only');
 assert.ok(!mage.coverage.some(r=>r.skillId==='rolling_cutter'));
});
test('explicit cutter/fan/ripper native contacts use same archived arithmetic and rolling state once per released spin',()=>{
 const receipts=[cast('c1','rolling_cutter',0),contact('h1','c1','rolling_cutter',0,0),contact('h2','c1','rolling_cutter',0,1),
 cast('c2','fan_of_knives',1),contact('h3','c2','fan_of_knives',1,0),contact('h4','c2','fan_of_knives',1.3,1,2),
 cast('c3','cross_ripper_slasher',2),contact('h5','c3','cross_ripper_slasher',2.18,0,1,{anchorTarget:0}),contact('h6','c3','cross_ripper_slasher',2.18,1,1,{anchorTarget:0})];
 const r=buildHistoricalRoleNativeContacts({...base,receipts});
 assert.equal(r.events.length,9);assert.equal(r.issues.length,0);
 assert.equal(r.remainingRollingStacks,0);assert.equal(r.completeConfiguration,false);
 const full=r.events.find(e=>e.id==='h5').preCardDamage,splash=r.events.find(e=>e.id==='h6').preCardDamage;
 const zero=buildHistoricalRoleNativeContacts({...base,receipts:receipts.slice(6)}).events.find(e=>e.id==='h5').preCardDamage;
 assert.ok(Math.abs(full/zero-1.12)<.02);assert.ok(Math.abs(splash/full-.6)<.02);
 assert.equal(r.events.find(e=>e.id==='h4').skillId,'fan_of_knives');
});
test('unknown initial stacks, actual critical, and unlearned skills remain issues; no card downstream on missing receipts',()=>{
 const receipts=[cast('c1','cross_ripper_slasher',0),contact('h1','c1','cross_ripper_slasher',.18,0,1,{anchorTarget:0})];
 const unknown=buildHistoricalRoleNativeContacts({...base,initialRollingStacks:null,receipts});
 assert.equal(unknown.issues.length,1);assert.equal(unknown.canReplayCardModel,false);
 const crit=buildHistoricalRoleNativeContacts({...base,receipts:[cast('c1','rolling_cutter',0),contact('h1','c1','rolling_cutter',0,0,1,{outcome:'critical-hit'})]});
 assert.equal(crit.issues.length,1);assert.equal(crit.events.length,1);
 const role=scanHistoricalNativeRole({...base,observedLearnedSkillIds:['rolling_cutter']});
 assert.equal(role.coverage.find(r=>r.skillId==='cross_ripper_slasher').status,'unknown');
 assert.equal(role.coverage.find(r=>r.skillId==='basic_attack').status,'unknown');
});
