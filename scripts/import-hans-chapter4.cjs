// Chapter 4 incremental import. Preserve previously audited chapters and other sources.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {createHash}=require('node:crypto'), ts=require('typescript');
const {inspect}=require('./hans-static.cjs');
const root=path.resolve(__dirname,'..');
const source=require('../docs/HANS_CHAPTER4_SOURCE.json');
function read(entry){
 const b=fs.readFileSync(path.join(root,'evidence',entry.directory,entry.file));
 assert.equal(createHash('sha256').update(b).digest('hex'),entry.sha256,entry.file);
 return b.toString('utf8');
}
const main=inspect(read(source.main),source.main.file);
const soul=inspect(read(source.soul),source.soul.file);
const manifest=JSON.parse(read(source.manifest));
const get=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const put=(f,d,indent=2)=>fs.writeFileSync(path.join(root,f),JSON.stringify(d,null,indent)+'\n');
const catalog=get('public/data/catalog.json');
const labels=get('src/data/hans-stat-labels.json');
const zhDictionary=soul.findLiteral('aA'), generalDictionary=soul.findLiteral('KI');
for(const statement of soul.ast.statements){
 const call=ts.isExpressionStatement(statement)&&statement.expression;
 if(!call||!ts.isCallExpression(call)||call.expression.getText(soul.ast)!=='Object.assign')continue;
 const [target,...tables]=call.arguments;
 const dest=target?.getText(soul.ast)==='aA'?zhDictionary:target?.getText(soul.ast)==='KI'?generalDictionary:null;
 if(dest)for(const table of tables)Object.assign(dest,soul.literal(table));
}
const zh=name=>zhDictionary[name]||generalDictionary[name]||name;
const image=(id,officialPath)=>officialPath?{assetId:String(id),officialPath,rights:'not-cleared',renderAllowed:false}:null;
const stageRules=soul.findLiteral('yW'), later=main.findLiteral('RO_C2T');
const definitions=main.findLiteral('xe').filter(s=>s.chapter===4);
assert.deepEqual(definitions.map(s=>s.id),['c4_juperos','c4_kiel','c4_biolab','c4_biolab3']);
const newStages=definitions.map((def,i)=>{
 const rule=stageRules[def.id],laps=later[def.id];
 assert.equal(rule.chapter,4);
 assert.deepEqual(laps.map(l=>l.gate),[8000,8600,9200,9800,10400,11000]);
 assert.ok(laps.every(l=>l.tier===9&&l.mult===2));
 assert.equal(manifest.maps[rule.map],'maps/'+rule.map+'/map.json');
 const normalMonsterIds=[...new Set(rule.waves.flatMap(w=>w.pool))];
 const bossMonsterIds=[...rule.bosses.map(b=>b.id),...(rule.intruder?[rule.intruder.id]:[])];
 return {id:def.id,name:zh(def.name),tier:def.tier,gsMin:def.gsMin,levels:def.levels,chapter:4,
  image:image(rule.map,'maps/'+rule.map+'/minimap.png'),
  lapTiers:laps.map(l=>l.tier),lapGS:laps.map(l=>l.gate),lapHp:laps.map(l=>l.hp),lapDamage:laps.map(l=>l.dmg),
  open:false,season:false,story:false,planned:true,normalMonsterIds,bossMonsterIds,
  ...(rule.intruder&&{intruderBossId:rule.intruder.id}),
  ...(rule.duo&&{duoBossIds:rule.duo.ids,duoName:zh(rule.duo.name)}),
  runLengthSeconds:rule.runLength,unlockAfterStageId:i?definitions[i-1].id:'c3_thanatos',
  candidatePoolCount:normalMonsterIds.length,candidateBossCount:bossMonsterIds.length,
  provenance:{stage:'official',monsterPool:'official'}};
});
const stageIds=new Set(newStages.map(s=>s.id));
const membership=new Map();
for(const stage of newStages)for(const [ids,boss] of [[stage.normalMonsterIds,false],[stage.bossMonsterIds,true]])for(const id of ids){
 if(!membership.has(id))membership.set(id,[]);
 membership.get(id).push({stageId:stage.id,boss,verified:true,verificationState:'official'});
}
assert.equal(membership.size,41);
const monsterDefs=new Map(soul.calls(['be'],ts.isObjectLiteralExpression).map(r=>[r.args[0].id,r.args[0]]));
const newMonsters=[...membership].map(([id,refs])=>{
 const m=monsterDefs.get(id);assert.ok(m,id);
 assert.ok([m.level,m.hp,m.damage,m.exp].every(Number.isFinite),id);
 const name=zh(m.name);
 return {id,name,originalName:m.name,boss:!!m.boss,stages:refs.map(r=>({id:r.stageId,boss:r.boss,verified:true})),sprite:null,
  stats:{level:m.level,hp:m.hp,damage:m.damage,exp:m.exp},
  bossRank:m.boss==='mvp'?'mvp':m.boss==='mini'?'mini':'normal',
  fieldProvenance:{name:name!==m.name?'official':'candidate',stage:'official',stats:'official'}};
});
const evidence=key=>({file:source.soul.file,hash:source.soul.sha256,kind:'hans-static-registration',key});
const sourceFor=(id,key,rawRate)=>({sourceType:'monsterDrop',monsterId:id,stageRefs:membership.get(id),
 ...(rawRate!==undefined&&{rawRate}),verificationState:'official',evidence:evidence(key)});
