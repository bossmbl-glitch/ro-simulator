// 官方圖書館自動更新：抓官方主程式檔 → 解析圖書館 → 與上一份快照比差異 → 寫差異報告。
// 只讀官方公開靜態檔，不登入、不執行遊戲程式；快照存在 repo 外，不進 Git。
import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import {execFileSync} from 'child_process'; import {fileURLToPath} from 'url';
const HERE=path.dirname(fileURLToPath(import.meta.url));
const OUT=process.argv[2]||'C:\\AI-Workspace\\_artifacts\\hans-library';
const OFF='https://ro.hans-webgametw.com/';
fs.mkdirSync(path.join(OUT,'history'),{recursive:true});
const stamp=new Date().toLocaleString('sv-SE',{timeZone:'Asia/Taipei'}).replace(' ','_').replace(/:/g,'');
const log=[];const say=s=>{console.log(s);log.push(s)};
async function get(u){for(let k=0;k<4;k++){try{const r=await fetch(u,{headers:{'User-Agent':'Mozilla/5.0'}});if(!r.ok)throw Error(r.status);return Buffer.from(await r.arrayBuffer())}catch(e){if(k==3)throw e;await new Promise(r=>setTimeout(r,5000*(k+1)))}}}
const flat=(lib)=>{const lines=[];
 const emit=(ch,h,b)=>{const k=b.k,pre=`${ch.id}｜${ch.name}｜${h||''}｜`;
  if(k==='title')lines.push(pre+'副標｜'+(b.sub||''));
  else if(k==='steps')b.items.forEach(x=>lines.push(pre+'步驟｜'+x.t+'：'+x.d));
  else if(k==='table'){lines.push(pre+'表頭｜'+b.head.join('｜'));b.rows.forEach(r=>lines.push(pre+'列｜'+r.join('｜')))}
  else if(k==='list')b.items.forEach(x=>lines.push(pre+'項｜'+x));
  else if(k==='note')lines.push(pre+'提示｜'+b.v);
  else if(k==='p')lines.push(pre+'段落｜'+b.v);
  else if(k==='sec')b.body.forEach(x=>emit(ch,b.h,x));
  else lines.push(pre+'其他｜'+JSON.stringify(b));};
 for(const ch of lib)for(const b of ch.blocks)emit(ch,'',b);return lines;};
