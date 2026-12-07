import {optimizeCards,searchLiveTarget} from './card-loadout';
import type {FitInput, SocketPhase} from './card-loadout';

type Request = {input:FitInput; timeLimitMs:number};
export type FitMessage =
 | {type:'progress'; changes:number; phase:SocketPhase}
 | {type:'update'; result:ReturnType<typeof optimizeCards>}
 | {type:'result'; result:ReturnType<typeof optimizeCards>};

self.addEventListener('message',(event:MessageEvent<Request>) => {
 const {input,timeLimitMs} = event.data;
 const send = (message:FitMessage) => self.postMessage(message);
 const result = input.mode === 'target' && input.cost
  ? searchLiveTarget(input,result => send({type:'update',result}))
  : optimizeCards(input,{timeLimitMs,onRound:(changes,phase) => send({type:'progress',changes,phase})});
 send({type:'result',result});
});
