// Extract the V0.18.1 equipment set table (RO_GSET) from the SHA-pinned client as plain data.
// Reads text only: the bundle is never executed and never published.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const source=require('../docs/HANS_SOURCE_AUDIT.json').gearSetsLatest;
const bytes=fs.readFileSync(path.join(root,'evidence',source.directory,source.main.file));
assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),source.main.sha256,'SHA mismatch: official main');
const text=bytes.toString('utf8');
const anchor=text.indexOf('var RO_GSET=null;try{RO_GSET=(function gsetClient');
assert.ok(anchor>0,'Missing RO_GSET');
function balanced(start,open,close){
  let depth=0,quoted=false;
  for(let index=start;index<text.length;index++){
    const char=text[index];
    if(quoted){ if(char==='\\') index++; else if(char==='"') quoted=false; continue; }
    if(char==='"') quoted=true;
    else if(char===open) depth++;
    else if(char===close&&--depth===0) return text.slice(start,index+1);
  }
  throw Error('Unbalanced literal');
}
const marker=text.indexOf('})([{"id":"angel"',anchor);
assert.ok(marker>0,'Missing set literal');
const setsStart=text.indexOf('[',marker);
const sets=JSON.parse(balanced(setsStart,'[',']'));
const statsStart=text.indexOf('{"dmg":["damageMult"',setsStart);
const stats=JSON.parse(balanced(statsStart,'{','}'));
assert.equal(sets.length,16,'Expected 16 sets (5 earlier + 11 T8–T10)');
const catalog=require('../public/data/catalog.json');
const items=new Map(catalog.items.map(item=>[item.id,item]));
const label=(key,value)=>{
  const [, kind, name]=stats[key];
  return kind==='pct'?name+' +'+Number((value*100).toFixed(1))+'%':name+' +'+value;
};
const output={
  version:source.version,reviewedAt:source.date,
  source:{directory:source.directory,file:source.main.file,sha256:source.main.sha256,symbol:'RO_GSET'},
  policy:'依客戶端靜態解析的裝備套裝表；V0.18.1 公告提到 T8～T10 共 11 套與 T8 自選套裝箱（90 個遠征刻印），V0.18.4 起部分 T8～T10 掉落有機率變成套裝部件；套裝實際生效以遊戲內為準（待驗證）。同一格列多個道具代表任一件即可。',
  sets:sets.map(set=>({
    id:set.id,name:set.name,tier:set.tier,source:set.src,get:set.get||[],
    pieces:set.pieces.map(ids=>ids.map(id=>{
      const item=items.get(id);
      assert.ok(item,'Set item missing from catalog: '+id);
      return {id,name:item.name,slot:item.slot};
    })),
    bonuses:Object.entries(set.bonus).map(([need,bonus])=>({
      pieces:Number(need),
      effects:Object.entries(bonus).map(([key,value])=>{
        assert.ok(stats[key],'Unknown set stat '+key);
        return label(key,value);
      })
    }))
  }))
};
// The set prose is hand-written and names some bosses differently from the monster dictionary
// that combat screens use; publish the dictionary names so both wiki pages agree.
const BOSS_NAMES={'夢魔公爵':'惡魔侍者公爵','女武神蘭德里斯':'巴基力 蘭特克力斯','武士亡靈':'元靈武士','熔岩魔像王':'熔岩巨石王','貓妖王':'狐仙首領'};
const json=Object.entries(BOSS_NAMES).reduce((out,[prose,name])=>out.replaceAll(prose,name),JSON.stringify(output,null,2));
fs.writeFileSync(path.join(root,'src/data/hans-gear-sets.json'),json+'\n');
console.log('Gear sets',output.sets.map(set=>set.name+' '+set.pieces.length).join(', '));
