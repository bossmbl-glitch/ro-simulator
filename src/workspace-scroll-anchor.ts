/** Keep the visible tab bar at its previous viewport position when a panel above it is removed. */
export function targetWorkspaceNavTop(navTop:number,viewportHeight:number){
 if(!Number.isFinite(navTop)||!Number.isFinite(viewportHeight)||viewportHeight<=0)return null;
 // Out-of-view links return to the top of the controls rather than to the page footer.
 return Math.min(Math.max(16,navTop),Math.max(16,viewportHeight-100));
}
export function workspaceScrollDestination(scrollY:number,currentNavTop:number,targetNavTop:number){
 if(![scrollY,currentNavTop,targetNavTop].every(Number.isFinite))return null;
 return Math.max(0,scrollY+currentNavTop-targetNavTop);
}
