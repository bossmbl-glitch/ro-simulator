import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import catalog from '../public/data/catalog.json' with {type:'json'};
import abilities from '../src/data/hans-card-abilities.json' with {type:'json'};
import model from '../src/data/hans-card-model.json' with {type:'json'};
import descriptions from '../src/data/hans-mvp-descriptions.json' with {type:'json'};
import audit from '../docs/HANS_SOURCE_AUDIT.json' with {type:'json'};
import balance from '../public/data/balance.json' with {type:'json'};
import v02840 from '../src/data/hans-v02840.json' with {type:'json'};
import {HERO_BASE_CARD} from '../src/card-abilities.ts';
import {cardScore} from '../src/laps.ts';
import {INTRUDER_AT} from '../src/stage-intruder.ts';

const source=file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
const sha=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
// Cards whose 22-level ability rows and raid-column GS values changed in V0.28.41.
// 4993 and 4997 changed again in V0.30.1 (see hans-v0332.test.mjs).
const CHANGED=['4121','4146','4148','4236','4357','4359','4363','4365','4367','4374','4376','4403','4462','4968',
 '4969','4970','4971','4972','4973','4974','4975','4976','4977','4978','4979','4989','4990','4991','4992','4994','4995','4996'];
const HEROES=['4969','4970','4971','4972','4973','4974','4975','4976','4977','4978','4979'];
const LOWER_IS_BETTER=new Set(['cd','every','n']);

test('V0.28.42 source chain keeps the 12/22 snapshot as previous under BD1',()=>{
 const cur=audit.mechanicsLatest.previous;
 assert.deepEqual([cur.version,cur.date,cur.directory],['0.28.42','2026-12-22','hans-20261222b']);
 const m=cur.previous;
 assert.deepEqual([m.version,m.date,m.directory],['0.28.42','2026-12-22','hans-20261222']);
 assert.equal(m.main.sha256,'f3c81a3b31a8193f0798c2e49b846de422976b50be5fb7efd363bd53613b85b6');
 assert.equal(m.soul.sha256,'c0dc5eba05f903df637ee44435261de34d6a1d12e7c16eda3c62584af0a3920d');
 assert.equal(m.manifest.sha256,'22ac636682196ffc6688231657c82e705f95e65a7032db364df1f71b36187fd0');
 assert.equal(m.previous.version,'0.28.40');
 assert.equal(m.previous.main.sha256,'9eb4ccc144cae94ece3fb61cfa59483aa0663725d0cd7b1d12797b467fa2c6ad');
 assert.equal(descriptions.soulSha256,audit.mechanicsLatest.soul.sha256);
 const at=balance.releases.findIndex(r=>r.version==='0.28.42');
 assert.deepEqual(balance.releases.slice(at,at+3).map(r=>r.version),['0.28.42','0.28.41','0.28.40']);
 assert.match(balance.releases[at+1].notes.join(''),/實際扣掉的血量.*傭兵現在會使用你一部分的護甲.*・副本／難度版效果低於原卡/);
 assert.match(balance.releases[at].notes.join(''),/卡片套裝.*鐵匠/);
});

test('Wounded Morocc Hero card 4979 keeps +60% damage and 3% heal from 改 0 to 改 5, GS 894 at 改⁵',()=>{
 const levels=abilities['4979'].levels;
 for(let i=0;i<=6;i++)assert.deepEqual(levels[i],{hp:.3,dmg:.6,heal:.03,cd:.5},String(i));
 assert.equal(model.MX['4979'][5],35.81);
 assert.equal(model.MX['4979'][6],38.2);
 assert.equal(model.MV2['4979'][6],38.2);
 assert.match(descriptions.descriptions['4979'][5],/傷害 \+60%.*3% HP/);
 const card=catalog.cards.find(c=>c.id===4979);
 assert.deepEqual(card.effects,[{stat:'damageMult',value:.16},{stat:'maxHpPct',value:.06},{stat:'bossEliteMult',value:.12}]);
 assert.equal(cardScore(card,catalog.lapRules,6,'knight'),894);
});

test('V0.28.41 cards match the audited 12/22 ability and GS tables',()=>{
 assert.equal(Object.keys(abilities).length,140);
 assert.equal(sha(CHANGED.map(id=>abilities[id].levels)),'fdf55f75ad86efe2e430c33739be05ab9640afd1899f9343b10f69072ca996a5');
 assert.equal(sha(CHANGED.map(id=>[model.MX[id],model.MV2[id]])),'c8cf14379ca3d38f198f29fe91e5ccec217a3b4e8e07be1d14dd5f5151cb9ed3');
 // Spot values from the raid column and Hero 改 0.
 assert.equal(abilities['4121'].levels[6].mult,5.3053);
 assert.equal(abilities['4121'].levels[12].mult,7.958);
 assert.equal(abilities['4970'].levels[0].mult,19.596);
 assert.equal(abilities['4970'].levels[6].mult,25.4658);
 assert.equal(abilities['4969'].levels[0].heal,.0284);
 assert.equal(abilities['4969'].levels[6].heal,.0369);
 for(const id of HEROES){
  const base=abilities[HERO_BASE_CARD[id]].levels,hero=abilities[id].levels;
  for(let i=0;i<=5;i++)for(const [k,v] of Object.entries(base[i]))if(typeof v==='number'&&!LOWER_IS_BETTER.has(k))
   assert.ok(hero[i][k]>=v,id+'['+i+'].'+k+' below base card');
 }
});

