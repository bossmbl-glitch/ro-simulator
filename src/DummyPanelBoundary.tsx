import {Component,type ReactNode} from 'react';
import {dummyPanelFailure,type DummyPanelFailure} from './dummy-panel-recovery';
/** A failed skill report or stale chunk must not unmount the role editor or navigate away. */
export class DummyPanelBoundary extends Component<{children:ReactNode;canReload?:boolean},{failed:DummyPanelFailure|null;attempt:number}>{
 state={failed:null as DummyPanelFailure|null,attempt:0};
 static getDerivedStateFromError(error:unknown){return {failed:dummyPanelFailure(error)};}
 render(){
  const failure=this.state.failed;
  if(failure)return <section className="dummy-box" aria-label="傷害木樁"><h2>傷害木樁</h2>
   <p role="alert">{failure==='asset'?'木樁程式未完整載入，可能是網站剛更新。':'木樁暫時無法計算這份設定。'}角色與目前配裝未被木樁修改。</p>
   {failure==='asset'?this.props.canReload?<button type="button" onClick={()=>window.location.reload()}>重新整理網頁並載入木樁</button>:<p>請先匯出配裝存檔碼，再重新整理網頁。</p>:<button type="button" onClick={()=>this.setState(s=>({failed:null,attempt:s.attempt+1}))}>重新試算木樁</button>}
   </section>;
  return <div key={this.state.attempt}>{this.props.children}</div>;
 }
}
