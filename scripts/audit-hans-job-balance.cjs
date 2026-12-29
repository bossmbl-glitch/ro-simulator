// Exact public source, static literal only. This projection is a comparison
// reference, not a replacement for JERRY's active model.
const fs=require('node:fs'),{createHash}=require('node:crypto'),ts=require('typescript');
const {inspect}=require('./hans-static.cjs');
const source={checkedAt:'2026-12-29T05:29:39.824Z',file:'main-BNOcv2PN.hz961db821.js',
 url:'https://ro.hans-webgametw.com/build/main-BNOcv2PN.hz961db821.js',
 sha256:'3bd9cc2d735a4b3c34f88e8fab955e0501a8f7761da0001f0c575f66f5cf36dc',version:null,
 scope:'Public HANS RO_JOBMULT declared numeric tables only. Not verified JERRY runtime or server values.'};
const [,,file,out]=process.argv;if(!file||!out)throw Error('Usage: <pinned-source> <output>');
const bytes=fs.readFileSync(file);if(createHash('sha256').update(bytes).digest('hex')!==source.sha256)throw Error('Unreviewed SHA');
const i=inspect(bytes.toString('utf8'),source.file),raw=i.findLiteral('RO_JOBMULT');
const layers=['M','ER','ES','K','B','S'];
// Only the following non-target direct assignments and object-assign tables were audited.
let mutations=[];
function walk(n){
 if(ts.isCallExpression(n)&&n.expression.getText(i.ast)==='Object.assign'&&n.arguments[0]?.getText(i.ast)==='RO_JOBMULT')
  for(const x of n.arguments.slice(1)){if(!ts.isObjectLiteralExpression(x))throw Error('Unreviewed table mutation');mutations.push(...x.properties.map(p=>p.name?.getText(i.ast)));}
 if(ts.isBinaryExpression(n)&&n.operatorToken.kind===ts.SyntaxKind.EqualsToken&&n.left.getText(i.ast).startsWith('RO_JOBMULT.'))
  mutations.push(n.left.getText(i.ast).slice('RO_JOBMULT.'.length));
 ts.forEachChild(n,walk);
}
walk(i.ast);
if(mutations.some(key=>!['P','CB','SN','sng','of0','sk0','sn','of','sk','jb0'].includes(key)))throw Error('Unexpected mutation to declared tables');
const finite=x=>typeof x==='number'&&Number.isFinite(x)&&x>0;
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const output={};
for(const key of layers){
 const table=raw[key];if(!record(table))throw Error('missing '+key);
 for(const value of Object.values(table)){
  if(['M','ER','ES'].includes(key)){if(!finite(value))throw Error('invalid scalar');}
  else {
   if(!record(value))throw Error('invalid job skill table');
   for(const v of Object.values(value)){
    if(key==='S'||key==='B'){if(!finite(v))throw Error('invalid boss scalar');}
    else if(!Array.isArray(v)||v.length!==2||!v.every(finite))throw Error('invalid pair');
   }
  }
 }
 output[key]=table;
}
const counts=Object.fromEntries(layers.map(k=>[k,Object.keys(output[k]).length]));
if(JSON.stringify(counts)!==JSON.stringify({M:29,ER:17,ES:27,K:33,B:2,S:13}))throw Error('coverage changed');
fs.writeFileSync(out,JSON.stringify({schema:1,source,counts,tables:output},null,2)+'\n');console.log(counts);