test('no raid or difficulty column is weaker than the original card',()=>{
 for(const [id,{levels}] of Object.entries(abilities)){
  for(const [k,v] of Object.entries(levels[5]))if(typeof v==='number'&&!LOWER_IS_BETTER.has(k))
   assert.ok(levels[6][k]>=v,id+' raid '+k);
  for(let i=12;i<22;i++)for(const [k,v] of Object.entries(levels[6]))if(typeof v==='number'&&!LOWER_IS_BETTER.has(k))
   assert.ok(levels[i][k]>=v,id+'['+i+'] '+k);
 }
 for(const table of [model.MX,model.MV2])for(const [id,row] of Object.entries(table))assert.ok(row[6]>=row[5],id);
});

test('all 46 stages carry an ordered boss schedule from the stage scripts',()=>{
 const monsters=new Set(catalog.monsters.map(m=>m.id));
 assert.equal(catalog.stages.length,46);
 for(const stage of catalog.stages){
  const s=stage.bossSchedule;
  assert.ok(Array.isArray(s)&&s.length>0,stage.id);
  for(const [i,b] of s.entries()){
   assert.ok(Number.isInteger(b.seconds)&&b.seconds>=0,stage.id);
   assert.ok(monsters.has(b.id),stage.id+' '+b.id);
   if(i)assert.ok(s[i-1].seconds<=b.seconds,stage.id+' order');
   assert.ok(b.intruder===undefined||b.intruder===true);
  }
  assert.deepEqual(new Set(s.map(b=>b.id)),new Set(stage.bossMonsterIds),stage.id);
  const intruders=s.filter(b=>b.intruder);
  if(stage.intruderBossId){
   assert.deepEqual(intruders.map(b=>[b.id,b.seconds]),[[stage.intruderBossId,INTRUDER_AT[stage.id]]],stage.id);
  }else assert.equal(intruders.length,0,stage.id);
  assert.ok(Number.isInteger(stage.runLengthSeconds)&&stage.runLengthSeconds>=s.at(-1).seconds,stage.id);
 }
 const sewer=catalog.stages.find(s=>s.id==='sewer').bossSchedule;
 assert.deepEqual(sewer.slice(0,3).map(b=>b.seconds),[180,180,180]);
 const amatsu=catalog.stages.find(s=>s.id==='c3_amatsu').bossSchedule;
 assert.deepEqual(amatsu.map(b=>b.seconds),[110,240,370,480,520,520,750]);
 assert.equal(amatsu[3].intruder,true);
 assert.equal(catalog.stages.find(s=>s.id==='prontera').runLengthSeconds,900);
});

test('stage UI lists bosses by time; raid damage and mercenary armor notes stay factual',()=>{
 const main=source('main.tsx');
 assert.match(main,/stage\.bossSchedule\?\.length/);
 assert.match(main,/className="stage-boss-time"/);
 assert.match(main,/boss\.id\+'-'\+boss\.seconds\+'-'\+idx/);
 assert.match(source('search.css'),/\.stage-boss-time\{[^}]*font-variant-numeric:tabular-nums/);
 const guide=source('CombatGuide.tsx');
 assert.match(guide,/團隊副本預警王招[\s\S]*一般預警技[\s\S]*上限 95%[\s\S]*世界樹的詛咒[\s\S]*不套用<\/strong>王招傷害倍率[\s\S]*冥界之鐘[\s\S]*致死判定[\s\S]*顯示 999[\s\S]*不吃護甲、百分比減傷、DEF、閃避與聖域護盾[\s\S]*無敵/);
 assert.match(guide,/團隊副本光環（瘴氣）[\s\S]*最大 HP 比例直接扣血[\s\S]*沒有<\/strong>預警技的無敵判斷、傷害倍率與 95% 上限/);
 assert.match(guide,/世界王預警技[\s\S]*60%[\s\S]*無敵/);
 assert.doesNotMatch(guide,/只有團隊副本王招例外|999 真傷/);
 assert.match(guide,/雜兵碰撞[\s\S]*BOSS 本體接觸傷害為 0/);
 assert.match(guide,/PvP／公會戰維持 70%/);
 const drawer=source('RaidRulesDrawer.tsx');
 assert.match(drawer,/「世界樹的詛咒」不套用王招倍率/);
 assert.match(drawer,/「冥界之鐘」為致死判定，顯示 999/);
 assert.match(drawer,/光環每秒依最大 HP 比例直接扣血，且無上述無敵判斷、倍率與 95% 上限/);
 assert.match(drawer,/href="\?page=combat#defense"/);
 assert.match(drawer,/V0\.28\.41[\s\S]*實際扣血量/);
 const armor=v02840.mercenary.at(-1);
 assert.match(armor,/主人一部分的護甲.*比例由伺服器設定/);
 assert.doesNotMatch(armor,/客戶端不內建預設值|\d+\s*%/);
 assert.match(source('NewSystemsGuide.tsx'),/傭兵系統與養成（V0\.28\.41）/);
});
