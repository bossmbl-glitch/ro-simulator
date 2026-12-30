/** Explicit probability inputs, intentionally independent of the JERRY and
 * HANS discovery/drop-rate registries. A probability per eligible roll is a
 * fraction from 0 to 1 (e.g. 2% = 0.02), never a hidden rate or a slider value.
 * All rolls must refer to the same card and reporting scope. The caller
 * supplies the number of independent rolls, not a presumed player count. */
export type CardFarmInput={
 readonly probabilityPerRoll:number;
 readonly independentRollsPerRun:number;
 readonly completionSeconds:number;
 readonly betweenRunsSeconds:number;
};
export type CardFarmEfficiency={
 readonly basis:'explicit-independent-rolls';
 readonly cycleSeconds:number;
 readonly runsPerHour:number;
 readonly expectedCardsPerRun:number;
 readonly chanceAtLeastOnePerRun:number;
 readonly expectedCardsPerHour:number;
 /** Long-run time per expected card, not the wait for first success. Null means
  * no finite representable value (zero expected yield or beyond number range). */
 readonly meanHoursPerCard:number|null;
 /** Expected elapsed time until first successful run finishes: failed-run
  * cycles include downtime, the final successful run does not. */
 readonly meanHoursUntilSuccessfulRun:number|null;
};
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const finitePositiveRatio=(numerator:number,denominator:number):number|null=>{
 if(denominator<=0)return null;
 const value=numerator/denominator;
 return Number.isFinite(value)&&value>0?value:null;
};
/** Reject missing, malformed, incompatible or non-finite inputs rather than
 * silently clamping numbers. Zero chance and zero rolls are real zero yield.
 * The outputs are mathematical expectations, not guarantees, actual kill
 * counts, or an assumption that in-game rolls are independent. */
export function calculateCardFarmEfficiency(input:CardFarmInput):CardFarmEfficiency|null{
 if(!input)return null;
 const {probabilityPerRoll:p,independentRollsPerRun:n,completionSeconds:run,betweenRunsSeconds:gap}=input;
 if(!finite(p)||p<0||p>1||!Number.isSafeInteger(n)||n<0||
  !finite(run)||run<=0||!finite(gap)||gap<0)return null;
 const cycleSeconds=run+gap,runsPerHour=3600/cycleSeconds;
 if(!Number.isFinite(cycleSeconds)||!Number.isFinite(runsPerHour)||runsPerHour<=0)return null;
 const expectedCardsPerRun=p*n;
 // 1 - (1 - p)^n computed stably at very small p. Branch at p=1 or n=0 to
 // avoid log(0)×0, while keeping certain/zero events exactly representable.
 const chanceAtLeastOnePerRun=n===0||p===0?0:p===1?1:-Math.expm1(n*Math.log1p(-p));
 const expectedCardsPerHour=expectedCardsPerRun*runsPerHour;
 if(!Number.isFinite(expectedCardsPerHour)||(p>0&&n>0&&expectedCardsPerHour===0))return null;
 const firstHours=chanceAtLeastOnePerRun>0?((1-chanceAtLeastOnePerRun)/chanceAtLeastOnePerRun)*(cycleSeconds/3600)+run/3600:null;
 return {basis:'explicit-independent-rolls',cycleSeconds,runsPerHour,expectedCardsPerRun,chanceAtLeastOnePerRun,
  expectedCardsPerHour,meanHoursPerCard:finitePositiveRatio(1,expectedCardsPerHour),
  meanHoursUntilSuccessfulRun:firstHours!==null&&Number.isFinite(firstHours)&&firstHours>0?firstHours:null};
}
export type CardFarmPlan=CardFarmInput&{
 readonly id:string;
 readonly label:string;
 /** Personal yield or whole team's yield: never multiply/divide by team size
  * automatically, and never compare a personal rate to a team rate. */
 readonly scope:'personal'|'team';
 readonly teamSize:number;
};
/** Rank plan expectations, keeping original input order on equal yield. Team
 * size is descriptive; the user supplies actual probability and actual eligible
 * rolls in the chosen scope. Every plan must use the same scope. */
export function compareCardFarmPlans(plans:readonly CardFarmPlan[]){
 if(!Array.isArray(plans)||plans.length===0)return null;
 const ids=new Set<string>(),scope=plans[0]?.scope;
 if(scope!=='personal'&&scope!=='team')return null;
 const comparisons=plans.map((plan,index)=>{
  if(!plan||typeof plan.id!=='string'||!plan.id.trim()||ids.has(plan.id)||
   typeof plan.label!=='string'||!plan.label.trim()||plan.scope!==scope||
   !Number.isSafeInteger(plan.teamSize)||plan.teamSize<1)return null;
  ids.add(plan.id);
  const efficiency=calculateCardFarmEfficiency(plan);
  return efficiency?{id:plan.id,label:plan.label,scope:plan.scope,teamSize:plan.teamSize,efficiency,index}:null;
 });
 if(comparisons.some(row=>row===null))return null;
 const ranked=comparisons.filter(row=>row!==null)
  .sort((a,b)=>b.efficiency.expectedCardsPerHour-a.efficiency.expectedCardsPerHour||a.index-b.index)
  .map(({index:_,...row})=>row);
 return {basis:'explicit-independent-rolls' as const,scope,ranked};
}
