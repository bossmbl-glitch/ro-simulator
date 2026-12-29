// Independent report contract for WIP 0012ff0. Never derive historical order from a live registry.
export const dummyV2Engine='rolling-cutter-dummy-v2' as const;
export const dummyV2Sources=Object.freeze([
 'direct','ambush','ifrit','firework','stomp','volley',
 'scythe','pharaoh','thunder','earthquake','colossus','burrow','areaBurn','pillar','phantom','energyLink',
 'meteor','bomb','sun','servant','overload','burningKnight','samurai','highHp','lowHp','demonBlood','execute',
 'curse','frostBite','solstice','nightmare','retribution','reflect','guardReflect','tentacle','avatar',
 'sandWolves','beastPack','hatch','frozenDebt','pillarBurn',
] as const);

const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const nonnegative=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const count=(x:unknown)=>nonnegative(x)&&Number.isSafeInteger(x);

// Checks only the report and its totals. Scene evidence and paired models require separate validation.
export function isDummyV2ReportSummary(value:unknown):boolean{
 if(!object(value)||value.engine!==dummyV2Engine||!nonnegative(value.duration)||value.duration<1||value.duration>120)return false;
 const report=value.report;
 if(!object(report)||Object.keys(report).length!==dummyV2Sources.length)return false;
 let all=0,primary=0;
 for(const key of dummyV2Sources){
  if(!Object.hasOwn(report,key))return false;
  const line=report[key];
  if(!object(line)||!nonnegative(line.damage)||!nonnegative(line.primary)||line.primary>line.damage||
   !count(line.activations)||!count(line.hits))return false;
  all+=line.damage;
  primary+=line.primary;
 }
 return Number.isFinite(all)&&Number.isFinite(primary)&&all/value.duration===value.allDps&&primary/value.duration===value.primaryDps;
}