const modifierStats={Y:'damageMult',aa:'haste',ga:'speedMult',Ue:'maxHp',la:'armor',ca:'damageReduction',
 Ee:'critChance',ua:'flee',ja:'areaMult',ro:'projSpeedMult',mt:'regen',Lt:'bossUndeadMult',Js:'stunChance',mn:'zenyMult',
 zt:'doubleChance',ls:'bossEliteMult',Fn:'expMult',Dd:'potionMult',rl:'pickupRadius',Ls:'maxHpPct',Ks:'castHaste',za:'critMult',
 _u:'agi',qd:'str',Oy:'vit',Sp:'int',Uy:'dex',NA:'luk',jA:'extraProjectiles',ON:'pierceChance',HA:'revives',bu:'regenMoving',
 Ld:'regenStill',Zr:'lowHpDamage',IA:'dotDmg'};
const flat=new Set(['maxHp','armor','str','agi','vit','int','dex','luk','revives','extraProjectiles']);
const effects=row=>row.effectCalls.filter(e=>e?.fn!=='RO_CMB').map(e=>{
 assert.ok(e&&modifierStats[e.fn]&&Number.isFinite(e.value),JSON.stringify(e));
 return {stat:modifierStats[e.fn],value:e.value};
});
const formatEffect=({stat,value})=>{
 const unit=flat.has(stat)?'':stat.startsWith('regen')?' HP/s':'%';
 const n=Number((unit==='%'?100*value:value).toFixed(2));
 return (labels[stat]?.label||stat)+' '+(n>=0?'+':'')+n+unit;
};
const registrations=soul.calls(['Me','Z','re','wr']);
const allCards=registrations.filter(r=>r.op==='Me');
const lastCard=new Map(allCards.map(r=>[r.args[1],r.args[0]]));
const chapter4Cards=allCards.filter(r=>membership.has(r.args[1]));
assert.equal(chapter4Cards.length,17);
const floorRank=new Map();
for(const stage of main.findLiteral('xe')){
 const bosses=stageRules[stage.id]?.bosses||[];
 for(const b of bosses.slice(0,-1))if(!floorRank.has(b.id))floorRank.set(b.id,'mini');
 if(bosses.length)floorRank.set(bosses.at(-1).id,'mvp');
}
const newCards=chapter4Cards.map(row=>{
 const [id,monsterId,equipSlot]=row.args;
 assert.equal(lastCard.get(monsterId),id,'card map '+monsterId);
 const asset=manifest.cards[id];assert.ok(asset?.name&&asset.image,id);
 const m=monsterDefs.get(monsterId), numerical=effects(row);
 const translated=zh(asset.name),name=translated!==asset.name?translated:zh(m.name)+'卡片';
 return {id,name,originalName:asset.name,monsterId,equipSlot,bonuses:numerical.map(formatEffect),effects:numerical,
  bossRank:m.boss==='mvp'?'mvp':m.boss==='mini'?'mini':'normal',gsFloorRank:floorRank.get(monsterId)||'normal',
  tags:[],sources:[sourceFor(monsterId,'Me:'+id)],image:image(id,asset.image),
  fieldProvenance:{registration:'official',name:'official',effects:'official'}};
});
const newCardIds=new Set(newCards.map(c=>c.id));
const newItemSources=new Map();
for(const [id] of membership){
 const drops=soul.findLiteral('UA')[id];assert.ok(drops?.length,id);
 for(const {id:itemId,rate} of drops){
  assert.ok(Number.isFinite(rate),itemId);
  if(!newItemSources.has(itemId))newItemSources.set(itemId,[]);
  newItemSources.get(itemId).push(sourceFor(id,'UA:'+id+':'+itemId,rate));
 }
}
assert.equal(newItemSources.size,210);
assert.equal([...newItemSources.values()].flat().length,224);
const oldItems=new Map(catalog.items.map(i=>[i.id,i]));
const itemIds=new Set(newItemSources.keys());
const itemReg=new Set(registrations.filter(r=>r.op!=='Me').map(r=>r.args[0]));
for(const id of itemIds)assert.ok(oldItems.has(id)&&itemReg.has(id)&&manifest.items[id],id);
const items=catalog.items.map(i=>{
 const sources=i.sources.filter(s=>!membership.has(s.monsterId));
 return newItemSources.has(i.id)?{...i,sources:[...sources,...newItemSources.get(i.id)]}:i;
});
function nested(client,ancestor,name){
 const found=[];
 function visit(n){if(ts.isVariableDeclaration(n)&&ts.isIdentifier(n.name)&&n.name.text===name)found.push(client.literal(n.initializer));ts.forEachChild(n,visit);}
 visit(client.declarations.get(ancestor));assert.equal(found.length,1,name);return found[0];
}
const meta=nested(soul,'RO_CMB','T');
let runtime;
function visit(n){if(ts.isCallExpression(n)&&ts.isParenthesizedExpression(n.expression)){
 const e=n.expression.expression;if(ts.isFunctionExpression(e)&&e.name?.text==='cmRuntime')runtime=main.literal(n.arguments[0]);
}ts.forEachChild(n,visit);}
visit(main.ast);
const abilityData=get('src/data/hans-card-abilities.json');
const specialIds=chapter4Cards.filter(r=>r.effectCalls.some(e=>e?.fn==='RO_CMB')).map(r=>r.args[0]);
assert.equal(specialIds.length,7);
for(const id of specialIds){
 const {d:discovery,ls:lifesteal,low:lowHpDamage,bc:burnCrit}=meta[id];
 assert.equal(runtime[id].length,17);assert.equal(meta[id].zh.length,17);
 abilityData[id]={discovery,lifesteal,lowHpDamage,burnCrit,levels:runtime[id]};
}
const model=get('src/data/hans-card-model.json');
for(const key of ['MX','MV2']){
 const table=nested(main,'RO_CARDFLOOR',key);
 for(const id of specialIds){assert.equal(table[id].length,17);model[key][id]=table[id];}
}
const chapterMap=nested(main,'RO_CARDFLOOR','CHM');
for(const id of membership.keys()){assert.equal(chapterMap[id],4);model.CHM[id]=4;}
assert.deepEqual(model.RF,nested(main,'RO_CARDFLOOR','RF'));
assert.deepEqual(model.MC,nested(main,'RO_CARDFLOOR','MC'));
const cardTier=nested(main,'RO_CARDFLOOR','CL');
const fusion=get('src/data/hans-card-fusion.json');
for(const card of newCards){
 const rank=cardTier[card.id]||'normal';
 assert.equal(rank,card.bossRank,card.id);
 for(const tier of ['mini','mvp'])fusion.tiers[tier]=fusion.tiers[tier].filter(id=>id!==card.id);
 if(rank!=='normal')fusion.tiers[rank].push(card.id);
}
for(const tier of ['mini','mvp'])fusion.tiers[tier].sort((a,b)=>a-b);
assert.deepEqual(main.findLiteral('RO_LAPC').plus.mult,{normal:fusion.multipliers.normal,mini:fusion.multipliers.mini,mvp:fusion.multipliers.mvp});
fusion.chapter4TierSource={version:source.version,sha256:source.main.sha256,kind:'client CL; server availability not verified'};
const xp=get('src/data/hans-experience.json');
xp.stages=xp.stages.filter(s=>!stageIds.has(s.id));
for(const stage of newStages){
 const r=stageRules[stage.id];
 for(const id of [...stage.normalMonsterIds,...r.bosses.map(b=>b.id)]){const m=monsterDefs.get(id);xp.monsters[id]={level:m.level,exp:m.exp};}
 xp.stages.push({id:stage.id,name:stage.name,season:false,gs:stage.lapGS,
  waves:r.waves.map(w=>({from:w.from,to:w.to,rate:w.perSecond,maxAlive:w.maxAlive,pool:w.pool})),
  bosses:r.bosses.map(b=>({time:b.t,id:b.id})),jobCap:r.jobCap,jobExp:r.jobExp,
  bossEase:r.bossEase,laterChapterBase:later[stage.id].map(l=>l.mult),pending:true});
}
xp.chapter4Source={version:source.version,main:source.main,soul:source.soul};
catalog.stages=[...catalog.stages.filter(s=>!stageIds.has(s.id)),...newStages];
catalog.monsters=[...catalog.monsters.filter(m=>!membership.has(m.id)),...newMonsters].sort((a,b)=>a.name.localeCompare(b.name,'zh'));
catalog.cards=[...catalog.cards.filter(c=>!newCardIds.has(c.id)),...newCards].sort((a,b)=>a.id-b.id);
catalog.items=items;
catalog.generatedAt=source.date;
catalog.official.chapter4={main:source.main,soul:source.soul,manifest:source.manifest};
catalog.sourceVersion='HANS V0.18.0 基礎圖鑑 · 第四章 V0.20.0';
assert.equal(catalog.stages.length,25);assert.equal(catalog.monsters.length,314);
assert.equal(catalog.cards.length,275);assert.equal(catalog.items.length,743);
put('public/data/catalog.json',catalog);
put('src/data/hans-card-abilities.json',abilityData);
put('src/data/hans-card-model.json',model);
put('src/data/hans-card-fusion.json',fusion);
put('src/data/hans-experience.json',xp,0);
console.log(JSON.stringify({stages:newStages.length,monsters:newMonsters.length,cards:newCards.length,abilities:specialIds.length,gearIds:newItemSources.size,dropLinks:[...newItemSources.values()].flat().length,namesPending:newMonsters.filter(m=>m.fieldProvenance.name!=='official').map(m=>[m.id,m.name])}));
