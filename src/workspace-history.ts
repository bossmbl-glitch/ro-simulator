export const workspaceViews=['gear','cards','points','stats','talents','dummy'] as const;
export type WorkspaceView=typeof workspaceViews[number];
type SavedHistory=Record<string,unknown>;
const saved=(state:unknown):SavedHistory=>state!==null&&typeof state==='object'&&!Array.isArray(state)?state as SavedHistory:{};
const isStatsHash=(hash:string)=>hash.startsWith('#gear-vit=')||hash.startsWith('#game-panel=');
const isView=(value:unknown):value is WorkspaceView=>typeof value==='string'&&(workspaceViews as readonly string[]).includes(value);
export function readWorkspaceView(url:URL,state:unknown,hasDummy:boolean):WorkspaceView {
 // The legacy shareable dummy URL remains authoritative, as do stat links.
 if(hasDummy&&url.searchParams.get('dummy')==='1')return 'dummy';
 if(isStatsHash(url.hash))return 'stats';
 const view=saved(state).loadoutWorkspaceView;
 return isView(view)&&view!=='dummy'?view:'gear';
}
export function workspaceHistoryTransition(location:URL,state:unknown,from:WorkspaceView,to:WorkspaceView,scroll:number) {
 const previous={...saved(state),loadoutWorkspaceView:from,scroll:Math.max(0,Number.isFinite(scroll)?scroll:0)};
 const nextUrl=new URL(location.href);
 if(to==='dummy')nextUrl.searchParams.set('dummy','1');
 else nextUrl.searchParams.delete('dummy');
 // Keep source link on the original entry so Back can show the original preview.
 if(to!=='stats'&&isStatsHash(nextUrl.hash))nextUrl.hash='';
 return {previous,nextUrl,next:{...previous,loadoutWorkspaceView:to}};
}
