// Wiki-only second-job pages removed on 2026-11-29: HANS V0.17.3 registers
// kagerou and rebellion once each, as third jobs. Old links resolve to those.
export const RETIRED_JOBS:Record<string,string>={kagerou:'kagerou_rank3',rebellion:'rebellion_rank3'};
export const currentJobId=(job:string)=>RETIRED_JOBS[job]??job;
