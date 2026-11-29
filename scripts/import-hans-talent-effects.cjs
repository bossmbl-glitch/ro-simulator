// Rebuild HANS talent effect descriptions from the reviewed client bundle.
// Static TypeScript AST reading only: the game JavaScript is never executed.
// Covers shared step/final templates, the RO_TB balance wrapper and the TT text overrides.
// Usage: node scripts/import-hans-talent-effects.cjs <soul_linker bundle> [--write]
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const {createHash}=require('node:crypto');
const R=path.resolve(__dirname,'..');
const input=process.argv[2];
if(!input)throw Error('Pass the SHA-reviewed HANS soul_linker bundle path');
const bytes=fs.readFileSync(input);
const audit=require(path.join(R,'docs/HANS_SOURCE_AUDIT.json')).mechanicsLatest;
const sha256=createHash('sha256').update(bytes).digest('hex');
const expected=JSON.stringify(audit).includes(sha256);
if(!expected)throw Error('Bundle SHA is not the reviewed mechanicsLatest source: '+sha256);
const code=bytes.toString('utf8');
const sf=ts.createSourceFile('s.js',code,ts.ScriptTarget.Latest,true);const T=n=>n.getText(sf);
// KI is the client's zh-TW dictionary keyed by Spanish templates.
const KI={};
(function w(n){if(ts.isVariableDeclaration(n)&&T(n.name)==='KI'&&n.initializer&&ts.isObjectLiteralExpression(n.initializer))for(const p of n.initializer.properties)if(ts.isPropertyAssignment(p)&&ts.isStringLiteralLike(p.initializer))KI[p.name.text]=p.initializer.text;ts.forEachChild(n,w)})(sf);
if(Object.keys(KI).length<1000)throw Error('zh-TW dictionary missing');
// The client embeds invisible watermark characters; never copy them.
const INVISIBLE=/[\u00ad\u034f\u180e\u200b-\u200f\u2060-\u2064\ufeff\u{e0000}-\u{e007f}]/gu;
const clean=s=>s.replace(INVISIBLE,'');
const talentsPath=path.join(R,'public/data/talents.json');
const talents=require(talentsPath),skills=require(path.join(R,'public/data/skills.json')).skills;
const sk=id=>{const s=skills.find(x=>x.id===id);if(!s)throw Error('skill '+id);return s.name};
const types={};const RO={};
(function w(n){if(ts.isCallExpression(n)&&T(n.expression)==='Ce'){const id=n.arguments[0]?.text;const o=n.arguments[3];const t=o&&ts.isObjectLiteralExpression(o)&&o.properties.find(p=>p.name?.text==='type');if(id&&t)types[id]=t.initializer.text}
 if(ts.isBinaryExpression(n)&&T(n.left)==='RO_TB'){RO.C=JSON.parse(T(n.right.arguments[0]))}
 if(ts.isVariableDeclaration(n)&&T(n.name)==='RO_TB'&&n.initializer&&ts.isCallExpression(n.initializer))RO.C=JSON.parse(T(n.initializer.arguments[0]));
 if((ts.isBinaryExpression(n)&&T(n.left)==='RO_AP')||(ts.isVariableDeclaration(n)&&T(n.name)==='RO_AP'))RO.AP=JSON.parse(T((n.right||n.initializer).arguments[3]));
 ts.forEachChild(n,w)})(sf);