let idx;try{idx=(await get(OFF)).toString('utf8')}catch(e){say('官方網站連不上，這次跳過：'+e.message);fs.writeFileSync(path.join(OUT,'latest-run.txt'),stamp+'\n'+log.join('\n'));process.exit(0)}
const m=idx.match(/src="\.\/(build\/main-[^"]+\.js)"/);if(!m){say('找不到主程式檔，官方首頁結構可能改了');process.exit(1)}
const js=await get(OFF+m[1]);const sha=crypto.createHash('sha256').update(js).digest('hex');
const statePath=path.join(OUT,'state.json');const prev=fs.existsSync(statePath)?JSON.parse(fs.readFileSync(statePath,'utf8')):null;
if(prev&&prev.sha===sha){say('主程式檔沒變（'+m[1].split('/').pop()+'），不需重新解析');fs.writeFileSync(path.join(OUT,'latest-run.txt'),stamp+'\n'+log.join('\n'));process.exit(0)}
const tmp=path.join(OUT,'_main.js');fs.writeFileSync(tmp,js);
if(!fs.existsSync(path.join(HERE,'node_modules')))execFileSync('cmd',['/c','npm.cmd install --silent --no-audit --no-fund'],{cwd:HERE});
let lib;
try{
 execFileSync('node',[path.join(HERE,'libstatic.mjs'),tmp,path.join(OUT,'_library.json')],{stdio:'pipe'});
 lib=JSON.parse(fs.readFileSync(path.join(OUT,'_library.json'),'utf8'));
}catch(e){
 const msg='解析官方圖書館失敗（官方打包可能改了），沒有覆寫舊快照：'+String(e.message).split('\n')[0];
 fs.writeFileSync(path.join(OUT,'latest-diff.md'),'# HANS 圖書館更新報告\n\n檢測時間：'+stamp+'\n\n## 警告\n- '+msg+'\n',/*utf8*/'utf8');
 fs.writeFileSync(path.join(OUT,'latest-run.txt'),stamp+'\n'+msg);
 console.log(msg);
 process.exitCode=1;
}finally{
 fs.rmSync(tmp,{force:true});fs.rmSync(path.join(OUT,'_library.json'),{force:true});
}
if(!lib)process.exit(1);
const lines=flat(lib);
const warn=[];if(lib.length<25)warn.push(`章節只有 ${lib.length} 個（上次 ${prev?prev.chapters:'—'}），解析可能壞了`);
const empty=lib.filter(c=>!c.blocks.length).map(c=>c.id);if(empty.length)warn.push('這些章節抽不到內容：'+empty.join('、'));
if(prev&&lines.length<prev.lines*0.7)warn.push(`內容行數從 ${prev.lines} 掉到 ${lines.length}，解析可能壞了`);
if(warn.length){
 const msg='解析結果異常，沒有覆寫舊快照與雜湊（下次會重試）：'+warn.join('；');
 fs.writeFileSync(path.join(OUT,'latest-diff.md'),'# HANS 圖書館更新報告\n\n檢測時間：'+stamp+'\n主程式檔：'+m[1].split('/').pop()+'\n\n## 警告\n'+warn.map(x=>'- '+x).join('\n')+'\n\n舊快照保留不動。\n','utf8');
 fs.writeFileSync(path.join(OUT,'latest-run.txt'),stamp+'\n'+msg);
 console.log(msg);process.exit(2);
}
const curDir=path.join(OUT,'current');fs.mkdirSync(curDir,{recursive:true});
const curFile=path.join(curDir,'library.txt');
let report=`# HANS 圖書館更新報告\n\n檢測時間：${stamp}（台灣時間）\n主程式檔：${m[1].split('/').pop()}\nSHA-256：${sha}\n章節 ${lib.length}、內容 ${lines.length} 行\n\n`;
if(warn.length)report+='## 警告\n'+warn.map(x=>'- '+x).join('\n')+'\n\n';
if(fs.existsSync(curFile)){
 const old=fs.readFileSync(curFile,'utf8').split('\n');const so=new Set(old),sn=new Set(lines);
 const add=lines.filter(l=>!so.has(l)),del=old.filter(l=>l&&!sn.has(l));
 report+=`## 差異（相對上一份快照）\n新增 ${add.length} 行、移除 ${del.length} 行\n\n`;
 const by={};const put=(l,s)=>{const [id,name]=l.split('｜');((by[id+'｜'+name]??={add:[],del:[]})[s]).push(l.split('｜').slice(2).join('｜'))};
 add.forEach(l=>put(l,'add'));del.forEach(l=>put(l,'del'));
 for(const [k,v] of Object.entries(by)){report+=`### ${k}\n`;v.add.slice(0,40).forEach(x=>report+='+ '+x+'\n');if(v.add.length>40)report+=`+ …另 ${v.add.length-40} 行\n`;v.del.slice(0,40).forEach(x=>report+='- '+x+'\n');if(v.del.length>40)report+=`- …另 ${v.del.length-40} 行\n`;report+='\n'}
 if(!add.length&&!del.length)report+='文字內容沒有變化（只是程式檔重新打包）。\n';
 fs.copyFileSync(curFile,path.join(OUT,'history',stamp+'.txt'));
}else report+='這是第一份快照，沒有可比較的舊版。\n';
fs.writeFileSync(curFile,lines.join('\n'),'utf8');
fs.writeFileSync(statePath,JSON.stringify({sha,main:m[1],checkedAt:stamp,chapters:lib.length,lines:lines.length},null,1));
fs.writeFileSync(path.join(OUT,'latest-diff.md'),report,'utf8');
fs.writeFileSync(path.join(OUT,'latest-run.txt'),stamp+'\n已更新快照\n'+warn.join('\n'));
console.log(report.split('\n').slice(0,12).join('\n'));
