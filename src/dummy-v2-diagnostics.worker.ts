import {diagnoseV2,type DiagnosticRequest,type DiagnosticResponse} from './dummy-v2-diagnostics.ts';

self.onmessage=({data}:MessageEvent<DiagnosticRequest>)=>{
 let result:DiagnosticResponse;
 try{result={data:diagnoseV2(data)};}
 catch(error){result={error:error instanceof Error&&error.message==='V2 trace event limit exceeded'?'limit':'invalid'};}
 self.postMessage(result);
};
