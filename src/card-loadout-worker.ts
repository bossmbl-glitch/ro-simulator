import {optimizeCards} from './card-loadout';
import type {FitInput} from './card-loadout';

type Request = {input:FitInput; timeLimitMs:number};
export type FitMessage =
 | {type:'progress'; changes:number}
 | {type:'result'; result:ReturnType<typeof optimizeCards>};

self.addEventListener('message',(event:MessageEvent<Request>) => {
 const {input,timeLimitMs} = event.data;
 const send = (message:FitMessage) => self.postMessage(message);
 const result = optimizeCards(input,{timeLimitMs,onRound:changes => send({type:'progress',changes})});
 send({type:'result',result});
});
