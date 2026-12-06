import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/catalog.json' with {type:'json'};
import balance from '../public/data/balance.json' with {type:'json'};
import {entryMatches,matchedEffect} from '../src/search.ts';
import {cardAbilityText} from '../src/card-abilities.ts';
import {cardAbilities,abilityGsEffects} from '../src/card-combat-score.ts';
import {cardScore,gsRepresentativeJob,cardEffects} from '../src/laps.ts';
import {OPENING_SKILL,PORING_ABILITY_TEXT,OPENING_SKILL_LIMIT_TEXT,openingSkillPicks,V0220} from '../src/v0220.ts';
const card=id=>catalog.cards.find(c=>c.id===id),rules=catalog.lapRules;
test('Poring fixed opening skill is searchable but not a discovery or numeric GS effect',()=>{
 const p=card(4001);
 assert.deepEqual(p.effects,[{stat:'flee',value:.03},{stat:'critChance',value:.02}]);
 assert.ok(p.tags.includes('openingSkill'));
 for(const attr of ['special','trigger:start','開場技能選擇'])assert.ok(entryMatches(p,'',attr),attr);
 for(const query of ['波利的好奇心','開場技能選擇','進場','額外獲得'])assert.ok(entryMatches(p,query,'all'),query);
 assert.equal(matchedEffect(p,'','開場技能選擇'),PORING_ABILITY_TEXT);
 assert.equal(entryMatches(p,'尋寶率','all'),false);
 assert.equal(cardAbilities[4001],undefined);
 assert.deepEqual(abilityGsEffects(4001,1),[]);
 for(let i=1;i<=17;i++)assert.equal(cardAbilityText(4001,i),PORING_ABILITY_TEXT);
 assert.deepEqual(cardEffects(p,rules,1),['閃避 +3%','暴擊率 +2%']);
 assert.ok(!entryMatches(card(4006),'','trigger:start'));
 assert.ok(!entryMatches(card(4374),'','開場技能選擇'));
 for(const scaling of ['melee','magic','ranged'])assert.equal(cardScore(card(4374),rules,1,gsRepresentativeJob(rules,scaling)),160);
});
test('Opening skill grants at most two and never stacks cards or excluded modes',()=>{
 for(const [reb,cards,picks] of [[0,0,0],[9,0,0],[9,1,1],[9,6,1],[10,0,1],[10,1,2],[20,6,2]]){
  assert.equal(openingSkillPicks(reb,cards),picks);assert.equal(openingSkillPicks(reb,cards,false),0);
 }
 assert.equal(OPENING_SKILL.reconnectGrantsAgain,false);assert.equal(OPENING_SKILL.scalesWithLap,false);
 for(const word of ['無限之塔','團本','世界王','重新連線','續關'])assert.ok(OPENING_SKILL_LIMIT_TEXT.includes(word));
 assert.equal(V0220.chapter4.festivalCardChanceExact,null);assert.equal(V0220.chapter4.enhancedClientEnabled,false);
 assert.equal(balance.releases.find(release=>release.version==='0.22.0').date,'2026-12-06');
 assert.ok(V0220.openingSkill.excludedModes.includes('世界王'));
});
