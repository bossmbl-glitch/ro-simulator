import data from './data/hans-gear-sets.json' with {type:'json'};

export type GearSet=typeof data.sets[number]&{needH5?:boolean};
export const slotLabels:Record<string,string>={
 head_top:'頭上',head_mid:'頭中',head_low:'頭下',armor:'盔甲',garment:'披肩',shoes:'鞋子',shield:'盾牌',acc:'飾品'
};
export const tiers=[['all','全部'],['bd1','無際'],['10','T10'],['9','T9'],['8','T8'],['old','早期']] as const;
export function tierLabel(set:GearSet){
 return set.needH5?'限 T10・地獄Ⅴ':'boundless' in set&&set.boundless?'限 T10・無際':set.needT11?'限 T10・第五章／英雄':set.tier?'T'+set.tier:'早期';
}
export function parseSetId(params:URLSearchParams){
 const id=params.get('set');
 return data.sets.some(set=>set.id===id)||import.meta.env?.VITE_JERRY_PRIVATE_SITE==='1'&&['hell_dragon','hell_crimson','hell_abyss'].includes(id??'')?id:null;
}
export function filterSets(query='',tier='all',sets:readonly GearSet[]=data.sets){
 const keyword=query.trim().toLowerCase();
 const matches=(name:string)=>name.toLowerCase().includes(keyword);
 const tierMatches=(set:GearSet)=>tier==='all'||(tier==='bd1'?'boundless' in set&&Boolean(set.boundless):tier===String(set.tier??'old'));
 return sets.filter(set=>tierMatches(set)&&
  (matches(set.name)||set.pieces.some(group=>group.some(piece=>matches(piece.name)))))
  .sort((a,b)=>(b.tier??0)-(a.tier??0)||Number(!!b.needT11)-Number(!!a.needT11));
}

const labels:Record<string,string>={
 '對頭目與菁英的傷害':'頭目','最大 HP':'HP','暴擊率':'暴率','暴擊傷害':'暴傷','經驗值':'經驗'
};
const stats=['STR','AGI','VIT','INT','DEX','LUK'];
const order=['傷害','頭目','暴率','暴傷','HP','減傷','閃避','經驗','全屬性',...stats];
export function setBonusLines(set:GearSet):Array<{pieces:number;text:string}>{
 if('lines' in set&&Array.isArray(set.lines)&&set.lines.length>0){
  return set.lines.map(line=>{
   const match=String(line).match(/^(\d+)\s*件[：:]\s*(.+)$/);
   return match?{pieces:Number(match[1]),text:match[2]}:{pieces:0,text:String(line)};
  });
 }
 return set.bonuses.map(bonus=>({pieces:bonus.pieces,text:bonus.effects.join('、')}));
}
export function summarizeSetBonuses(bonuses:GearSet['bonuses']){
 const totals=new Map<string,number>();
 const other:string[]=[];
 for(const {effects} of bonuses)for(const effect of effects){
  const match=effect.match(/^(.+?)\s*\+(\d+(?:\.\d+)?)(%?)$/);
  if(!match){other.push(effect);continue}
  const [,name,value,unit]=match;
  const key=(labels[name]??name)+unit;
  totals.set(key,Math.round(((totals.get(key)??0)+Number(value))*100)/100);
 }
 const common=totals.get('STR');
 if(common!==undefined&&stats.every(stat=>totals.get(stat)===common)){
  stats.forEach(stat=>totals.delete(stat));
  totals.set('全屬性',common);
 }
 const rank=(key:string)=>order.indexOf(key.replace(/%$/,''));
 return [...totals].sort(([a],[b])=>rank(a)-rank(b)).map(([key,value])=>
  key.endsWith('%')?key.slice(0,-1)+' +'+value+'%':key+' +'+value
 ).concat(other).join('・');
}
