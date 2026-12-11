#!/usr/bin/env node
// HANS-only static catalog importer. Reads locally reviewed, gitignored game snapshots.
// The upstream game JavaScript is NEVER executed, copied, or bundled into the wiki.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
const statLabels = require('../src/data/hans-stat-labels.json');
const equipmentRules = require('../src/data/hans-equipment-rules.json');
const audit = JSON.parse(fs.readFileSync(path.join(root, 'docs/HANS_SOURCE_AUDIT.json'), 'utf8'));
const directory = path.resolve(process.argv[2] || path.join(root, audit.snapshotDirectory));
const sha = data => crypto.createHash('sha256').update(data).digest('hex');
function readAudited(entry) {
  const data = fs.readFileSync(path.join(directory, entry.file));
  if (sha(data) !== entry.sha256) throw Error('HANS snapshot SHA mismatch: ' + entry.file);
  return data.toString('utf8');
}
const mainJs = readAudited(audit.hans.main);
const soulJs = readAudited(audit.hans.soul);
const manifest = JSON.parse(readAudited(audit.hans.manifest));

const {inspect} = require('./hans-static.cjs');
const soul = inspect(soulJs, 'hans-soul.js');
const main = inspect(mainJs, 'hans-main.js');
const equipment = new Map();
const cards = new Map();
const officialTranslations = soul.findLiteral('aA');
const generalTranslations = soul.findLiteral('KI');
if (!officialTranslations || !generalTranslations || !manifest.items || !manifest.cards) throw Error('Missing HANS item names');
const zh = raw => officialTranslations[raw] || generalTranslations[raw] || raw;
const equipmentNames = {13169: "雷霆手槍"};
const name = (id, dictionary) => {
  const original = dictionary[id]?.name;
  if (typeof original !== 'string' || !original.length) return null;
  return {original, translated: dictionary===manifest.items&&equipmentNames[id] || zh(original)};
};
const evidence = (file, key) => ({file, hash: (file===audit.hans.main.file?audit.hans.main:audit.hans.soul).sha256, kind:'hans-static-registration', key});
const artRecord = (id, source) => source ? ({assetId:String(id),officialPath:source,rights:'not-cleared',renderAllowed:false}) : null;
// HANS custom modifiers are the gameplay truth; manifest descriptions are classic RO flavor text.
const modifiers={
 Y:['傷害','%'],aa:['急速','points'],ga:['移動速度','%'],Ue:['HP','flat'],la:['護甲','flat'],
 ca:['減傷','%'],Ee:['爆擊率','%'],ua:['迴避','%'],ja:['攻擊範圍','%'],ro:['投射物速度','%'],
 mt:['HP 回復','hpsec'],Lt:['Boss／不死系傷害','%'],Js:['命中暈眩率','%'],mn:['Zeny 獲得','%'],
 zt:['雙重施法率','%'],ls:['Boss／菁英傷害','%'],Fn:['EXP 獲得','%'],Dd:['藥水回復','%'],
 rl:['拾取範圍','%'],Ls:['最大 HP','%'],Ks:['詠唱速度','points'],za:['爆擊傷害','%'],
 _u:['AGI','flat'],qd:['STR','flat'],Oy:['VIT','flat'],Sp:['INT','flat'],Uy:['DEX','flat'],
 jA:['額外投射物','flat'],ON:['穿透率','%'],HA:['每局復活次數','flat'],bu:['移動中 HP 回復','hpsec'],
 Zr:['低 HP 時傷害','%'],IA:['持續傷害','%']
};
const display = value => Number.isInteger(value)?String(value):String(Number(value.toFixed(2)));
function actualBonuses(row){
 return row.effectCalls.flatMap(effect => {
  if(!effect || !modifiers[effect.fn] || typeof effect.value!=='number') return [];
  const [fallback,unit]=modifiers[effect.fn];
  const label=statLabels[scoringStats[effect.fn]]?.label??fallback;
  const n=unit==='%'||unit==='points'?effect.value*100:effect.value;
  return [label+' '+(n>=0?'+':'')+display(n)+(unit==='%'?'%':unit==='hpsec'?' HP/s':'')];
 });
}
const registrations = soul.calls(['Z', 're', 'wr', 'Me']);
const scoringStats={Y:'damageMult',aa:'haste',ga:'speedMult',Ue:'maxHp',la:'armor',
 ca:'damageReduction',Ee:'critChance',ua:'flee',ja:'areaMult',ro:'projSpeedMult',
 mt:'regen',Lt:'bossUndeadMult',Js:'stunChance',mn:'zenyMult',zt:'doubleChance',
 ls:'bossEliteMult',Fn:'expMult',Dd:'potionMult',rl:'pickupRadius',
 Ls:'maxHpPct',Ks:'castHaste',za:'critMult',_u:'agi',qd:'str',
 Oy:'vit',Sp:'int',Uy:'dex',jA:'extraProjectiles',ON:'pierceChance',
 HA:'revives',bu:'regenMoving',Zr:'lowHpDamage',IA:'dotDmg'};
