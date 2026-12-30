import type {dummyV2Sources} from './dummy-v2-report.ts';
// Display-only provenance for the historical model source keys. Never use these
// labels to infer skill learning, talent damage or individual card contribution.
export const cardDamageSourceProvenance={
 ambush:{cardId:4678,cardName:'傘蜥王卡片',effectName:'伏擊'},
 scythe:{cardId:4147,cardName:'巴風特卡片',effectName:'惡魔之鐮'},
} as const;
export const sourceNames:Record<typeof dummyV2Sources[number],string> = {
 direct:'迴旋斬',ambush:cardDamageSourceProvenance.ambush.cardName+'・'+cardDamageSourceProvenance.ambush.effectName,ifrit:'燃燒・伊芙莉特',
 firework:'迴旋斬・爆竹',stomp:'冰原踐踏',volley:'變異連射',
 scythe:cardDamageSourceProvenance.scythe.cardName+'・'+cardDamageSourceProvenance.scythe.effectName,pharaoh:'法老詛咒',thunder:'連鎖閃電',earthquake:'變異震地',colossus:'巨像踐踏',burrow:'鑽地突刺',
 areaBurn:'燃燒・範圍命中',pillar:'地獄火柱',pillarBurn:'燃燒・地獄火柱',phantom:'幻影分身',energyLink:'能量線',
 meteor:'隕石',bomb:'炸彈',sun:'太陽審判',servant:'冥王的僕從',overload:'魔力過載',
 burningKnight:'死靈騎士・對燃燒增傷',samurai:'元靈武士・低血增傷',highHp:'高血量增傷',lowHp:'低血量增傷',demonBlood:'魔王之血',execute:'目標低血增傷',
 curse:'王之詛咒・增傷',frostBite:'長夜狼嚎',solstice:'冬至・晝長',nightmare:'永夜・標記與濺射',
 retribution:'受擊反擊',reflect:'免傷反射',guardReflect:'反射與護盾',tentacle:'觸手反擊',avatar:'化身・暗影彈',
 sandWolves:'沙狼群',beastPack:'召喚獸群',hatch:'蟲巢・孵化',frozenDebt:'封印債',
};

const timelineNumber=new Intl.NumberFormat('zh-TW',{maximumFractionDigits:2});
export function formatTimelineDamage(value:number){
 return value!==0&&Math.abs(value)<.005?value.toExponential(2):timelineNumber.format(value);
}
