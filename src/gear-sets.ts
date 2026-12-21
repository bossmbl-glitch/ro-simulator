import data from './data/hans-gear-sets.json' with {type:'json'};

export type GearSet=typeof data.sets[number];
export const slotLabels:Record<string,string>={
 head_top:'頭上',head_mid:'頭中',head_low:'頭下',armor:'盔甲',garment:'披肩',shoes:'鞋子',shield:'盾牌',acc:'飾品'
};
export const tiers=[['all','全部'],['10','T10'],['9','T9'],['8','T8'],['old','早期']] as const;
export function tierLabel(set:GearSet){
 return set.needT11?'限 T10・第五章／英雄':set.tier?'T'+set.tier:'早期';
}
export function parseSetId(params:URLSearchParams){
 const id=params.get('set');
 return data.sets.some(set=>set.id===id)?id:null;
}
export function filterSets(query='',tier='all'){
 const keyword=query.trim().toLowerCase();
 const matches=(name:string)=>name.toLowerCase().includes(keyword);
 return data.sets.filter(set=>(tier==='all'||tier===String(set.tier??'old'))&&
  (matches(set.name)||set.pieces.some(group=>group.some(piece=>matches(piece.name)))))
  .sort((a,b)=>(b.tier??0)-(a.tier??0)||Number(!!b.needT11)-Number(!!a.needT11));
}

const labels:Record<string,string>={
 '對頭目與菁英的傷害':'頭目','最大 HP':'HP','暴擊率':'暴率','暴擊傷害':'暴傷','經驗值':'經驗'
};
const stats=['STR','AGI','VIT','INT','DEX','LUK'];
const order=['傷害','頭目','暴率','暴傷','HP','減傷','閃避','經驗','全屬性',...stats];
export function summarizeSetBonuses(bonuses:GearSet['bonuses']){
 const totals=new Map<string,number>();
 const other:string[]=[];
 for(const {effects} of bonuses)for(const effect of effects){
  const match=effect.match(/^(.+?)\s*\+(\d+)(%?)$/);
  if(!match){other.push(effect);continue}
  const [,name,value,unit]=match;
  const key=(labels[name]??name)+unit;
  totals.set(key,(totals.get(key)??0)+Number(value));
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
