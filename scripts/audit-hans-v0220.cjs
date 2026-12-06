// Verify the V0.22.0 overlay against both official, hash-pinned static snapshots.
// Reads only public source as AST; never executes game code or accesses a player account.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),ts=require('typescript');
const {inspect}=require('./hans-static.cjs');
const prev=require('../docs/HANS_V0210_SOURCE.json'),now=require('../docs/HANS_V0220_SOURCE.json');
const data=require('../src/data/hans-v0220.json'),catalog=require('../public/data/catalog.json'),balance=require('../public/data/balance.json');
const folder=(key,src)=>process.argv.find(x=>x.startsWith('--'+key+'='))?.slice(key.length+3)||path.resolve(__dirname,'../evidence',src.directory);
function read(src,dir,k){const b=fs.readFileSync(path.join(dir,src[k].file));assert.equal(crypto.createHash('sha256').update(b).digest('hex'),src[k].sha256,k);return b.toString('utf8')}
const p=folder('previous',prev),n=folder('snapshot',now);
const oldMain=inspect(read(prev,p,'main'),'main'),main=inspect(read(now,n,'main'),'main'),oldSoul=inspect(read(prev,p,'soul'),'soul'),soul=inspect(read(now,n,'soul'),'soul');
assert.equal(read(prev,p,'manifest'),read(now,n,'manifest'));
for(const [a,b,keys] of [[oldMain,main,['RO_CARDFLOOR','RO_C2T','xe','RO_LAPC','RO_DGC','Bk','CC','TC','RO_CHAPTER4','RO_GSET']],[oldSoul,soul,['yW','UA','s6','RO_CMB','o6','NN']]])for(const k of keys){
 const x=a.declarations.get(k),y=b.declarations.get(k);assert.ok(x&&y,k);assert.equal(y.getText(b.ast),x.getText(a.ast),k);
}
for(const name of ['Z','re','wr','be','Me']){
 const predicate=name==='be'?ts.isObjectLiteralExpression:ts.isNumericLiteral;
 const before=oldSoul.calls([name],predicate).map(({offset,...x})=>x),after=soul.calls([name],predicate).map(({offset,...x})=>x);
 if(name!=='Me'){assert.deepEqual(after,before,name);continue}
 assert.deepEqual(after.filter(r=>r.args[0]!==4001),before.filter(r=>r.args[0]!==4001));
 const a=before.find(r=>r.args[0]===4001),b=after.find(r=>r.args[0]===4001);
 assert.deepEqual(b.effectCalls.slice(0,2),a.effectCalls);assert.equal(b.args[3][2].noLap,1);
}
const osk=main.declarations.get('RO_OSK'),cfg=main.literal(osk.arguments[0]),ability=soul.declarations.get('RO_OSKB').getText(soul.ast);
assert.equal(cfg.card,data.openingSkill.cardId);assert.equal(cfg.reb,data.openingSkill.minRebirth);assert.equal(cfg.max,data.openingSkill.maxPicks);
assert.match(ability,/noLap:1/);assert.match(ability,/波利的好奇心/);
assert.match(osk.getText(main.ast),/hasCard\(a\) \? 1 : 0/);
assert.match(osk.getText(main.ast),/g\.endless/);
const announcement=main.declarations.get('Kx').getText(main.ast).split('## V0.21.0')[0];
for(const term of ['V0.22.0','10 轉','波利的好奇心','多張不疊加','最多 2 次','節慶抽獎的卡片機率下修','難度 ×1','接受並移動','接受但留在這裡','所有人／好友／不接受','戰利品可能沒有算進那一場'])assert.ok(announcement.includes(term),term);
function extract(q){let out={};function visit(node){
 if(ts.isCallExpression(node)&&ts.isParenthesizedExpression(node.expression)&&ts.isFunctionExpression(node.expression.expression)){
 const name=node.expression.expression.name?.text;
 if(['cmRuntime','gsetClient'].includes(name))out[name]=node.arguments.map(a=>a.getText(q.ast));
 if(name==='c4Client')out.c4=q.literal(node.arguments[0]);
 }
 if(ts.isPropertyAssignment(node)&&ts.isObjectLiteralExpression(node.initializer)){const t=node.initializer.getText(q.ast);if(t.startsWith('{"raids":{"r1"'))out.raids=t;if(t.startsWith('{"unlock":{"stage":"maze"'))out.library=t;if(t.startsWith('{"cls":{"4357"'))out.fusion=t;}
 ts.forEachChild(node,visit);
 }visit(q.ast);return out}
const a=extract(oldMain),b=extract(main);for(const k of ['cmRuntime','gsetClient','raids','library','fusion']){assert.ok(a[k]&&b[k],k);assert.deepEqual(a[k],b[k],k)}
for(const k of ['stages','loot','gates','cnt','c4x'])assert.deepEqual(a.c4[k],b.c4[k],k);
assert.equal(b.c4.c4x.on,data.chapter4.enhancedClientEnabled);
assert.equal(data.chapter4.festivalCardChanceExact,null);
for(const k of ['main','soul','manifest']){assert.deepEqual(data.source[k],now[k]);assert.deepEqual(catalog.official.v0220[k],now[k])}
assert.equal(catalog.cards.length,275);assert.equal(catalog.items.length,743);
assert.ok(catalog.cards.find(c=>c.id===4001).tags.includes('openingSkill'));
assert.ok(balance.releases.some(release=>release.version===now.version));
console.log('PASS V0.22.0: snapshots, registrations, fixed Poring ability, Chapter 4 and unchanged numeric tables');
