import {createRoleBattleSession,type RoleWorkerMessage} from './role-battle-worker-contract.ts';

const session=createRoleBattleSession();
self.onmessage=({data}:MessageEvent<RoleWorkerMessage>)=>self.postMessage(session.handle(data));
