import {spawn} from 'node:child_process';
import {existsSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const scripts=new URL('./',import.meta.url);
const timeout=Number(process.env.SMOKE_TIMEOUT_MS??180_000);
if(!Number.isSafeInteger(timeout)||timeout<1||timeout>2_147_483_647){
  console.error('SMOKE_TIMEOUT_MS 必須是 1 至 2147483647 的整數（毫秒）');
  process.exit(1);
}
if(!existsSync(new URL('../dist/index.html',import.meta.url))){
  console.error('找不到 dist/index.html，請先執行 npm run build');
  process.exit(1);
}

function run(file){
  return new Promise(resolve=>{
    const child=spawn(process.execPath,['scripts/'+file],{cwd:root,stdio:'inherit'});
    let timedOut=false;
    const timer=setTimeout(()=>{
      timedOut=true;
      child.kill('SIGKILL');
    },timeout);
    child.on('error',error=>console.error(file,error.message));
    child.once('close',code=>{
      clearTimeout(timer);
      resolve(timedOut?'逾時':code===0?'通過':'失敗');
    });
  });
}

const files=readdirSync(scripts).filter(file=>file.includes('smoke')&&file.endsWith('.mjs')&&file!=='run-smokes.mjs').sort();
if(!files.length)throw new Error('找不到煙霧測試');
const results={通過:[],失敗:[],逾時:[]};
for(const file of files){
  console.log('\n▶ '+file);
  try{
    results[await run(file)].push(file);
  }catch(error){
    console.error(file,error.message);
    results.失敗.push(file);
  }
}
console.log('\n煙霧測試共 '+files.length+' 支');
for(const [status,names] of Object.entries(results)){
  console.log(status+' '+names.length,names.join(', '));
}
if(results.失敗.length||results.逾時.length)process.exitCode=1;
