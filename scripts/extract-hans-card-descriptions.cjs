// Extract ONLY the 35 reviewed HANS MVP card descriptions, using a SHA-pinned static AST.
// Never execute game bundles or publish source files.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const ts=require('typescript');
const {inspect}=require('./hans-static.cjs');
const root=path.resolve(__dirname,'..');
const source=require('../docs/HANS_SOURCE_AUDIT.json').mechanicsLatest;
const file=source.soul;
const input=path.join(root,'evidence',source.directory,file.file);
const bytes=fs.readFileSync(input);
assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),file.sha256,'SHA mismatch: official soul');
const doc=inspect(bytes.toString('utf8'),file.file);
const node=doc.declarations.get('RO_CMB');
assert.ok(node,'Missing card special runtime');
const tables=[];
function visit(element){
 if(ts.isVariableDeclaration(element)&&ts.isIdentifier(element.name)&&element.name.text==='T')
  tables.push(element.initializer);
 ts.forEachChild(element,visit);
}
visit(node);
assert.equal(tables.length,1,'Ambiguous card descriptions');
const data=doc.literal(tables[0]);
assert.equal(Object.keys(data).length,35);
const descriptions=Object.fromEntries(Object.entries(data).map(([id,record])=>{
 assert.equal(record.zh.length,7,id+' description levels');
 assert.ok(record.zh.every(text=>typeof text==='string'&&text.includes('尋寶率')&&!text.includes('發現率')),id+' new zh labels');
 return [id,record.zh];
}));
fs.writeFileSync(path.join(root,'src/data/hans-mvp-descriptions.json'),JSON.stringify({
 reviewedAt:source.date,version:source.version,soulSha256:file.sha256,descriptions
},null,2)+'\n');
console.log('Audited',Object.keys(descriptions).length,'cards,',Object.values(descriptions).reduce((s,a)=>s+a.length,0),'level descriptions');