const C=RO.C;if(!C||!RO.AP||C.chainPct==null)throw Error('balance constants missing');
const tr=(key,v={})=>{const z=KI[key];if(z==null)throw Error('no zh for: '+key);return clean(z).replace(/\{(\w+)\}/g,(m,k)=>{if(!(k in v))throw Error('placeholder '+k+' '+key);return v[k]})};
const num=x=>String(Math.round(x*10)/10), pct=x=>num(x*100)+'%';
const BUFF={damage:'de daño',crit:'de crítico',speed:'de velocidad'};
// literal argument reader (static only)
function lit(n){if(ts.isStringLiteralLike(n))return n.text;if(ts.isNumericLiteral(n))return Number(n.text);if(ts.isPrefixUnaryExpression(n)&&n.operator===ts.SyntaxKind.MinusToken)return -lit(n.operand);if(T(n)==='void 0')return undefined;throw Error('nonliteral '+T(n))}
const STEP={bleed:{v:.15,key:"{skill} hace sangrar un {a} de su daño en 3 s.",f:pct},mark:{v:.05,key:"Los que golpea {skill} reciben un +{a} de daño durante 4 s.",f:pct},weaken:{v:.08,key:"Los que golpea {skill} hacen un {a} menos de daño durante 5 s.",f:pct},slow:{v:.5,key:"{skill} ralentiza {a} s a los que golpea.",f:num},blind:{v:.6,key:"{skill} ciega {a} s a los que golpea.",f:num},crit:{v:.1,key:"Los críticos de {skill} hacen un +{a} de daño.",f:pct},stun:{v:null,key:"{skill} aturde con un {a} de probabilidad.",f:pct}};
function step(kind,a){const [,skill]=a;
 if(kind==='castBuff'){const [,,,buff,v,secs=6,max=3]=a;return {max,text:r=>tr("Lanzar {skill} te da un {a} más {what} durante {b} s.",{skill:sk(skill),a:pct(v*r),b:num(secs),what:tr(BUFF[buff])})}}
 const s=STEP[kind];if(!s)throw Error('step '+kind);const v=kind==='stun'?(a[3]??.08):s.v;const max=(kind==='stun'?a[4]:a[3])??3;
 return {max,text:r=>tr(s.key,{skill:sk(skill),a:s.f(v*r)})}}
const dot=s=>s.replace(/[.。．\s]+$/,'')+'。';
const withDmg=(text,skill,d)=>text.replace(/[.。]\s*$/,'')+'；'+sk(skill)+' 傷害 +'+Math.round(d*100)+'%。';
function fin(kind,a){const [id,skill]=a,r=a.slice(4),S={skill:sk(skill)},P=x=>pct(x);
 switch(kind){
  case 'auto':{const [ch=.12,m=.6]=r;const n=S.skill;return '（開局被動）普通攻擊有 '+P(ch)+' 機率附加一次「'+n+'」，造成其 '+P(RO.AP[skill]??m)+' 傷害（打中幾隻照「'+n+'」本身）。這場沒選到「'+n+'」也會觸發；選到後它的技能卡強化（傷害、目標數、範圍）都會套用，每強化一次觸發機率再 +2%（最多 30%）。'}
  case 'heavy':{const [d=1.5,ar=.5]=r;return dot(tr(ar?"{skill} hace un {a} más de daño en un {b} más de área.":null,{...S,a:P(d),b:P(ar)}))}
  case 'echo':return dot(tr("{skill} sale siempre dos veces seguidas.",S));
  case 'chain':return withDmg(dot(tr("Cada golpe de {skill} rebota a otro enemigo cercano con la mitad del daño",S)).replace('一半傷害',' '+Math.round(C.chainPct*100)+'% 傷害').replace('一半的傷害',' '+Math.round(C.chainPct*100)+'% 傷害'),skill,C.chainDmg);
  case 'execute':{const hp=Math.max(r[0]??0,C.execHp);return withDmg(dot(tr("{skill} remata a los enemigos que no son jefes y se quedan por debajo del {a} de vida",{...S,a:P(hp)})),skill,C.execDmg)}
  case 'refresh':return withDmg(dot(tr("Si {skill} mata a un enemigo, se recarga al momento (como mucho una vez por segundo)",S)),skill,C.refreshDmg);
  case 'leech':return withDmg(dot(tr("{skill} te cura un {a} del daño que hace",{...S,a:P(r[0]??.1)})),skill,C.leechDmg);
  case 'control':{const [k,n=1]=r;const t=dot(tr(k==='freeze'?"{skill} congela {a} s a todos los que golpea.":"{skill} aturde {a} s a todos los que golpea.",{...S,a:num(n)}));return C.controlSkip.includes(id)?t:withDmg(t,skill,C.controlDmg)}
  case 'empower':{const [buff,v,secs=5]=r;const t=dot(tr("Lanzar {skill} te da un {a} más {what} durante {b} s",{...S,a:P(v),b:num(secs),what:tr(BUFF[buff])}));return buff==='speed'?withDmg(t,skill,C.empowerSpeedDmg):t}
  case 'field':{const pc=Math.max(r[0]??0,C.fieldPct),secs=r[1]??4;return dot(tr("Donde golpea {skill} queda una zona {a} s que hace cada segundo un {b} de su golpe a los que están dentro",{...S,a:num(secs),b:P(pc)}))}
  case 'long':{const v=r[0]??(types[skill]==='buff'?C.longBuff:1);if(!types[skill])throw Error('type '+skill);return dot(tr("{skill} dura un {a} más.",{...S,a:P(v)}))}
  case 'quick':{const v=r[0]??C.quick;return dot(tr("{skill} se recarga un {a} más rápido.",{...S,a:P(1-1/(1+v))}))}
  case 'more':return dot(tr("{skill} llega a {a} objetivos más.",{...S,a:r[0]??3}));
  default:throw Error('final '+kind)}}
