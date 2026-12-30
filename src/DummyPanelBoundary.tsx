import {Component,type ReactNode} from 'react';
/** A failed skill report or stale chunk must not unmount the role editor or navigate away. */
export class DummyPanelBoundary extends Component<{children:ReactNode},{failed:boolean;attempt:number}>{
 state={failed:false,attempt:0};
 static getDerivedStateFromError(){return {failed:true};}
 render(){
  if(this.state.failed)return <section className="dummy-box" aria-label="傷害木樁"><h2>傷害木樁</h2><p role="alert">木樁暫時無法載入這份設定。角色與目前配裝保留不變。</p><button type="button" onClick={()=>this.setState(s=>({failed:false,attempt:s.attempt+1}))}>重新載入木樁</button></section>;
  return <div key={this.state.attempt}>{this.props.children}</div>;
 }
}
