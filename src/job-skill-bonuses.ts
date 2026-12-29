export type GearSkillBonus={id:string;source:string;bonus:number};
type AppliedTalent={key:string;name:string;value:number};
export type SkillBonusRow={value:number;sources:{label:string;value:number}[]};
/** Display the same already-computed contributions by exact skill identity.
 * Never add generic stats, guess conditional effects, or claim final DPS. */
export function skillBonusRows(gear:readonly GearSkillBonus[],talents:readonly AppliedTalent[]){
 const rows=new Map<string,SkillBonusRow>();
 const append=(id:string,label:string,value:number)=>{
  if(!value)return;
  const row=rows.get(id)??{value:0,sources:[]};
  row.value+=value;row.sources.push({label,value});rows.set(id,row);
 };
 for(const {id,source,bonus} of gear)append(id,source,bonus);
 for(const effect of talents)if(effect.key.startsWith('skillDamage:'))append(effect.key.slice('skillDamage:'.length),'天賦 · '+effect.name,effect.value);
 return rows;
}
