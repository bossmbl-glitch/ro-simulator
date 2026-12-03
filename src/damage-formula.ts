// V0.19.1 client (soul_linker hz84c9b7bd), static reading: function Fi turns ATK/MATK into the
// 「威力」 multiplier; third jobs reuse the second-job curve. Basic attacks raise the first-job part
// to an exponent (0.5, plus 0.15 from second job on) and keep the job-change jump in full.
export type JobTier=1|2;

export function attackPower(atk:number,tier:JobTier):number{
 const ratio=Math.max(0,atk)/15.46;
 if(tier===1)return 1+ratio**2*0.045;
 return Math.max(1+ratio**3*0.0075,1.5*attackPower(atk,1));
}

export function basicAttackPower(atk:number,tier:JobTier):number{
 const jump=attackPower(atk,tier)/attackPower(atk,1);
 return attackPower(atk,1)**(tier===1?0.5:0.65)*jump;
}