const JOB={Oh:'knight',Wh:'crusader',Yh:'wizard',Jh:'sage',Zh:'bard',am:'priest',tm:'monk',sm:'assassin',rm:'rogue',lm:'blacksmith',hm:'alchemist',mm:'star_gladiator',pm:'soul_linker'};
const prop=(o,k)=>o.properties.find(p=>p.name&&p.name.text===k)?.initializer;
const count={},nodes=[];
(function w(n){if(ts.isCallExpression(n)&&/\.tree3$|^Ha$/.test(T(n.expression))&&n.arguments[1]&&ts.isObjectLiteralExpression(n.arguments[1])){const isHa=T(n.expression)==='Ha';const a0=n.arguments[0];const job=isHa?JOB[T(a0)]:a0.text;if(!job)throw Error('job '+T(a0));
 const wj=talents.jobs.find(j=>isHa?j.job===job:(j.rank===3&&j.sourceJobId===undefined?j.job===job:(j.rank===3&&(j.job===job||j.sourceJobId===job))));
 const bi=count[wj.job]=(count[wj.job]??-1)+1;
 prop(n.arguments[1],'paths').elements.forEach((p,i)=>{const path=['s1a','s1b','s2a','s2b'][i];
  prop(p,'steps').elements.forEach((s,k)=>nodes.push({job:wj.job,rank:wj.rank,id:wj.job+'.'+bi+'.'+path+(k+1),expr:s,group:'step'}));
  nodes.push({job:wj.job,rank:wj.rank,id:wj.job+'.'+bi+'.'+path+'f',expr:prop(p,'final'),group:'final'})})}
 ts.forEachChild(n,w)})(sf);
