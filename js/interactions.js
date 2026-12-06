const editableSelector='input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]),textarea,select,[contenteditable=true]';
export const isEditing=element=>Boolean(element?.matches?.(editableSelector));
export function viewportState({height,offsetTop=0,innerHeight,baselineHeight,focused=false,scale=1}){return {height,top:offsetTop,keyboard:focused&&scale<1.2&&Math.max(innerHeight-height-offsetTop,baselineHeight-height)>120};}
export function installEditingViewport({win=window,doc=document}={}){
 let baselineHeight=win.innerHeight,baselineWidth=win.innerWidth,frame=0,lastFocused=null;
 const update=()=>{
  frame=0;const focused=isEditing(doc.activeElement),vv=win.visualViewport;
  if(!focused||Math.abs(win.innerWidth-baselineWidth)>80){baselineHeight=Math.max(win.innerHeight,vv?.height||0);baselineWidth=win.innerWidth;}
  const state=viewportState({height:vv?.height||win.innerHeight,offsetTop:vv?.offsetTop||0,innerHeight:win.innerHeight,baselineHeight,focused,scale:vv?.scale||1});
  doc.documentElement.style.setProperty('--visible-height',state.height+'px');doc.documentElement.style.setProperty('--visible-top',state.top+'px');doc.body.classList.toggle('keyboard-open',state.keyboard);
  if(!focused)return;const field=doc.activeElement,rect=field.getBoundingClientRect(),top=state.top+Math.min(64,state.height*.15),bottom=state.top+state.height-80;
  if(rect.top>=top&&rect.bottom<=bottom){lastFocused=field;return;}
  const targetTop=state.top+Math.min(96,state.height*.22),delta=rect.top-targetTop,dialog=field.closest('dialog');
  if(dialog)dialog.scrollBy({top:delta,behavior:'instant'});else win.scrollBy({top:delta,behavior:'instant'});lastFocused=field;
 };
 const schedule=()=>{if(!frame)frame=win.requestAnimationFrame(update);};
 const focus=()=>{if(!isEditing(lastFocused)){baselineHeight=Math.max(baselineHeight,win.innerHeight);baselineWidth=win.innerWidth;}schedule();};
 win.visualViewport?.addEventListener('resize',schedule);win.visualViewport?.addEventListener('scroll',schedule);win.addEventListener('resize',schedule);win.addEventListener('orientationchange',schedule);doc.addEventListener('focusin',focus);doc.addEventListener('focusout',schedule);schedule();
 return ()=>{if(frame)win.cancelAnimationFrame(frame);win.visualViewport?.removeEventListener('resize',schedule);win.visualViewport?.removeEventListener('scroll',schedule);win.removeEventListener('resize',schedule);win.removeEventListener('orientationchange',schedule);doc.removeEventListener('focusin',focus);doc.removeEventListener('focusout',schedule);};
}

export function swipeDirection(start,end){const dx=end.x-start.x,dy=end.y-start.y,elapsed=end.time-start.time;if(elapsed<0||elapsed>800||Math.abs(dx)<56||Math.abs(dx)<Math.abs(dy)*1.6)return 0;return dx<0?1:-1;}
export function installExerciseSwipes(root,{context,onNavigate,doc=document}={}){
 let start=null;const ignore='button,input,textarea,select,a,[contenteditable=true],[role=checkbox],[role=radio],[role=slider],[data-swipe-ignore]';
 const down=e=>{const state=context();if(!state||e.isPrimary===false||e.button&&e.button!==0||isEditing(doc.activeElement)||e.target.closest(ignore)||!e.target.closest('.exercise-card')){start=null;return;}start={x:e.clientX,y:e.clientY,time:e.timeStamp,pointer:e.pointerId,state};};
 const move=e=>{if(!start||e.pointerId!==start.pointer)return;const dx=Math.abs(e.clientX-start.x),dy=Math.abs(e.clientY-start.y);if(dy>12&&dy>dx*.8)start=null;};
 const up=e=>{const old=start;start=null;if(!old||e.pointerId!==old.pointer||!context()||isEditing(doc.activeElement)||doc.getSelection?.()?.isCollapsed===false)return;const direction=swipeDirection(old,{x:e.clientX,y:e.clientY,time:e.timeStamp});if(direction){e.preventDefault();onNavigate(direction,old.state);}};
 const cancel=()=>{start=null;};root.addEventListener('pointerdown',down);root.addEventListener('pointermove',move,{passive:true});root.addEventListener('pointerup',up);root.addEventListener('pointercancel',cancel);return ()=>{root.removeEventListener('pointerdown',down);root.removeEventListener('pointermove',move);root.removeEventListener('pointerup',up);root.removeEventListener('pointercancel',cancel);};
}
