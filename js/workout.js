// Current training engine: automatic rest and Borg, without exercise-duration tracking.
import * as M from './model.js';
import * as Legacy from './automatic.js';
import {validateRoutine4,validateSession4,validateWorkout4} from './schema4.js';
const iso=now=>new Date(now).toISOString();
const bodyweightIds=new Set(['abs','custom:pull-up','custom:chin-up','custom:hanging-leg-raise']);
const copy=M.copy,id=M.newId;
export const toDisplayWeight=(kg,units='kg')=>kg===null?null:units==='lb'?kg*2.20462262185:kg;
export const toKilograms=(value,units='kg')=>value===null?null:Math.round((units==='lb'?value/2.20462262185:value)*1e6)/1e6;
export const blankRoutine=name=>({version:4,entity:'template',id:id(),name:name||'New routine',exercises:[],deleted:false,revision:0,updatedAt:iso(Date.now())});
export function plannedExercise(def,{sets=4,reps=10,weight=bodyweightIds.has(def.id)?0:null,rest=180,repMode='total'}={}){return {version:4,id:id(),position:1,exerciseId:def.id,name:def.name,variation:def.variation||'',notes:'',repMode:def.repMode||repMode,restSeconds:rest,plan:Array.from({length:sets},()=>({id:id(),targetReps:reps,targetWeight:weight}))};}
export function upgradeRoutine(value){const next=copy(value);next.version=4;next.entity='template';next.exercises.forEach(e=>{e.version=4;delete e.acceptedProgression;});return {...validateRoutine4(next),localVersion:value.localVersion,sync:value.sync};}
function actualExercise(e,slotId=e.id){return {version:4,id:e.id,slotId,archived:false,position:e.position,exerciseId:e.exerciseId,name:e.name,variation:e.variation,notes:e.notes,repMode:e.repMode,restSeconds:e.restSeconds,skipped:false,timing:M.newTimer(),durationSeconds:null,timingSource:'disabled',selectedSetId:e.plan[0].id,sets:e.plan.map((p,i)=>({id:p.id,comparisonIndex:i,plannedWeight:p.targetWeight,plannedReps:p.targetReps,weight:p.targetWeight,reps:p.targetReps,completed:false,skipped:false,borgRpe:null,durationSeconds:null,startedAt:null,endedAt:null,completedAt:null}))};}
export function startWorkout(value,date,now=Date.now()){const r=upgradeRoutine(value);return validateSession4({version:4,entity:'session',id:id(),templateId:r.id,name:r.name,date,startedAt:iso(now),endedAt:null,editing:false,paused:false,deleted:false,current:0,trackingMode:'rest-only',timingSource:'disabled',workoutTimer:M.newTimer(),routineSnapshot:validateRoutine4(r),prompt:null,rest:null,exercises:r.exercises.map(e=>actualExercise(e)),revision:0,updatedAt:iso(now)});}
export function upgradeSession(value,now=Date.now()){
 if(value.version===4)return copy(value);const old=value.version===2?Legacy.upgradeSession(value,now):copy(value),s={...old,version:4,trackingMode:'rest-only',routineSnapshot:null,workoutTimer:{...old.workoutTimer,runningSince:null},exercises:old.exercises.map(e=>({...e,version:4,slotId:e.id,archived:false,timing:{...e.timing,runningSince:null},sets:e.sets.map((set,i)=>({...set,comparisonIndex:i}))}))};
 if(s.rest)s.rest.durationSeconds=s.exercises.find(e=>e.id===s.rest.afterExerciseId)?.restSeconds??180;
 return {...validateSession4(s),localVersion:value.localVersion,sync:value.sync};
}
export const activeSet=e=>e.sets.find(s=>s.id===e.selectedSetId)||e.sets.find(s=>!s.completed&&!s.skipped)||e.sets.at(-1);
export const activeIndices=s=>s.exercises.map((e,i)=>e.archived?null:i).filter(i=>i!==null);
export function adjacentIndex(s,direction){const indices=activeIndices(s),position=indices.indexOf(s.current);return indices[position+direction]??null;}
export function enterExercise(s,index){if(!Number.isInteger(index)||index<0||index>=s.exercises.length||s.exercises[index].archived)return false;s.current=index;return s.exercises[index];}
export function navigateExercise(s,direction){const next=adjacentIndex(s,direction);return next===null?false:enterExercise(s,next);}
export function pauseWorkout(s,now=Date.now()){if(s.paused)return s;if(s.rest?.status==='running'){M.pauseRest(s.rest,now);s.rest.resumeOnWorkout=true;}s.paused=true;return s;}
export function resumeWorkout(s,now=Date.now()){s.paused=false;if(s.rest?.resumeOnWorkout){M.resumeRest(s.rest,now);s.rest.resumeOnWorkout=false;}return s;}
function startRest(s,e,set,token,now){s.rest={id:token,status:e.restSeconds?'running':'finished',durationSeconds:e.restSeconds,remainingMs:e.restSeconds*1000,deadline:e.restSeconds?now+e.restSeconds*1000:null,afterExerciseId:e.id,afterSetId:set.id,resumeOnWorkout:false};}
export function completeSet(s,exerciseId,setId,{checked=true,rpeEnabled=true,now=Date.now()}={}){
 const {exercise:e,set}=M.getSet(s,exerciseId,setId);if(set.completed===checked)return false;if(s.editing||e.archived)throw new Error('Edit recorded results in History.');if(checked&&s.prompt&&s.prompt.setId!==setId)return false;
 if(!checked){set.completed=false;set.completedAt=null;set.skipped=false;e.selectedSetId=set.id;if(s.prompt?.setId===set.id)s.prompt=null;if(s.rest?.afterSetId===set.id)M.skipRest(s.rest);return true;}
 if(set.weight===null)throw new Error('Enter a weight before completing this set.');set.completed=true;set.skipped=false;set.completedAt=iso(now);e.selectedSetId=e.sets.find(x=>!x.completed&&!x.skipped)?.id||set.id;
 const token=id();if(rpeEnabled)s.prompt={exerciseId:e.id,setId:set.id,token,mode:'completion',selection:null};else{set.borgRpe=null;startRest(s,e,set,token,now);}return true;
}
export function rateSet(s,rating,token=s.prompt?.token,now=Date.now()){if(!M.validBorg(rating))throw new Error('Choose Borg 6–20 or skip.');const p=s.prompt;if(!p||p.token!==token)return false;const {exercise:e,set}=M.getSet(s,p.exerciseId,p.setId);set.borgRpe=rating;s.prompt=null;if(p.mode==='completion'&&set.completed)startRest(s,e,set,p.token,now);return true;}
export function editRating(s,exerciseId,setId){const {set}=M.getSet(s,exerciseId,setId);if(!set.completed)throw new Error('Complete this set first.');s.prompt={token:id(),exerciseId,setId,mode:'edit',selection:set.borgRpe};}
export function resetRest(s,now=Date.now()){const origin=s.rest&&s.exercises.find(e=>e.id===s.rest.afterExerciseId),e=origin||s.exercises[s.current],set=origin?.sets.find(set=>set.id===s.rest.afterSetId)||activeSet(e);startRest(s,e,set,id(),now);if(s.paused){M.pauseRest(s.rest,now);s.rest.resumeOnWorkout=true;}return s.rest;}
export function setRestDuration(s,seconds,now=Date.now()){if(!Number.isInteger(seconds)||seconds<0||seconds>3600)throw new Error('Use 0–3600 seconds.');const activeRest=s.rest&&['running','paused'].includes(s.rest.status),e=activeRest?s.exercises.find(e=>e.id===s.rest.afterExerciseId)||s.exercises[s.current]:s.exercises[s.current];e.restSeconds=seconds;if(s.rest&&s.rest.afterExerciseId===e.id&&['running','paused','finished'].includes(s.rest.status))resetRest(s,now);}
export function addSet(s,exerciseId){const e=s.exercises.find(e=>e.id===exerciseId);if(!e||e.archived||e.sets.length>=30)throw new Error('Use at most 30 sets.');const last=e.sets.at(-1),set={...copy(last),id:id(),comparisonIndex:Math.max(...e.sets.map(s=>s.comparisonIndex))+1,weight:last.plannedWeight,reps:last.plannedReps,completed:false,skipped:false,borgRpe:null,durationSeconds:null,startedAt:null,endedAt:null,completedAt:null};e.sets.push(set);e.selectedSetId=set.id;return set;}
export function removeSet(s,exerciseId,setId,{confirmCompleted=false}={}){const e=s.exercises.find(e=>e.id===exerciseId);if(!e||e.archived||e.sets.length<=1)throw new Error('Keep at least one set.');const target=e.sets.find(set=>set.id===setId);if(!target)throw new Error('Set unavailable.');if(target.completed&&!confirmCompleted)throw new Error('Confirm deleting this completed set.');e.sets=e.sets.filter(set=>set.id!==setId);if(s.prompt?.setId===setId)s.prompt=null;if(s.rest?.afterSetId===setId)M.skipRest(s.rest);if(!e.sets.some(set=>set.id===e.selectedSetId))e.selectedSetId=e.sets.find(set=>!set.completed&&!set.skipped)?.id||e.sets.at(-1).id;}
export const exerciseKey=e=>`${e.exerciseId}|${(e.variation||'').trim().toLowerCase()}|${e.repMode}`;
export const completionTime=w=>Date.parse(w.endedAt||`${w.date}T23:59:59Z`)||0;
export const workoutOrder=(a,b)=>completionTime(a)-completionTime(b)||a.id.localeCompare(b.id);
const factor=e=>e.repMode==='per-leg'?2:1;
const doneSets=e=>M.completedSets(e);
export function comparableInWorkout(w,key,slotId=null){
 const groups=new Map();for(const e of w.exercises){if(exerciseKey(e)!==key||!doneSets(e).length)continue;const groupId=e.slotId||e.id||e.exerciseId;const group=groups.get(groupId)||{...copy(e),sets:[]};group.sets.push(...e.sets.map((s,i)=>({...s,comparisonIndex:s.comparisonIndex??i})).filter(s=>!e.skipped&&s.completed!==false&&!s.skipped));groups.set(groupId,group);}
 const all=[...groups.values()];return all.find(e=>(e.slotId||e.id)===slotId)||all.sort((a,b)=>Math.max(0,...a.sets.map(s=>Date.parse(s.completedAt)||0))-Math.max(0,...b.sets.map(s=>Date.parse(s.completedAt)||0))).at(-1)||null;
}
export function previousResult(e,history,{excludeId=null}={}){for(const w of history.filter(w=>!w.deleted&&!w.entity&&w.id!==excludeId).sort(workoutOrder).reverse()){const match=comparableInWorkout(w,exerciseKey(e),e.slotId||e.id);if(match)return {workout:w,exercise:match};}return null;}
export function plannedVolume(e){if(e.planSource==='unknown')return null;const sets=e.plan||e.sets.map(s=>({targetWeight:s.plannedWeight,targetReps:s.plannedReps}));return sets.some(s=>s.targetWeight==null)?null:sets.reduce((n,s)=>n+s.targetWeight*s.targetReps*factor(e),0);}
const repsTotal=(e,sets,planned=false)=>sets.reduce((n,s)=>n+(planned?s.targetReps:s.reps)*factor(e),0);
const setValue=(e,s,metric,planned=false)=>metric==='reps'?(planned?s.targetReps:s.reps)*factor(e):(planned?s.targetWeight*s.targetReps:s.weight*s.reps)*factor(e);
export function progression(e,history,{excludeId=null,final=false}={}){
 const previous=previousResult(e,history,{excludeId}),old=previous?.exercise,done=doneSets(e),targets=e.plan||e.sets.map(s=>({targetWeight:s.plannedWeight,targetReps:s.plannedReps})),knownLoads=[...targets.map(s=>s.targetWeight),...(e.sets||[]).map(s=>s.weight)].filter(v=>v!==null),metric=old&&doneSets(old).every(s=>s.weight===0)&&knownLoads.length&&knownLoads.every(v=>v===0)?'reps':'volume';
 const baseline=old?doneSets(old).reduce((n,s)=>n+setValue(old,s,metric),0):null,planned=metric==='reps'?repsTotal(e,targets,true):plannedVolume(e),actual=done.reduce((n,s)=>n+setValue(e,s,metric),0),baselineVolume=old?M.trainingTotals([old]).volume:null;
 let matchedBaseline=0,unmatched=0;for(const set of done){const index=set.comparisonIndex??e.sets.indexOf(set),prior=old?.sets.find((s,i)=>(s.comparisonIndex??i)===index);if(!prior)unmatched++;else matchedBaseline+=setValue(old,prior,metric);}
 const isFinal=final||Boolean(e.sets?.every(s=>s.completed||s.skipped));
 return {previous,metric,baseline,baselineVolume,planned,actual,matchedBaseline,unmatched,final:isFinal,plannedChange:baseline===null||planned===null?null:planned-baseline,currentChange:baseline===null?null:isFinal?actual-baseline:unmatched?null:actual-matchedBaseline};
}
export function changePlan(e,targets){if(targets.length!==e.sets.length)throw new Error('The set list changed. Reopen the plan.');for(let i=0;i<targets.length;i++){const s=e.sets[i],p=targets[i],untouched=!s.completed&&s.weight===s.plannedWeight&&s.reps===s.plannedReps;s.plannedWeight=p.targetWeight;s.plannedReps=p.targetReps;if(untouched){s.weight=p.targetWeight;s.reps=p.targetReps;}}return e;}
export function suggestExercise(definition,history,routines=[],{rest=180,repMode='total',variation}={}){
 const matches=e=>e.exerciseId===definition.id&&(variation===undefined||e.variation.trim().toLowerCase()===variation.trim().toLowerCase())&&(!definition.repMode||e.repMode===definition.repMode);
 for(const w of history.filter(w=>!w.deleted&&!w.entity).sort(workoutOrder).reverse()){const e=w.exercises.filter(e=>matches(e)&&doneSets(e).length).at(-1);if(e){const actual=doneSets(e),r=plannedExercise({...definition,variation:e.variation,repMode:e.repMode},{sets:actual.length,rest:e.restSeconds??rest,repMode:e.repMode});r.plan=actual.map(s=>({id:id(),targetWeight:s.weight,targetReps:s.reps}));return {exercise:r,source:'history',workoutId:w.id};}}
 for(const r of routines.filter(r=>!r.deleted).sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)))){const e=r.exercises.find(matches);if(e){const target=copy(e);target.version=4;target.id=id();target.plan=target.plan.map(p=>({...p,id:id()}));return {exercise:target,source:'routine',workoutId:null};}}
 return {exercise:plannedExercise(definition,{rest,repMode}),source:'library',workoutId:null};
}
export function addExercise(s,planned){if(s.prompt)throw new Error('Save or skip the rating first.');if(activeIndices(s).length>=50||s.exercises.length>=100)throw new Error('Use at most 50 active exercises.');const next=actualExercise({...copy(planned),id:id(),plan:planned.plan.map(p=>({...p,id:id()}))});s.exercises.push(next);M.normalizeOrder(s);s.current=s.exercises.length-1;return next;}
export function replaceExercise(s,replacement){
 if(s.prompt)throw new Error('Save or skip the rating first.');const old=s.exercises[s.current];if(exerciseKey(old)===exerciseKey(replacement))return false;if(s.exercises.length>=100)throw new Error('This workout has too many exercise portions.');
 const next=actualExercise({...copy(replacement),id:id(),plan:replacement.plan.map(p=>({...p,id:id()}))},old.slotId||old.id);next.replacementOf=old.id;
 if(doneSets(old).length){old.archived=true;old.sets.forEach(set=>{if(!set.completed)set.skipped=true;});s.exercises.splice(s.current+1,0,next);s.current++;}else{s.exercises.splice(s.current,1,next);}
 M.normalizeOrder(s);return next;
}
export const progressionRecord=p=>({baselineWorkoutId:p.previous?.workout.id||null,baselineVolume:p.baselineVolume,metric:p.metric,baselineValue:p.baseline,plannedChange:p.plannedChange,achievedChange:p.currentChange});
export function finishWorkout(value,history=[],now=Date.now()){
 const s=copy(value);if(s.prompt)rateSet(s,null,s.prompt.token,now);pauseWorkout(s,now);for(const e of s.exercises){const p=progression(e,history,{excludeId:s.id,final:true});e.progression=progressionRecord(p);}
 return validateWorkout4({version:4,id:s.id,templateId:s.templateId,name:s.name,date:s.date,startedAt:s.startedAt,endedAt:iso(now),durationSeconds:null,timingSource:'disabled',trackingMode:'rest-only',routineSnapshot:s.routineSnapshot,...(s.programContext?{programContext:s.programContext}:{}),exercises:s.exercises,deleted:false,revision:s.revision,updatedAt:iso(now)});
}
export function historicalCopy(workout){if(workout.version===4)return copy(workout);const old=Legacy.historicalCopy(workout);return {...old,version:4,trackingMode:'rest-only',routineSnapshot:null,exercises:old.exercises.map(e=>({...e,version:4,slotId:e.id,archived:false,timing:{...e.timing,runningSince:null},sets:e.sets.map((s,i)=>({...s,comparisonIndex:i}))}))};}