const byId=new Map();for(const j of talents.jobs)for(const b of j.branches)for(const t of b.talents)byId.set(t.id,t);
const res=[],skipped=[];
let TT;(function w(n){if(ts.isVariableDeclaration(n)&&T(n.name)==='TT'&&n.initializer&&ts.isObjectLiteralExpression(n.initializer)&&n.initializer.properties.some(p=>p.name?.text==='wizard.0.s1af'))TT=JSON.parse(T(n.initializer));if(ts.isBinaryExpression(n)&&T(n.left)==='TT'&&ts.isObjectLiteralExpression(n.right)&&T(n.right).includes('wizard.0.s1af'))TT=JSON.parse(T(n.right));ts.forEachChild(n,w)})(sf);
if(!TT||Object.keys(TT).length!==11)throw Error('TT override table missing');
for(const x of nodes){const w=byId.get(x.id);if(!w)throw Error('no wiki node '+x.id);const e=x.expr;
 if(ts.isCallExpression(e)){const m=T(e.expression).match(/^(se|F|K|S)\.(\w+)$/);
  if(m){const args=e.arguments.map(lit);
   if(x.group==='final'){res.push({...x,w,kind:m[2],args,game:fin(m[2],args),max:null})}
   else{const s=step(m[2],args);if(w.maxRank!==s.max)console.log('RANKDIFF',x.id,w.maxRank,s.max);res.push({...x,w,kind:m[2],args,game:s.text(1),max:s.max>1?s.text(s.max):null})}
   continue}}
 skipped.push({id:x.id,rank:x.rank,group:x.group,wiki:w.officialDesc||w.summary,wmax:w.maxEffect,name:w.name,src:T(e),text:!w.learn&&!/\d/.test((w.officialDesc||w.summary||'')+(w.maxEffect||''))});}
for(const r of res)if(TT[r.id]){r.game=clean(TT[r.id][0]);r.max=null}

// Hand-written finals whose text lives in the node itself.
const exprOf=new Map(nodes.map(n=>[n.id,n.expr]));
function zhBranch(id){let found;(function w(n){if(ts.isConditionalExpression(n)&&T(n.condition).includes('/^zh/')&&ts.isStringLiteralLike(n.whenTrue))found=n.whenTrue.text;ts.forEachChild(n,w)})(exprOf.get(id));if(!found)throw Error('zh text missing '+id);return clean(found).replace(/[.。]?$/,'。')}
const custom={};
for(const id of ['crusader.0.s1bf','bard.2.s2bf','priest.2.s2bf','soul_linker.2.s1bf'])custom[id]=zhBranch(id);
const share=Number(code.match(/[,; ]_P=(0?\.\d+)[,;]/)?.[1]);
if(!(share>0)||share!==C.chargePath||!T(exprOf.get('knight.0.s2af')).includes('"chargePath"'))throw Error('Charge path share changed');
custom['knight.0.s2af']='衝鋒攻擊會輾過路上的敵人：使其承受該擊 '+pct(share)+' 的傷害並被擊飛。';
const spirit=T(exprOf.get('soul_linker.1.s2bf')).match(/\[Y\(([\d.]+)\),Ue\((\d+)\),aa\(([\d.]+)\)\]/);
if(!spirit||JSON.stringify(spirit.slice(1).map(Number))!==JSON.stringify(C.slSpirit))throw Error('Soul Linker spirit stats changed');
custom['soul_linker.1.s2bf']='+'+pct(+spirit[1])+' 傷害, +'+spirit[2]+' 最大 HP, 急速 +'+num(spirit[3]*100)+'。';

const same=(a,b)=>{const n=s=>(s||'').replace(/[\s。.，,；;：:（）()「」]/g,'');return n(a)===n(b)};
const changed={rank2:[],rank3:[]};
for(const r of res){
 const node=byId.get(r.id);
 if(r.rank===3){
  // summary stays as the category label that names nodes and path outlines.
  node.officialDesc=r.game;node.maxEffect=r.max?'滿級時：'+r.max:'';changed.rank3.push(r.id);
 }else if(!same(node.summary,r.game)){
  if(r.group!=='final')throw Error('Unreviewed second-job step drift '+r.id);
  node.summary=r.game;changed.rank2.push(r.id);
 }
}
for(const [id,text] of Object.entries(custom)){const node=byId.get(id);if(!same(node.summary,text)){node.summary=text;changed.rank2.push(id)}}
if(changed.rank3.length!==522)throw Error('Unexpected third-job coverage '+changed.rank3.length);
const output=JSON.stringify(talents,null,2)+'\n';
if(clean(output)!==output)throw Error('Invisible characters in output');
console.log('rendered',res.length,'second-job changed',changed.rank2.length,'third-job described',changed.rank3.length);
if(process.argv.includes('--write'))fs.writeFileSync(talentsPath,output);
