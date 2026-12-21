import test from 'node:test';
import assert from 'node:assert/strict';
import {menuEntries,menuKey} from '../src/select-menu.ts';
import {defaultCardQuick,quickFilterChips} from '../src/card-quick-filters.ts';

const entries=menuEntries([['all','全部屬性']],[{label:'角色屬性',options:[['str','STR'],['agi','AGI']]},{label:'防禦',options:[['hp','HP'],['armor','護甲']]}]);
const closed={open:false,active:-1};
const at=active=>({open:true,active});

test('分組選項攤平成一份清單，保留群組名稱',()=>{
 assert.deepEqual(entries.map(e=>e.value),['all','str','agi','hp','armor']);
 assert.deepEqual(entries.map(e=>e.group),[undefined,'角色屬性','角色屬性','防禦','防禦']);
 assert.deepEqual(menuEntries(),[]);
});

test('關閉時方向鍵、Enter、空白、Home、End 開啟並停在目前值或頭尾',()=>{
 for(const key of ['ArrowDown','ArrowUp','Enter',' '])assert.deepEqual(menuKey(closed,key,entries,2),{type:'open',active:2},key);
 assert.deepEqual(menuKey(closed,'ArrowDown',entries,-1),{type:'open',active:0});
 assert.deepEqual(menuKey(closed,'Home',entries,2),{type:'open',active:0});
 assert.deepEqual(menuKey(closed,'End',entries,2),{type:'open',active:4});
 assert.deepEqual(menuKey(closed,'Escape',entries,2),{type:'none'});
 assert.deepEqual(menuKey(closed,'x',entries,2),{type:'none'});
 assert.deepEqual(menuKey(closed,'ArrowDown',[],-1),{type:'none'});
});

test('開啟時移動、跳頭尾與翻頁不超出範圍',()=>{
 assert.deepEqual(menuKey(at(1),'ArrowDown',entries,0),{type:'move',active:2});
 assert.deepEqual(menuKey(at(4),'ArrowDown',entries,0),{type:'move',active:4});
 assert.deepEqual(menuKey(at(0),'ArrowUp',entries,0),{type:'move',active:0});
 assert.deepEqual(menuKey(at(2),'Home',entries,0),{type:'move',active:0});
 assert.deepEqual(menuKey(at(2),'End',entries,0),{type:'move',active:4});
 assert.deepEqual(menuKey(at(1),'PageDown',entries,0),{type:'move',active:4});
 assert.deepEqual(menuKey(at(3),'PageUp',entries,0),{type:'move',active:0});
 assert.deepEqual(menuKey(at(-1),'ArrowDown',entries,2),{type:'move',active:3},'starts from the current value');
});

test('Enter／空白選定，Alt+方向鍵選定並關閉，Esc／Tab 關閉',()=>{
 assert.deepEqual(menuKey(at(3),'Enter',entries,0),{type:'select',index:3});
 assert.deepEqual(menuKey(at(3),' ',entries,0),{type:'select',index:3});
 assert.deepEqual(menuKey(at(3),'ArrowUp',entries,0,true),{type:'select',index:3});
 assert.deepEqual(menuKey(at(3),'Escape',entries,0),{type:'close'});
 assert.deepEqual(menuKey(at(3),'Tab',entries,0),{type:'close'});
});

test('字母鍵跳到下一個同字首選項並循環',()=>{
 assert.deepEqual(menuKey(at(0),'a',entries,0),{type:'move',active:2});
 assert.deepEqual(menuKey(at(2),'A',entries,0),{type:'move',active:2},'only match wraps to itself');
 assert.deepEqual(menuKey(at(0),'h',entries,0),{type:'move',active:3});
 assert.deepEqual(menuKey(at(4),'a',entries,0),{type:'move',active:2});
 assert.deepEqual(menuKey(at(0),'z',entries,0),{type:'none'});
});

test('手機篩選面板：與預設不同的快篩列成可清除膠囊，清除即回預設',()=>{
 const label=v=>v==='none'?'不顯示':v==='5'?'地獄Ⅳ以下':v;
 assert.deepEqual(quickFilterChips(defaultCardQuick(),label),[]);
 const changed={cardNormal:false,cardNoHero:false,cardRaidMax:'5',cardRank:'mvp',cardUnique:true};
 const chips=quickFilterChips(changed,label);
 assert.deepEqual(chips.map(c=>c.label),['不含一般卡片','含英雄卡','副本卡：地獄Ⅳ以下','類型：MVP','同卡只留最高 GS']);
 const restored=chips.reduce((state,chip)=>({...state,...chip.patch}),changed);
 assert.deepEqual(restored,defaultCardQuick());
});
