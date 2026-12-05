// Re-audit all registered wiki cards/equipment and live Chapter 4 rules against SHA-pinned public V0.21.0 snapshots.
// No evaluation of upstream JavaScript, no account access, no raw source committed.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),ts=require('typescript');
const {inspect}=require('./hans-static.cjs');
const root=path.resolve(__dirname,'..'),src=require('../docs/HANS_V0210_SOURCE.json');
const dir=process.argv.find(x=>x.startsWith('--snapshot='))?.slice(11)||path.join(root,'evidence',src.directory);
const write=process.argv.includes('--write');
function read(k){const b=fs.readFileSync(path.join(dir,src[k].file));assert.equal(crypto.createHash('sha256').update(b).digest('hex'),src[k].sha256,k);return b.toString('utf8')}
const main=inspect(read('main'),'main'),soul=inspect(read('soul'),'soul'),manifest=JSON.parse(read('manifest'));
const get=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const put=(f,v,indent=2)=>{if(write)fs.writeFileSync(path.join(root,f),JSON.stringify(v,null,indent)+'\n');else assert.deepEqual(get(f),v,f+' projection drift')};
function nested(c,ancestor,name){const found=[];function visit(n){if(ts.isVariableDeclaration(n)&&n.name.getText(c.ast)===name)found.push(c.literal(n.initializer));ts.forEachChild(n,visit)}visit(c.declarations.get(ancestor));assert.equal(found.length,1,name);return found[0]}
let c4,library,rawSets,setStats,raidPreview,runtime,fusionPreview;
function walk(n){
 if(ts.isCallExpression(n)&&ts.isParenthesizedExpression(n.expression)&&ts.isFunctionExpression(n.expression.expression)){
  const name=n.expression.expression.name?.text;
  if(name==='c4Client')c4=main.literal(n.arguments[0]);
  if(name==='cmRuntime')runtime=main.literal(n.arguments[0]);
  if(name==='gsetClient'){rawSets=main.literal(n.arguments[2]);setStats=main.literal(n.arguments[3]);}
 }
 if(ts.isPropertyAssignment(n)&&ts.isObjectLiteralExpression(n.initializer)){
  const name=n.name.text??n.name.getText(main.ast),t=n.initializer.getText(main.ast);
  if(name==='D'&&t.startsWith('{"raids":{"r1"'))raidPreview=main.literal(n.initializer).raids;
  if(name==='c2'&&t.startsWith('{"unlock":{"stage":"maze"'))library=main.literal(n.initializer).c4;
  if(name==='c4'&&t.startsWith('{"cls":{"4357"'))fusionPreview=main.literal(n.initializer);
 }
 ts.forEachChild(n,walk);
}
walk(main.ast);assert.ok(c4&&library&&rawSets&&setStats&&raidPreview&&runtime&&fusionPreview);
const cardClass=nested(main,'RO_CARDFLOOR','C4C'),cardMultipliers=nested(main,'RO_CARDFLOOR','C4K');
assert.deepEqual(cardClass,fusionPreview.cls);assert.deepEqual(cardMultipliers,fusionPreview.k);
assert.equal(Object.keys(cardClass).length,17);
const stages=soul.findLiteral('yW'),drops=soul.findLiteral('UA'),laps=main.findLiteral('RO_C2T'),dg=main.findLiteral('RO_DGC');
const cat=get('public/data/catalog.json'),rules=get('src/data/hans-equipment-rules.json'),raid=get('src/data/hans-raids.json'),sets=get('src/data/hans-gear-sets.json');
const mod={Y:'damageMult',aa:'haste',ga:'speedMult',Ue:'maxHp',la:'armor',ca:'damageReduction',Ee:'critChance',ua:'flee',ja:'areaMult',ro:'projSpeedMult',mt:'regen',Lt:'bossUndeadMult',Js:'stunChance',mn:'zenyMult',zt:'doubleChance',ls:'bossEliteMult',Fn:'expMult',Dd:'potionMult',rl:'pickupRadius',Ls:'maxHpPct',Ks:'castHaste',za:'critMult',_u:'agi',qd:'str',Oy:'vit',Sp:'int',Uy:'dex',NA:'luk',jA:'extraProjectiles',ON:'pierceChance',HA:'revives',bu:'regenMoving',Ld:'regenStill',Zr:'lowHpDamage',IA:'dotDmg'};
const regs=new Map(soul.calls(['Me']).map(r=>[r.args[0],r]));
for(const c of cat.cards){const r=regs.get(c.id);assert.ok(r,c.id);assert.equal(c.equipSlot,r.args[2],c.id);assert.equal(c.monsterId,r.args[1],c.id);assert.deepEqual(c.effects,r.effectCalls.filter(x=>x?.fn!=='RO_CMB').map(x=>({stat:mod[x?.fn],value:x?.value})),c.id);assert.equal(c.image?.officialPath,manifest.cards[c.id]?.image,c.id);}
const notCatalog=[...regs.keys()].filter(id=>!cat.cards.some(c=>c.id===id));assert.deepEqual(notCatalog,[4988]);
const gearIds=new Set(soul.calls(['Z','re','wr']).map(r=>r.args[0]));assert.deepEqual([...gearIds].sort((a,b)=>a-b),cat.items.map(i=>i.id).sort((a,b)=>a-b));
assert.ok(cat.items.every(i=>manifest.items[i.id]));
const fixed=soul.findLiteral('s6');for(const [id,r] of Object.entries(rules.records))assert.deepEqual(r.fixed,fixed[id]||[],id);
for(const [client,key,value] of [[main,'gC',rules.defBySlot],[main,'pC',rules.weaponWeights],[main,'fC',rules.weaponMagicRatio],[soul,'_W',rules.weaponRange],[soul,'NN',rules.weaponGrowth]])assert.deepEqual(client.findLiteral(key),value,key);
assert.deepEqual(Object.fromEntries(soul.declarations.get('o6').properties.map(p=>[p.name.text,soul.literal(p.initializer.elements[1])])),rules.fixedValues);
assert.deepEqual(soul.declarations.get('Pp').expression.expression.elements.map(n=>soul.literal(n).baseMult),rules.qualityBase);
for(const [key,name] of [['base','Bk'],['classes','CC'],['relative','TC']])assert.deepEqual(cat.lapRules.scoring[key],main.findLiteral(name),key);
const monsterDefs=new Map(soul.calls(['be'],ts.isObjectLiteralExpression).map(r=>[r.args[0].id,r.args[0]]));
let monsterStats=0;for(const mon of cat.monsters){const r=monsterDefs.get(mon.id);if(r&&mon.stats){monsterStats++;for(const k of ['level','hp','damage','exp'])assert.equal(mon.stats[k],r[k],mon.id+':'+k);}}
let rawDropCount=0;for(const i of cat.items)for(const r of i.sources)if(r.sourceType==='monsterDrop'&&r.evidence?.key?.startsWith('UA:')){assert.equal(r.rawRate,drops[r.monsterId]?.find(d=>d.id===i.id)?.rate,i.id+':'+r.monsterId);rawDropCount++}
const itemIds=new Set(cat.items.map(i=>i.id));
const expected=new Set(cat.stages.filter(st=>st.id!=='prt_castle').flatMap(st=>{const x=stages[st.id];if(!x)return [];return [...new Set([...x.waves.flatMap(w=>w.pool),...x.bosses.map(b=>b.id),...(x.intruder?[x.intruder.id]:[])])].flatMap(id=>(drops[id]||[]).filter(r=>itemIds.has(r.id)).map(r=>[st.id,id,r.id].join(':')))}));
const actual=new Set(cat.items.flatMap(i=>i.sources.filter(s=>s.sourceType==='monsterDrop').flatMap(s=>s.stageRefs.filter(r=>r.verified&&r.stageId!=='prt_castle').map(r=>[r.stageId,s.monsterId,i.id].join(':')))));
assert.deepEqual([...actual].sort(),[...expected].sort());
for(const r of raid.raids){assert.deepEqual([...r.gear].sort((a,b)=>a-b),[...raidPreview[r.id].pool].sort((a,b)=>a-b));assert.equal(r.tier,raidPreview[r.id].tier)}
const label=(k,v)=>{const [,type,name]=setStats[k];return type==='pct'?name+' +'+Number((v*100).toFixed(1))+'%':name+' +'+v};
for(const s of rawSets){const o=sets.sets.find(x=>x.id===s.id);assert.ok(o);assert.equal(s.tier,o.tier);assert.deepEqual(s.pieces,o.pieces.map(p=>p.map(x=>x.id)));assert.deepEqual(Object.entries(s.bonus).map(([n,b])=>({pieces:+n,effects:Object.entries(b).map(([k,v])=>label(k,v))})),o.bonuses,s.id);}
assert.equal(rawSets.length,16);
const meta=nested(soul,'RO_CMB','T'),abilities=get('src/data/hans-card-abilities.json'),model=get('src/data/hans-card-model.json'),oldDescriptions=get('src/data/hans-mvp-descriptions.json');
const known=Object.keys(abilities);assert.equal(known.length,42);
for(const id of known){const a=meta[id];assert.ok(a&&runtime[id]?.length===17,id);abilities[id]={discovery:a.d,...(a.ls&&{lifesteal:a.ls}),...(a.low&&{lowHpDamage:a.low}),...(a.bc!==undefined&&{burnCrit:a.bc}),levels:runtime[id]};}
const descriptions=Object.fromEntries(known.map(id=>[id,meta[id].zh]));
for(const [id,levels] of Object.entries(descriptions)){assert.equal(levels.length,17,id);assert.ok(levels.every(t=>typeof t==='string'&&t.includes('尋寶率')),id)}
for(const k of ['MX','MV2','CHM','RF','MC']){const t=nested(main,'RO_CARDFLOOR',k);if(k==='MX'||k==='MV2')delete t[4988];model[k]=t;}
const fusion=get('src/data/hans-card-fusion.json');for(const [id,cls] of Object.entries(cardClass)){for(const k of ['mini','mvp','hidden'])fusion.tiers[k]=fusion.tiers[k].filter(x=>x!==+id);if(cls!=='normal')fusion.tiers[cls].push(+id);}
for(const k of ['mini','mvp','hidden'])fusion.tiers[k].sort((a,b)=>a-b);
fusion.chapter4TierSource={version:src.version,sha256:src.main.sha256,kind:'client C4C / C4K; server fees and eligibility not reverified'};
const xp=get('src/data/hans-experience.json');
for(const [id,m] of Object.entries(xp.monsters)){const r=monsterDefs.get(id);assert.ok(r,id);for(const k of ['level','exp'])assert.equal(m[k],r[k],id+':'+k);}
for(const stage of cat.stages.filter(s=>c4.stages.includes(s.id))){
 const rows=laps[stage.id];assert.deepEqual(rows.map(r=>r.gate),c4.gates[stage.id]);assert.deepEqual(rows.map(r=>r.gate),library.gates[stage.id]);
 assert.deepEqual(rows.map(r=>r.tier),c4.loot.map(r=>r.tier));assert.deepEqual(rows.map(r=>r.tier),library.loot.map(r=>r.tier));assert.deepEqual(rows.map(r=>r.cnt),c4.cnt[stage.id]);
 assert.equal(stages[stage.id].reward,undefined);
 stage.lapGS=rows.map(r=>r.gate);stage.gsMin=rows[0].gate;stage.lapTiers=rows.map(r=>r.tier);stage.lapHp=rows.map(r=>r.hp);stage.lapDamage=rows.map(r=>r.dmg);stage.open=true;stage.planned=false;
 const x=xp.stages.find(s=>s.id===stage.id);assert.ok(x);x.gs=stage.lapGS;x.laterChapterBase=rows.map(r=>r.mult);x.lapCount=rows.map(r=>r.cnt);x.pending=false;
}
assert.deepEqual(c4.loot.map(r=>r.t10),library.loot.map(r=>r.t10));
const live={version:src.version,source:{main:src.main,soul:src.soul,manifest:src.manifest},cards:{classes:cardClass,multipliers:cardMultipliers},chapter4:{stages:c4.stages,loot:library.loot,advancedMaterialMultiplier:library.adv,gates:c4.gates,count:c4.cnt,enhanced:{clientEnabled:c4.c4x.on,pick:c4.c4x.pick,id:6,name:dg.name[5],suffix:dg.sfx[5],multiplier:dg.m[5],affixMultiplier:dg.x[5]},fixedStageEquipmentReward:false},coverage:{cards:cat.cards.length,unmappedCards:notCatalog,items:cat.items.length,gearRecords:Object.keys(rules.records).length,monsterStats,xpMonsters:Object.keys(xp.monsters).length,rawDropCount,dropLinks:actual.size,chapter4GearLinks:[...actual].filter(r=>r.startsWith('c4_')).length,raidLinks:raid.raids.reduce((n,r)=>n+r.gear.length,0),sets:rawSets.length}};
assert.deepEqual(dg.m.slice(0,5),[1.05,1.07,1.09,1.11,1.13]);assert.deepEqual(dg.x.slice(0,5),[.7,1.1,1.5,1.9,2.3]);
cat.official.chapter4Live={main:src.main,soul:src.soul,manifest:src.manifest};cat.sourceVersion='HANS V0.18.0 基礎圖鑑 · 第四章 V0.21.0'+(cat.official.v0220?' · V0.22.0 核對':'');xp.chapter4Source={version:src.version,main:src.main,soul:src.soul};
sets.version=src.version;sets.reviewedAt=src.date;sets.source={...src.main,symbol:'RO_GSET'};sets.policy=sets.policy.replace('V0.20.0','V0.21.0');
const bal=get('public/data/balance.json');if(!bal.releases.some(r=>r.version===src.version))bal.releases.unshift({version:src.version,date:src.date,title:'第四章獎勵改版',notes:['第四章原卡強化，周目與合成倍率分級，MVP 與隱藏卡特殊能力調整。','一周目 T9；二／三周目 T10 升階率 1%／3%，每場每日各限一件；四至六周目全部 T10。','各關戰力門檻、品質與進階精煉材料分周目調整；節慶司儀四章一至三周目 T9、四至六周目 T10。'],pending:['公告列出五／六周目第四章強化 T10，當前客戶端啟用旗標為 false，實際可取得狀態待核。'],changes:[],families:[]});
put('src/data/hans-chapter4-live.json',live);put('public/data/catalog.json',cat);put('src/data/hans-card-model.json',model);put('src/data/hans-card-abilities.json',abilities);put('src/data/hans-mvp-descriptions.json',{reviewedAt:src.date,version:src.version,soulSha256:src.soul.sha256,descriptions});put('src/data/hans-card-fusion.json',fusion);put('src/data/hans-experience.json',xp,0);put('src/data/hans-gear-sets.json',sets);put('public/data/balance.json',bal);
console.log(JSON.stringify(live.coverage));console.log('V0.21.0 source audit passed');
