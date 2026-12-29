// Read only the exact SHA-pinned public skill registry as AST; never execute it.
// Output numeric component facts and identity only, not raw code, descriptions or assets.
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const ts=require('typescript');
const {createReader,prop,string}=require('./hans-skill-text.cjs');
const source={
 checkedAt:'2026-12-29T05:29:39.824Z',
 file:'soul_linker-DllBVIRO.hz79eb5811.js',
 url:'https://ro.hans-webgametw.com/build/soul_linker-DllBVIRO.hz79eb5811.js',
 sha256:'e89abb2669386aaf890bf938b48e77776df3c0eb8a6a1efbe51ffac76d110f67',
 mainSha256:'3bd9cc2d735a4b3c34f88e8fab955e0501a8f7761da0001f0c575f66f5cf36dc',
 manifestSha256:'055b6ec4d89b06ec194561f4e01314f71dd6d50fd0b52515e0f8ecf34ee0e050',
 version:null,
 catalogSha256:'111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c',
 policy:'Public HANS client static registration, exact SHA. Numeric component only; not verified JERRY rules, effective cooldown, hits, skill total damage, legal levels or DPS.'
};
const catalog=require('../public/data/skills.json');
const file=process.argv[2],out=process.argv[3];
if(!file||!out)throw Error('Usage: node scripts/audit-hans-skill-components.cjs <evidence-file> <output-json>');
const bytes=fs.readFileSync(file);
if(createHash('sha256').update(bytes).digest('hex')!==source.sha256)throw Error('Unreviewed source hash');
const ast=ts.createSourceFile(source.file,bytes.toString('utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
if(ast.parseDiagnostics.length)throw Error('Invalid AST');
const helper=new Map();
for(const statement of ast.statements)if(ts.isVariableStatement(statement))for(const d of statement.declarationList.declarations)if(ts.isIdentifier(d.name)&&['ae','q'].includes(d.name.text))helper.set(d.name.text,d.initializer?.getText(ast).replace(/\s/g,''));
if(helper.get('ae')!=='(t,e)=>a=>t*(1+e*(a-1))'||helper.get('q')!=='t=>()=>t')throw Error('Unexpected coefficient/cooldown helpers');
const ids=new Map(catalog.skills.map(s=>[s.id,s]));
if(catalog.source.sha256!==source.catalogSha256||ids.size!==catalog.skills.length||ids.size!==246)throw Error('Catalog identity set changed; re-audit');
const {number}=createReader(ast),found=new Map();
function visit(n){
 if(ts.isCallExpression(n)&&ts.isIdentifier(n.expression)&&['Ce','$e'].includes(n.expression.text)){
  const id=string(n.arguments[0]),known=ids.get(id);
  if(known){
   if(found.has(id)||string(n.arguments[1])!==known.originalName||string(n.arguments[2])!==known.icon)throw Error('Identity mismatch '+id);
   const advanced=n.expression.text==='Ce',meta=advanced?n.arguments[3]:null,factory=n.arguments[advanced?5:4];
   const damage=new Map(),cooldowns=new Set();
   function walk(node){
    if(ts.isNewExpression(node))for(const arg of node.arguments||[]){
     const cd=prop(arg,'cd')??arg;
     if(ts.isCallExpression(cd)&&cd.expression.getText(ast)==='q'&&cd.arguments.length===1){const value=number(cd.arguments[0]);if(Number.isFinite(value)&&value>0)cooldowns.add(value);}
     const dmg=prop(arg,'dmg');
     if(dmg&&ts.isCallExpression(dmg)&&dmg.expression.getText(ast)==='ae'&&dmg.arguments.length===2){
      const base=number(dmg.arguments[0]),growth=number(dmg.arguments[1]);
      if(Number.isFinite(base)&&base>0&&Number.isFinite(growth)&&growth>=0){
       const key=JSON.stringify([base,growth]);damage.set(key,(damage.get(key)??0)+1);
      }
     }
    }
    ts.forEachChild(node,walk);
   }
   if(factory)walk(factory);
   const cd=number(prop(meta,'cd'));
   const cooldown=Number.isFinite(cd)&&cd>0?cd:cooldowns.size===1?[...cooldowns][0]:null;
   const single=damage.size===1?[...damage][0]:null;
   const component=single?{base:JSON.parse(single[0])[0],levelGrowth:JSON.parse(single[0])[1],matchingCalls:single[1]}:null;
   found.set(id,{cooldown,component});
  }
 }
 ts.forEachChild(n,visit);
}
visit(ast);
if(found.size!==ids.size)throw Error('Registry coverage changed');
const skills=Object.fromEntries([...found].sort(([a],[b])=>a.localeCompare(b)));
const counts={identity:found.size,baseComponents:[...found.values()].filter(r=>r.component).length,cooldowns:[...found.values()].filter(r=>r.cooldown!==null).length};
if(counts.baseComponents!==130||counts.cooldowns!==243)throw Error('Unexpected component coverage; re-audit');
fs.writeFileSync(out,JSON.stringify({schema:1,source,counts,skills},null,2)+'\n');
console.log(counts);
