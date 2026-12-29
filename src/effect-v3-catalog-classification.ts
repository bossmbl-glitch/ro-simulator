/** Read-only presentation helpers over the existing automatic classifier.
 * Canonical count is not a count of all hero/raid catalog variants. */
import {classifyAllAutomaticEffects,classifyAutomaticEffect} from './effect-v3-automatic-reference.ts';

type Classification=ReturnType<typeof classifyAutomaticEffect>;
export type AutomaticCatalogStatus=Classification['status'];
export const automaticCatalogLabels:Readonly<Record<AutomaticCatalogStatus,string>>={
 'automatic-partial':'部分自動參考','already-v2':'既有共用 V2','manual-required':'須明示事件','unsupported':'數值待證',
};
export const automaticCatalogStatusOrder=Object.keys(automaticCatalogLabels) as AutomaticCatalogStatus[];
export function automaticCatalogCounts(){
 const counts:Record<AutomaticCatalogStatus,number>={'automatic-partial':0,'already-v2':0,'manual-required':0,unsupported:0};
 for(const row of classifyAllAutomaticEffects())if(row.catalogId===row.canonicalId)counts[row.status]++;
 return counts;
}
export function automaticCatalogStatusFilter(filter:string):AutomaticCatalogStatus|null{
 const status=filter.startsWith('auto:')?filter.slice(5):'';
 return automaticCatalogStatusOrder.find(s=>s===status)??null;
}
/** Short shared UI vocabulary, derived from the actual missing-input contracts.
 * Never selects a calculation or pretends to translate an exact rule; the
 * original full contract remains available beside these searchable categories. */
const operandWords:readonly [RegExp,string][]=[
 [/opening|revival|revive/i,'進場／復活'],
 [/kill|death|victim|execute|dead/i,'擊殺／死亡'],
 [/dodge|flee/i,'閃避'],
 [/hurt|lethal|fatal|incoming|attacker|protection|prevention|received/i,'受擊／防護'],
 [/\bHP\b|health|heal|regen/i,'血量／回復'],
 [/basic attack|basic.hit|normal.attack|\bbasic\b/i,'普攻'],
 [/cast|skill/i,'施放／技能'],
 [/hit|critical|trigger|eligible|eligibility/i,'命中／觸發資格'],
 [/count|counter|stack|mark|poison|frozen|charge/i,'計數／層數／狀態'],
 [/ready|readiness|cooldown|reset|phase|interval|timer|timing|cadence|window|frequency|duration|tick|opportunity|expiry|spacing|ordering/i,'冷卻／相位／時序'],
 [/roll|rng|chance|random/i,'機率抽樣'],
 [/damage|DPS|basis|operand|stat unit|coefficient|armor|haste/i,'傷害基準／屬性'],
 [/target|geometry|center|distance|range|radius|path|origin|forward|angle|recipient|actor|ownership|owner/i,'目標／位置／歸屬'],
 [/move|movement|stationary/i,'移動'],
 [/shield|immunity|mitigation/i,'護盾／減傷'],
 [/summon|entity|spawn|offering|charm|turret|shot/i,'召喚物／實體'],
 [/\bset\b|\bS[0-9]+\b|pair|key|version|identity|interaction/i,'套裝／搭檔／版本與交互'],
];
export function automaticOperandTopics(required:readonly string[]):string[]{
 const text=required.join('; ');
 const topics=operandWords.filter(([pattern])=>pattern.test(text)).map(([,label])=>label);
 return topics.length?topics:['精確條件／操作數'];
}