function registeredEffects(row){
 return row.effectCalls.map(effect=>{
  if(!effect || !Object.prototype.hasOwnProperty.call(scoringStats,effect.fn) || !Number.isFinite(effect.value))
   throw Error('Unscored HANS card modifier: '+JSON.stringify(effect));
  return {stat:scoringStats[effect.fn],value:effect.value};
 });
}
// The game builds kW with Object.fromEntries, so the last registration wins for a monster.
const cardIdByMonster = new Map(registrations.filter(row=>row.op==='Me').map(row=>[row.args[1],row.args[0]]));
for (const row of registrations) {
  const [id, slotOrMonster, numberOrSlot, bonusesOrBase, extra] = row.args;
  if (row.op === 'Me') {
    const itemName = name(id, manifest.cards);
    if (!itemName) continue;
    cards.set(id, {id, name:itemName.translated, originalName:itemName.original,
      monsterId:slotOrMonster, equipSlot:numberOrSlot, bonuses:actualBonuses(row),
      effects:registeredEffects(row),tags:[], sources:[], image:artRecord(id,manifest.cards[id].image),
      fieldProvenance:{registration:'official',name:'official',effects:'official'}});
    continue;
  }
  const itemName = name(id, manifest.items);
  if (!itemName) continue;
  const existing = equipment.get(id) || {id, name:itemName.translated, originalName:itemName.original,
    slot:slotOrMonster, jobs:[], gender:null, bonuses:actualBonuses(row),
    sources:[], image:artRecord(id,manifest.items[id].art || manifest.items[id].icon),
    icon:artRecord(id,manifest.items[id].icon),fieldProvenance:{registration:'official',name:'official'}};
  existing.slot = slotOrMonster;
  if (row.op === 're') {
    existing.bonuses = [];
    existing.baseStats = bonusesOrBase || null;
    if (extra?.jobs) existing.jobs = extra.jobs;
  } else if (row.op === 'wr') {
    existing.starter = true;
    if (numberOrSlot?.jobs) existing.jobs = numberOrSlot.jobs;
  } else {
    existing.bonuses = actualBonuses(row);
    if (extra?.jobs) existing.jobs = extra.jobs;
    if (extra?.starter) existing.starter = true;
    if (extra?.base) existing.baseStats = extra.base;
  }
  equipment.set(id,existing);
}
if (equipment.size < 350 || cards.size < 130) throw Error('HANS registrations incomplete: '+equipment.size+' / '+cards.size);

const stageDefs = main.findLiteral('xe');
const stageRules = soul.findLiteral('yW');
const dropTables = soul.findLiteral('UA');
const startingItems = soul.findLiteral('EW');
const lapConfig=main.findLiteral('RO_LAPC');
const raid=lapConfig?.raid;
if (!Number.isFinite(raid?.mult)||typeof raid.suffix!=='string'||!Array.isArray(raid.cards)||raid.cards.some(id=>!cards.has(id)))
 throw Error('Missing HANS raid-card registry');
const raidCards=new Set(raid.cards);
const chapter2Tiers=main.findLiteral('RO_C2T');
const baseWeights=main.findLiteral('Bk');
const classWeights=main.findLiteral('CC');
const relativeWeights=main.findLiteral('TC');
if (!Array.isArray(stageDefs) || stageDefs.length < 15 || !stageRules || !dropTables ||
    lapConfig?.max!==6 || lapConfig.cardStep!==1000000 || lapConfig.cardMult?.length!==6 ||
    !chapter2Tiers || !baseWeights || !classWeights || !relativeWeights)
  throw Error('HANS audited lap / scoring schema changed');
