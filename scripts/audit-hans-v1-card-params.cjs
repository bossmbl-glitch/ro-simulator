// Read only SHA-pinned public HANS numeric card parameters. No upstream code,
// original text or asset is written. The V1 coverage stays the existing 39
// modeled effect identities plus their already registered hero variants.
const fs=require('node:fs'),{createHash}=require('node:crypto'),ts=require('typescript'),{inspect}=require('./hans-static.cjs');
const source={checkedAt:'2026-12-29T05:29:39.824Z',mainFile:'main-BNOcv2PN.hz961db821.js',mainSha256:'3bd9cc2d735a4b3c34f88e8fab955e0501a8f7761da0001f0c575f66f5cf36dc',
 soulFile:'soul_linker-DllBVIRO.hz79eb5811.js',soulSha256:'e89abb2669386aaf890bf938b48e77776df3c0eb8a6a1efbe51ffac76d110f67',version:null,
 scope:'Current public HANS registered numeric tables only. Not verified current Jerry runtime, legality or trigger mechanics.'};
const [,,dir,out]=process.argv;if(!dir||!out)throw Error('Usage: <pinned source directory> <output>');
const sha=b=>createHash('sha256').update(b).digest('hex');
function pinned(file,expected){const raw=fs.readFileSync(dir+'/'+file);if(sha(raw)!==expected)throw Error('Unreviewed source '+file);return inspect(raw.toString('utf8'),file)}
const main=pinned(source.mainFile,source.mainSha256),soul=pinned(source.soulFile,source.soulSha256);
const file=new URL('../src/data/hans-card-abilities.json','file://'+__filename);
const baseline=fs.readFileSync(file),old=JSON.parse(baseline);
const hero=require('../src/data/hans-card-sets.json').hero;
const base=[4678,4430,4997,4462,4675,4147,4148,4238,4352,4679,4121,4330,4487,4359,4374,4168,4243,4236,4488,4365,4276,4263,4456,4441,4989,4985,4601,4992,4993,4485,4386,4128,4673,4534,4990,4677,4689,4682,4691];
const ids=[...new Set([...base,...Object.entries(hero).filter(([,v])=>base.includes(v)).map(([id])=>+id)])].sort((a,b)=>a-b);
if(ids.length!==48||base.length!==39)throw Error('V1 coverage changed');
const found=[];(function walk(n){if(ts.isCallExpression(n)&&ts.isParenthesizedExpression(n.expression)){const i=n.expression.expression;if(ts.isFunctionExpression(i)&&i.name?.text==='cmRuntime')found.push(main.literal(n.arguments[0]));}ts.forEachChild(n,walk)})(main.ast);
if(found.length!==1)throw Error('Missing or ambiguous runtime table');
const levels=found[0],meta=[];(function walk(n){if(ts.isVariableDeclaration(n)&&ts.isIdentifier(n.name)&&n.name.text==='T')meta.push(soul.literal(n.initializer));ts.forEachChild(n,walk)})(soul.declarations.get('RO_CMB'));
if(meta.length!==1)throw Error('Missing or ambiguous card metadata');
const delta=[];
for(const id of ids){
 const a=old[id]?.levels,b=levels[id];if(!a||!b||a.length!==22||b.length!==22)throw Error('Missing levels '+id);
 if((meta[0][id]?.d??0)!==old[id].discovery)throw Error('Discovery drift '+id);
 for(let index=0;index<22;index++){
  const fields=new Set([...Object.keys(a[index]),...Object.keys(b[index])]);
  for(const name of fields){const before=a[index][name],after=b[index][name];
   if(typeof before!=='number'||typeof after!=='number'||!Number.isFinite(before)||!Number.isFinite(after))throw Error('Unreviewed table shape '+id);
   if(before!==after)delta.push({id,level:index+1,field:name,before,after});
  }
 }
}
const counts={base:39,identities:ids.length,levelRows:ids.length*22,changedCards:new Set(delta.map(d=>d.id)).size,changedFields:delta.length,
 outsideNewIds:Object.keys(levels).filter(id=>!old[id]).length};
if(counts.changedCards!==4||counts.changedFields!==18||counts.outsideNewIds!==30)throw Error('Unexpected drift; re-audit');
fs.writeFileSync(out,JSON.stringify({schema:1,source,baselineSha256:sha(baseline),counts,coverage:ids,delta},null,2)+'\n');
console.log(counts);
