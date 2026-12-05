// V0.20.0 static projection of equipment difficulty, Chapter 4 loot and set compatibility.
// Only parses SHA-verified public client snapshots; never executes the upstream bundle.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),ts=require('typescript'),crypto=require('node:crypto');
const {inspect}=require('./hans-static.cjs');
const root=path.resolve(__dirname,'..'),source=require('../docs/HANS_CHAPTER4_SOURCE.json');
const folder=process.argv.find(x=>x.startsWith('--snapshot='))?.slice(11)||path.join(root,'evidence',source.main.directory);
function read(k){const b=fs.readFileSync(path.join(folder,source[k].file));assert.equal(crypto.createHash('sha256').update(b).digest('hex'),source[k].sha256);return b.toString('utf8')}
const main=inspect(read('main'),'main'),soul=inspect(read('soul'),'soul'),manifest=JSON.parse(read('manifest'));
const catalog=require('../public/data/catalog.json'),raid=require('../src/data/hans-raids.json'),rules=require('../src/data/hans-equipment-rules.json'),sets=require('../src/data/hans-gear-sets.json');
let chapter4,rawSets,stats,raidPreview,c2;
function visit(n){
 if(ts.isCallExpression(n)&&ts.isParenthesizedExpression(n.expression)&&ts.isFunctionExpression(n.expression.expression)){
  const name=n.expression.expression.name?.text;
  if(name==='c4Client')chapter4=main.literal(n.arguments[0]);
  if(name==='gsetClient'){rawSets=main.literal(n.arguments[2]);stats=main.literal(n.arguments[3]);}
 }
 if(ts.isPropertyAssignment(n)&&ts.isObjectLiteralExpression(n.initializer)){
  const k=n.name.getText(main.ast),text=n.initializer.getText(main.ast);
  if(k==='D'&&text.startsWith('{"raids":{"r1"'))raidPreview=main.literal(n.initializer).raids;
  if(k==='c2'&&text.startsWith('{"unlock":{"stage":"maze"'))c2=main.literal(n.initializer);
 }
 ts.forEachChild(n,visit);
}
visit(main.ast);assert.ok(chapter4&&rawSets&&stats&&raidPreview&&c2);
const dg=main.findLiteral('RO_DGC');
assert.deepEqual(dg.m,[1.05,1.07,1.09,1.11,1.13]);assert.deepEqual(dg.x,[.7,1.1,1.5,1.9,2.3]);
assert.deepEqual(chapter4.t10,{lap:6,p:.03,perRun:1,perDay:1});
assert.deepEqual(chapter4.tiers,[9,9,9,9,9,9]);
const stageRules=soul.findLiteral('yW'),drops=soul.findLiteral('UA');
const refs=new Set(catalog.items.flatMap(i=>i.sources.flatMap(s=>s.stageRefs.filter(r=>chapter4.stages.includes(r.stageId)).map(r=>[r.stageId,s.monsterId,i.id].join(':')))));
const expected=new Set(chapter4.stages.flatMap(id=>{const r=stageRules[id];return [...new Set([...r.waves.flatMap(w=>w.pool),...r.bosses.map(b=>b.id),...(r.intruder?[r.intruder.id]:[])])].flatMap(m=>(drops[m]||[]).map(d=>[id,m,d.id].join(':')))}));
assert.deepEqual([...refs].sort(),[...expected].sort());assert.equal(refs.size,224);
for(const id of chapter4.stages)assert.equal(stageRules[id].reward,undefined,'Unexpected fixed stage equipment reward');
for(const r of raid.raids){assert.deepEqual([...r.gear].sort((a,b)=>a-b),[...raidPreview[r.id].pool].sort((a,b)=>a-b));assert.equal(r.tier,raidPreview[r.id].tier)}
assert.equal(raid.raids.reduce((n,r)=>n+r.gear.length,0),487);
for(const [client,k,old] of [[main,'gC',rules.defBySlot],[main,'pC',rules.weaponWeights],[main,'fC',rules.weaponMagicRatio],[soul,'_W',rules.weaponRange],[soul,'NN',rules.weaponGrowth]])assert.deepEqual(client.findLiteral(k),old,k);
assert.equal(soul.declarations.get('m0').getText(soul.ast),'t=>({tier:t,mult:t,weaponMult:NN**(t-1)})');
const fixed=soul.findLiteral('s6');
for(const [id,r] of Object.entries(rules.records))assert.deepEqual(r.fixed,fixed[id]||[],id);
const values=Object.fromEntries(soul.declarations.get('o6').properties.map(p=>[p.name.text,soul.literal(p.initializer.elements[1])]));
assert.deepEqual(values,rules.fixedValues);
const quality=soul.declarations.get('Pp').expression.expression.elements.map(n=>soul.literal(n).baseMult);
assert.deepEqual(quality,rules.qualityBase);
assert.equal(rawSets.length,16);
const label=(k,v)=>{const [,type,name]=stats[k];return type==='pct'?name+' +'+Number((v*100).toFixed(1))+'%':name+' +'+v};
for(const s of rawSets){
 const old=sets.sets.find(x=>x.id===s.id);assert.ok(old);
 assert.equal(s.tier,old.tier);
 assert.deepEqual(s.pieces,old.pieces.map(p=>p.map(x=>x.id)));
 assert.deepEqual(Object.entries(s.bonus).map(([n,b])=>({pieces:+n,effects:Object.entries(b).map(([k,v])=>label(k,v))})),old.bonuses,s.id);
 // Retain curated name normalization; append only newly verified chapter 4 routes.
 const lines=(s.get||[]).filter(x=>x.includes('第四章')).map(x=>x.split(' Chapter 4')[0]);
 for(const line of lines)if(!old.get.includes(line))old.get.push(line);
}
const projection={
 version:source.version,date:source.date,source:{main:source.main,soul:source.soul,manifest:source.manifest},
 difficulty:dg.name.map((name,i)=>({id:i+1,name,suffix:dg.sfx[i],multiplier:dg.m[i],affixMultiplier:dg.x[i]})),
 chapter4:{stages:chapter4.stages,baseTier:9,t10:chapter4.t10,quality:{rolls:c2.quality.rolls,upgrade:c2.quality.up[c2.c4.ql-1],legendary:c2.quality.leg[c2.c4.ql-1]},advancedMaterialMultiplier:c2.advmat[c2.c4.ql-1],fixedStageEquipmentReward:false},
 coverage:{raidPools:8,raidGearLinks:487,chapter4GearLinks:224,chapter4GearIds:new Set([...refs].map(x=>x.split(':').at(-1))).size,gearRecords:Object.keys(rules.records).length,sets:rawSets.length},
 gs:{base:main.findLiteral('Bk'),classes:main.findLiteral('CC'),relative:main.findLiteral('TC')},
 ordinaryAffix:{main:soul.findLiteral('vG'),attack:soul.findLiteral('kx'),defense:soul.findLiteral('bG'),pierceWeaponTypes:['활','권총','라이플','샷건','수리검','롯드','악기']},
 difficultyAffix:{groups:[.5,.25,.25],note:'Library lists crit/crit damage/area and conditional pierce, while ordinary pool kx uses crit/cd/area. The server-only exact crit damage base and rounding are not verified.'}
};
assert.equal(projection.chapter4.advancedMaterialMultiplier,8);
assert.equal(projection.chapter4.quality.upgrade,.55);assert.equal(projection.chapter4.quality.legendary,.2);
sets.version=source.version;sets.reviewedAt=source.date;sets.source={...source.main,symbol:'RO_GSET'};
sets.policy='V0.20.0 客戶端套裝表：同一格任一物品即可；終局套裝只要求物品 ID 與最低 Tier，副本品級、難度、品質不影響計件。實際伺服器結算仍待遊戲驗證。';
if(process.argv.includes('--write')){
 fs.writeFileSync(path.join(root,'src/data/hans-equipment-difficulty.json'),JSON.stringify(projection,null,2)+'\n');
 fs.writeFileSync(path.join(root,'src/data/hans-gear-sets.json'),JSON.stringify(sets,null,2)+'\n');
}else assert.deepEqual(require('../src/data/hans-equipment-difficulty.json'),projection);
console.log(JSON.stringify(projection.coverage));console.log('Chapter 4',JSON.stringify(projection.chapter4));
