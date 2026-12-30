import type {CardOption,FitSlot} from './card-loadout.ts';

/** Read-only trial destinations. Only existing, uniquely identified sockets of the
 * card's socket type may be selected. "Locked" and "required" are optimization
 * preferences, not limits on an isolated simulation; unopened slots are excluded. */
export function legalTrialSlots(slots:readonly FitSlot[],card:CardOption|undefined):FitSlot[]{
 if(!card)return [];
 const counts=new Map<string,number>();
 slots.forEach(slot=>counts.set(slot.id,(counts.get(slot.id)??0)+1));
 return slots.filter(slot=>!!slot.id&&counts.get(slot.id)===1&&!slot.unopened&&slot.type===card.card.equipSlot);
}

export function trialPlacement(slots:readonly FitSlot[],card:CardOption|undefined,slotId:string){
 const slot=legalTrialSlots(slots,card).find(value=>value.id===slotId);
 if(!card||!slot)return null;
 return {slot,cards:slots.map(value=>value.id===slot.id?card:value.current)};
}

const partNames:Record<string,string>={
 'head-top':'頭飾（上）','head-low':'頭飾（下）','head-mid':'頭飾（中）',
 main:'主手武器',armor:'護甲','off:weapon':'副手武器','off:shield':'副手盾牌',
 off:'副手',garment:'披肩',shoes:'鞋子','accessory-left':'左飾品','accessory-right':'右飾品',
};
const typeNames:Record<string,string>={headgear:'頭飾',weapon:'武器',shield:'盾牌',armor:'護甲',garment:'披肩',shoes:'鞋子',accessory:'飾品'};

export function trialPartKey(slot:FitSlot){return slot.partKey??slot.id.replace(/:\d+$/,'');}
export function trialPartName(slot:FitSlot){return partNames[trialPartKey(slot)]??typeNames[slot.type]??'裝備';}
export function trialSocketNumber(slot:FitSlot){
 const raw=slot.socketIndex??(slot.id.match(/:(\d+)$/)?Number(slot.id.match(/:(\d+)$/)![1]):NaN);
 return Number.isInteger(raw)&&raw>=0?raw+1:null;
}
export function trialSocketLabel(slot:FitSlot){
 const number=trialSocketNumber(slot);
 return (number===null?'孔位':'第 '+number+' 孔')+'（'+(slot.current?.name??'空孔位')+'）';
}