const floorSignature='const F={"mini":20,"mvp":30},M=[1,1.5,2,2.5,3,3.5],NO=new Set([4144])';
if(!mainJs.includes(floorSignature) || lapConfig.cardNoScale?.join(',')!=='4144' ||
   lapConfig.cardMult.join(',')!=='1,1.5,2,2.5,3,3.5')
  throw Error('HANS card GS floor / scaling audit differs from bundled source');
const liveJobs=[...soul.findLiteral('Mp'),...soul.findLiteral('vu'),...soul.findLiteral('RO_J3')];
const talentCatalog=JSON.parse(fs.readFileSync(path.join(root,'public/data/talents.json'),'utf8'));
const jobMap=new Map(liveJobs.map(job=>[job.id,job]));
const jobs=talentCatalog.jobs.map(job=>{
 const source=jobMap.get(job.sourceJobId||job.job);
 if(!source || !['melee','ranged','magic'].includes(source.scaling))throw Error('Missing HANS job scoring profile: '+job.job);
 return {id:job.job,name:job.name,rank:job.rank,scaling:source.scaling};
});
const lastFirstChapterTier=Math.max(...stageDefs.filter(s=>s.chapter!==2).map(s=>s.tier));
const standardStages=stageDefs.filter(s=>!s.chapter&&!s.special&&!stageRules[s.id].storyOnly);
const lastStandard=standardStages.at(-1);
const gsAt=(entry,n)=>{
 if(n===1)return entry.gsMin||0;
 if(entry.chapter===2)return chapter2Tiers[entry.id]?.[n-1]?.gate ?? null;
 if(stageRules[entry.id].storyOnly)return null;
 const index=standardStages.findIndex(s=>s.id===entry.id);
 if(index<0&&!entry.special)return null;
 const k=index<0?standardStages.length-1:index;
 const f=((n-2)*standardStages.length+k+1)/(standardStages.length*(lapConfig.max-1));
 return Math.ceil(lastStandard.gsMin*Math.pow(lapConfig.curve.gs,f));
};
const tierAt=(entry,n)=>{
 if(n===1&&entry.chapter!==2)return entry.tier;
 if(entry.chapter===2)return chapter2Tiers[entry.id]?.[n-1]?.tier ?? null;
 if(stageRules[entry.id].storyOnly)return null;
 return lastFirstChapterTier+n-1;
};
const bossMvp=new Set(),bossMini=new Set();
for(const entry of stageDefs){
 const bosses=stageRules[entry.id].bosses;
 if(bosses.length)bossMvp.add(bosses.at(-1).id);
 for(const boss of bosses.slice(0,-1))bossMini.add(boss.id);
}
const stageIds = new Map();
const memberStage = new Map();
function link(monsterId, stageId, boss) {
  if (!memberStage.has(monsterId)) memberStage.set(monsterId, new Map());
  memberStage.get(monsterId).set(stageId, boss);
}
const stages = stageDefs.map(entry => {
  const config = stageRules[entry.id];
  if (!config || !Array.isArray(config.waves) || !Array.isArray(config.bosses))
    throw Error('HANS stage data not statically verifiable: ' + entry.id);
  // The HANS map registry and stage config agree on this minimap location.
  // Reference the original host only; game images are never shipped with the wiki.
  const mapFile = manifest.maps?.[config.map];
  if (!/^[a-z0-9_]+$/.test(config.map||'') || mapFile !== `maps/${config.map}/map.json`)
    throw Error('HANS stage map is not in audited manifest: '+entry.id);
  const image = artRecord(config.map, mapFile.replace(/map\.json$/, 'minimap.png'));
  const normalMonsterIds = [...new Set(config.waves.flatMap(wave => Array.isArray(wave.pool) ? wave.pool : []))];
  const intruderBossId = config.intruder?.id;
  const bossMonsterIds = [...new Set([intruderBossId,...config.bosses.map(boss=>boss.id)].filter(Boolean))];
  for (const monster of normalMonsterIds) link(monster, entry.id, false);
  for (const monster of bossMonsterIds) link(monster, entry.id, true);
  const stage = {id:entry.id,name:zh(entry.name),tier:entry.tier,levels:entry.levels,image,
    chapter:entry.chapter===2?2:1,gsMin:entry.gsMin||0,
    lapTiers:Array.from({length:lapConfig.max},(_,index)=>tierAt(entry,index+1)),
    lapGS:Array.from({length:lapConfig.max},(_,index)=>gsAt(entry,index+1)),
    open:!entry.special&&!config.storyOnly,season:!!entry.special,story:!!config.storyOnly,planned:false,
    normalMonsterIds,bossMonsterIds,...(intruderBossId?{intruderBossId}:{}),candidatePoolCount:normalMonsterIds.length,
    candidateBossCount:bossMonsterIds.length,provenance:{stage:'official',monsterPool:'official'}};
  stageIds.set(stage.id,stage);
  return stage;
});
function dropStageRefs(monsterId) {
  return [...(memberStage.get(monsterId)?.entries() || [])]
    .filter(([stageId])=>!stageIds.get(stageId).story)
    .map(([stageId,boss]) => ({stageId,boss,verified:true,verificationState:'official'}));
}
for (const [monsterId, drops] of Object.entries(dropTables)) {
  if (!Array.isArray(drops)) continue;
  for (const drop of drops) {
    const item = equipment.get(drop.id);
    if (!item) continue;
    if (equipmentRules.records[String(item.id)]) item.bonuses = [];
    const refs = dropStageRefs(monsterId);
    item.sources.push({sourceType:'monsterDrop',monsterId,stageRefs:refs,
      rawRate:typeof drop.rate==='number'?drop.rate:null,
      verificationState:refs.length?'official':'candidate',evidence:evidence(audit.hans.soul.file,'UA:'+monsterId+':'+drop.id)});
  }
}
if (startingItems && typeof startingItems==='object') {
  for (const ids of Object.values(startingItems)) for (const id of ids || []) {
    const item=equipment.get(id);
    if (item && !item.sources.some(src=>src.sourceType==='starter'))
      item.sources.push({sourceType:'starter',detail:'角色初始裝備',monsterId:null,stageRefs:[],
        verificationState:'official',evidence:evidence(audit.hans.soul.file,'starter:'+id)});
  }
}
for(const item of equipment.values()) {
  if (item.starter && !item.sources.some(src=>src.sourceType==='starter'))
    item.sources.push({sourceType:'starter',detail:'角色初始裝備',monsterId:null,stageRefs:[],
      verificationState:'official',evidence:evidence(audit.hans.soul.file,'wr:'+item.id)});
  delete item.starter;
}
// The audited main killEnemy method rolls kW[enemy.id] for normal enemies and bosses.
// It suppresses story drops, including story instances of otherwise playable maps.
for (const card of cards.values()) {
  card.bossRank=bossMvp.has(card.monsterId)?'mvp':bossMini.has(card.monsterId)?'mini':'normal';
  const refs = cardIdByMonster.get(card.monsterId)===card.id
    ? dropStageRefs(card.monsterId) : [];
  card.sources = !refs.length&&raidCards.has(card.id)?[]:[{
    sourceType:'monsterDrop',monsterId:card.monsterId,stageRefs:refs,
    verificationState:refs.length?'official':'candidate',
    evidence:refs.length?evidence(audit.hans.main.file,'killEnemy:kW:'+card.id):evidence(audit.hans.soul.file,'Me:'+card.id)
  }];
  if(raidCards.has(card.id)){
    card.raid={mult:raid.mult,suffix:raid.suffix};
    card.nameAliases=[card.name+raid.suffix];
    card.sources.push({sourceType:'raid',monsterId:refs.length?null:card.monsterId,stageRefs:[],
      detail:'用戶端已登錄副本版本，實際開放、掉落與兌換以遊戲內為準。',
      verificationState:'candidate',evidence:evidence(audit.hans.main.file,'RO_LAPC.raid:'+card.id)});
  }
  const description = card.bonuses.join(' ').toLowerCase();
  if (/cooldown|recharge|冷卻/.test(description)) card.tags.push('cooldown');
  if (/critical|crit|爆擊/.test(description)) card.tags.push('crit');
  if (/damage|attack|傷害/.test(description)) card.tags.push('damage');
  if (/defense|reduction|防禦/.test(description)) card.tags.push('defense');
  if (/hp|生命/.test(description)) card.tags.push('hp');
}
const monsterIds = new Set([...memberStage.keys(), ...Object.keys(dropTables), ...[...cards.values()].map(card => card.monsterId)]);
const cardNameByMonster = new Map([...cards.values()].map(card => [card.monsterId,card.originalName.replace(/ Card$/,'')]));
const monsterNames={dumpling_child:'元宵童子',tarou_bite:'白鼠（撕咬）',tarou_burrow:'白鼠（鑽地）',tarou_plague:'白鼠（瘟疫）'};
const monsters = [...monsterIds].filter(Boolean).map(id => {
  const original = cardNameByMonster.get(id) || id.replace(/_/g,' ').replace(/\b\w/g,letter=>letter.toUpperCase());
  const translatedCard = zh(original+' Card');
  const translated = translatedCard !== original+' Card'
    ? translatedCard.replace(/(?:卡片|之卡)$/,'') : zh(original);
  const knownStages = [...(memberStage.get(id)?.entries() || [])];
  return {id,name:monsterNames[id]||translated, boss:knownStages.some(([,isBoss])=>isBoss),
    stages:knownStages.map(([stageId,boss])=>({id:stageId,boss,verified:true})),
    sprite:null,fieldProvenance:{name:'official',stage:'official'}};
}).sort((a,b)=>a.name.localeCompare(b.name,'zh'));
const catalog = {schemaVersion:2,server:'hans',generatedAt:audit.reviewedAt,
  sourceVersion:'HANS '+audit.reviewedAt,
  official:{main:audit.hans.main,soul:audit.hans.soul,manifest:audit.hans.manifest,baseUrl:audit.hans.baseUrl},
  policy:'HANS server only. Monster equipment table is sourced from HANS. Card drops follow the audited HANS killEnemy registry and non-story stage pools, including intruders. Lap tiers/GS and card effects derive from the audited HANS rules. No external game artwork shipped.',
  lapRules:{max:lapConfig.max,cardStep:lapConfig.cardStep,
    suffix:lapConfig.suffix,labels:lapConfig.label,multipliers:lapConfig.cardMult,
    noScaleCardIds:lapConfig.cardNoScale,bossFloors:{mini:20,mvp:30},
    scoring:{base:baseWeights,classes:classWeights,relative:relativeWeights},
    jobs},
  items:[...equipment.values()].sort((a,b)=>a.id-b.id),
  cards:[...cards.values()].sort((a,b)=>a.id-b.id),monsters,stages};
