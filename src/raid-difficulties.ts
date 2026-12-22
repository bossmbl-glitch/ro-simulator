// HANS V0.28.40: raid difficulty configuration and card registrations.
export const RAID_DIFFICULTIES = [
 {id:0,name:'普通',suffix:'・副本',cardMultiplier:4.2,idOffset:6,gearMultiplier:null,affixMultiplier:null},
 {id:1,name:'惡夢',suffix:'・惡夢',cardMultiplier:6.3,idOffset:30,gearMultiplier:1.05,affixMultiplier:.7},
 {id:2,name:'地獄',suffix:'・地獄',cardMultiplier:8.4,idOffset:31,gearMultiplier:1.07,affixMultiplier:1.1},
 {id:3,name:'地獄Ⅱ',suffix:'・地獄Ⅱ',cardMultiplier:10.5,idOffset:32,gearMultiplier:1.09,affixMultiplier:1.5},
 {id:4,name:'地獄Ⅲ',suffix:'・地獄Ⅲ',cardMultiplier:12.6,idOffset:33,gearMultiplier:1.11,affixMultiplier:1.9},
 {id:5,name:'地獄Ⅳ',suffix:'・地獄Ⅳ',cardMultiplier:14,idOffset:34,gearMultiplier:1.13,affixMultiplier:2.3},
 {id:6,name:'地獄Ⅴ',suffix:'・地獄Ⅴ',english:'Hell V',ord:10.2,cardMultiplier:16.8,idOffset:35,gearMultiplier:1.13,affixMultiplier:2.3},
] as const;

export function cardAbilityLevel(lap:number,difficulty=0,plus=0,raid=false):number {
 if(raid&&!difficulty&&plus)return 17+plus;
 return difficulty ? 12+Math.min(difficulty,5) : plus ? 7+plus : lap;
}

export const raidHpText=(n?:number)=>n==null?'待確認':n.toLocaleString('zh-TW')+' 億';
export const raidMultiplierText=(n?:number)=>n==null?'待確認':'×'+n;
