import test from 'node:test';
import assert from 'node:assert/strict';
import {filterSets,parseSetId,slotLabels,summarizeSetBonuses} from '../src/gear-sets.ts';

const expected={
 sand_dynasty:'傷害 +22%・頭目 +16%・暴率 +5%・暴傷 +15%',
 ankou:'傷害 +18%・頭目 +12%・暴率 +4%・暴傷 +12%',
 sealed:'傷害 +18%・頭目 +10%・HP +8%・減傷 +5%・INT +5',
 frostbound:'傷害 +18%・頭目 +6%・暴傷 +10%・HP +6%・減傷 +4%・VIT +4',
 lunarfair:'傷害 +18%・頭目 +6%・暴率 +4%・暴傷 +12%・經驗 +5%・LUK +4',
 fallenknight:'傷害 +14%・頭目 +8%・HP +8%・STR +5・VIT +5',
 cathedral:'傷害 +14%・頭目 +6%・HP +6%・減傷 +4%・INT +5・DEX +5',
 thanatos:'傷害 +10%・頭目 +8%・暴率 +3%・暴傷 +10%',
 tsukuyomi:'傷害 +10%・暴率 +3%・閃避 +4%・AGI +4・LUK +4',
 sabbath:'傷害 +10%・頭目 +6%・INT +4・DEX +3',
 ifrit:'傷害 +10%・暴傷 +8%・HP +6%・STR +4・VIT +3',
 nightlord:'傷害 +10%・HP +10%・減傷 +3%・閃避 +2%',
 hunter:'傷害 +10%・頭目 +6%・STR +4・VIT +4',
 clocktower:'傷害 +10%・頭目 +6%・暴率 +3%・經驗 +5%・INT +3・DEX +4',
 angel:'傷害 +5%・HP +10%・減傷 +3%・閃避 +2%・經驗 +5%・LUK +3',
 goibne:'傷害 +6%・HP +14%・減傷 +4%・STR +3・VIT +5',
 valkyrie:'傷害 +8%・暴率 +3%・閃避 +3%・全屬性 +2',
 morpheus:'傷害 +8%・頭目 +5%・INT +5・DEX +3',
 diabolus:'傷害 +12%・頭目 +8%・暴率 +4%・暴傷 +10%・HP +6%・減傷 +3%'
};
test('19 套依階級排序，同階保留原序，沙之王朝優先',()=>{
 assert.deepEqual(filterSets().map(s=>s.id),Object.keys(expected));
 assert.deepEqual(['10','9','8','old'].map(t=>filterSets('',t).length),[5,2,7,5]);
 assert.deepEqual(filterSets(' 人面獅身帽 ','10').map(s=>s.id),['sand_dynasty']);
 assert.equal(filterSets('沙之王朝','old').length,0);
});
test('滿件累加所有階段及六屬性',()=>{
 for(const set of filterSets())assert.equal(summarizeSetBonuses(set.bonuses),expected[set.id],set.name);
});
test('每件裝備都能顯示中文部位',()=>{
 for(const set of filterSets())for(const item of set.pieces.flat())assert.match(slotLabels[item.slot],/^(頭上|頭中|頭下|盔甲|披肩|鞋子|盾牌|飾品)$/);
});
test('套裝直達只接受已知套裝',()=>{
 for(const set of filterSets())assert.equal(parseSetId(new URLSearchParams({set:set.id})),set.id);
 for(const query of ['','set=','set=unknown','set=constructor','set=%23'])assert.equal(parseSetId(new URLSearchParams(query)),null);
});