fs.mkdirSync(path.join(root,'public/data'),{recursive:true});
// This snapshot predates audit.dropFix: keep those items' corrected monster drops from the
// published catalog instead of overwriting them. Remove once the snapshot is V0.19.1 or newer.
if(audit.dropFix){
  const published=JSON.parse(fs.readFileSync(path.join(root,'public/data/catalog.json'),'utf8'));
  for(const id of audit.dropFix.itemIds){
    const drops=item=>item.sources.filter(s=>s.sourceType==='monsterDrop');
    const fixed=drops(published.items.find(i=>i.id===id));
    if(!fixed.length||fixed.some(s=>s.evidence.hash!==audit.dropFix.soul.sha256))throw Error('Drop fix missing from published catalog: '+id);
    const item=catalog.items.find(i=>i.id===id);
    item.sources=[...item.sources.filter(s=>s.sourceType!=='monsterDrop'),...fixed];
    if (equipmentRules.records[String(item.id)]) item.bonuses=[];
  }
}
fs.writeFileSync(path.join(root,'public/data/catalog.json'),JSON.stringify(catalog,null,2)+'\n');
console.log(JSON.stringify({server:catalog.server,stages:stages.length,items:catalog.items.length,cards:catalog.cards.length,
  monsters:monsters.length,equipmentVerified:catalog.items.filter(x=>x.sources.some(s=>s.verificationState==='official')).length,
  stageEdges:[...memberStage.values()].reduce((sum,x)=>sum+x.size,0),
  itemWithoutNames:[...equipment.values()].filter(item=>item.name===String(item.id)).length},null,2));
