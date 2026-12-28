import test from 'node:test';
import assert from 'node:assert/strict';
import {groupInventoryRows,inventoryShortages} from '../src/inventory-view.ts';
import {previewLoadoutAscension} from '../src/loadout-ascension.ts';
import {cardOptions} from '../src/card-loadout.ts';
import {loadoutRecipes} from '../src/loadout-cost.ts';
import catalog from '../public/data/catalog.json' with {type:'json'};

test('same-name grouping retains exact different IDs and versions in input order without merging counts',()=>{
 const rows=[{name:'同名',key:'A:1',count:0,installed:1},{name:'另一張',key:'C:1',count:4},{name:'同名',key:'B:1',count:7},{name:'同名',key:'A:2',count:3}];
 const groups=groupInventoryRows(rows);
 assert.deepEqual(groups.map(g=>[g.name,g.rows.map(r=>r.key)]),[['同名',['A:1','B:1','A:2']],['另一張',['C:1']]]);
 assert.equal(groups[0].rows[0].count,0);
 assert.equal(groups[0].rows[0].installed,1);
 assert.deepEqual(groupInventoryRows(rows.filter(r=>r.key==='B:1'))[0].rows,[rows[2]]);
});
test('exact shortage counts come from the current simulation estimator, not installed or cardbook guesses',()=>{
 const rules=catalog.lapRules;
 const options=cardOptions(catalog.cards.filter(card=>card.id===4365),rules,'guillotine_cross');
 const versions=new Map(options.map(card=>[card.key,card]));
 const current=versions.get('4365:1'),base=versions.get('4365:0:6');
 const slots=[{id:'head-top:0',type:current.card.equipSlot,current,locked:false}];
 const stock={[base.key]:6,[current.key]:1};
 const plan=previewLoadoutAscension(slots,versions,stock,loadoutRecipes(options,rules),2);
 assert.deepEqual([...inventoryShortages(plan.materials.missing)],[[base.key,9]]);
 assert.equal(stock[base.key],6);
 assert.deepEqual([...inventoryShortages([{key:'A:1',count:3},{key:'A:1',count:2},{key:'A:2',count:1},{key:'B:1',count:0}])],[['A:1',5],['A:2',1]]);
});
