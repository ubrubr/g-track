// Version 4 keeps unknown loads explicit and records rest/RPE without exercise clocks.
import {validateProgramContext} from './program-context.js';
import {idValid,numeric,clock} from './schema3.js';
const fail=message=>{throw new Error(message);};
const text=(v,max,required=false)=>typeof v==='string'&&v.length<=max&&(!required||v.trim())?v.trim():fail('Check the entered text.');
const stamp=v=>v===null||(typeof v==='string'&&/^\d{4}-\d\d-\d\dT/.test(v)&&Number.isFinite(Date.parse(v)))?v:fail('Invalid saved timestamp.');
const day=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&v>='1900-01-01'&&v<='2200-12-31'&&Number.isFinite(Date.parse(`${v}T12:00:00Z`))&&new Date(`${v}T12:00:00Z`).toISOString().slice(0,10)===v;
const unique=values=>{if(new Set(values).size!==values.length)fail('Duplicate saved identifier.');};
const weight=v=>v===null||numeric(v,0,10000,.000001);
const meta=v=>({revision:Number.isSafeInteger(v.revision)&&v.revision>=0?v.revision:0,updatedAt:v.updatedAt||new Date().toISOString(),lastOperationId:v.lastOperationId||null});
const stopped=v=>{const t=clock(v);if(t.runningSince!==null)fail('Exercise timing is disabled.');return t;};
function savedSet(v,planned,index){
 if(!v||!idValid(v.id))fail('Invalid saved set.');
 if(planned){if(!numeric(v.targetReps,1,100)||!weight(v.targetWeight))fail('Use 1–100 reps and a valid weight, or leave unknown weight blank.');return {id:v.id,targetReps:v.targetReps,targetWeight:v.targetWeight};}
 if(!numeric(v.plannedReps,1,100)||!weight(v.plannedWeight)||!numeric(v.reps,1,100)||!weight(v.weight)||typeof v.completed!=='boolean'||typeof v.skipped!=='boolean'||v.completed&&(v.skipped||v.weight===null)||(v.borgRpe!==null&&!numeric(v.borgRpe,6,20))||(v.durationSeconds!==null&&!numeric(v.durationSeconds,0,315360000)))fail('Check the set weight, repetitions and Borg rating.');
 const comparisonIndex=v.comparisonIndex??index;if(!numeric(comparisonIndex,0,999))fail('Invalid set comparison position.');
 return {id:v.id,plannedReps:v.plannedReps,plannedWeight:v.plannedWeight,reps:v.reps,weight:v.weight,completed:v.completed,skipped:v.skipped,borgRpe:v.borgRpe,durationSeconds:v.durationSeconds,startedAt:stamp(v.startedAt??null),endedAt:stamp(v.endedAt??null),completedAt:stamp(v.completedAt??null),comparisonIndex};
}
export function validateExercise4(v,{planned=false}={}){
 if(!v||v.version!==4||!idValid(v.id)||!numeric(v.position,1,planned?50:100)||typeof v.exerciseId!=='string'||!/^[a-z0-9][a-z0-9:.-]{0,95}$/.test(v.exerciseId)||!['total','per-leg'].includes(v.repMode)||!numeric(v.restSeconds,0,3600))fail('Check this exercise.');
 const e={version:4,id:v.id,position:v.position,exerciseId:v.exerciseId,name:text(v.name,80,true),variation:text(v.variation??'',120),notes:text(v.notes??'',2000),repMode:v.repMode,restSeconds:v.restSeconds};
 if(v.planSource!==undefined){if(!['recorded','unknown'].includes(v.planSource))fail('Invalid historical plan source.');e.planSource=v.planSource;}
 const values=planned?v.plan:v.sets;if(!Array.isArray(values)||values.length<1||values.length>30)fail('Use 1–30 sets per exercise.');unique(values.map(s=>s.id));
 if(planned)e.plan=values.map((s,i)=>savedSet(s,true,i));
 else{
  if(typeof v.skipped!=='boolean'||v.archived!==undefined&&typeof v.archived!=='boolean')fail('Invalid exercise state.');e.skipped=v.skipped;e.archived=v.archived??false;e.slotId=v.slotId||v.id;if(!idValid(e.slotId))fail('Invalid workout slot.');
  if(v.replacementOf!==undefined){if(!idValid(v.replacementOf))fail('Invalid replacement reference.');e.replacementOf=v.replacementOf;}
  e.sets=values.map((s,i)=>savedSet(s,false,i));unique(e.sets.map(s=>s.comparisonIndex));if(e.archived&&e.sets.some(s=>!s.completed&&!s.skipped))fail('An archived portion must retain only completed or skipped work.');
  e.timing=stopped(v.timing);e.durationSeconds=v.durationSeconds??null;e.timingSource=v.timingSource||'disabled';if(e.durationSeconds!==null&&!numeric(e.durationSeconds,0,315360000)||!['disabled','recorded','resumed','unknown'].includes(e.timingSource))fail('Invalid retained timing.');
  e.selectedSetId=v.selectedSetId??e.sets.find(s=>!s.completed&&!s.skipped)?.id??e.sets.at(-1).id;if(!e.sets.some(s=>s.id===e.selectedSetId))fail('Invalid selected set.');
  if(v.progression){const p=v.progression;if(p.baselineWorkoutId!==null&&!idValid(p.baselineWorkoutId)||p.baselineVolume!==null&&(!Number.isFinite(p.baselineVolume)||p.baselineVolume<0||p.baselineVolume>1e12))fail('Invalid progression baseline.');e.progression={baselineWorkoutId:p.baselineWorkoutId,baselineVolume:p.baselineVolume};if(p.metric!==undefined){if(!['volume','reps'].includes(p.metric)||!['baselineValue','plannedChange','achievedChange'].every(key=>p[key]===null||Number.isFinite(p[key])&&Math.abs(p[key])<=1e12))fail('Invalid progression result.');Object.assign(e.progression,{metric:p.metric,baselineValue:p.baselineValue,plannedChange:p.plannedChange,achievedChange:p.achievedChange});}}
 }
 return e;
}
function exercises(values,planned=false){if(!Array.isArray(values)||values.length<1||values.length>(planned?50:100))fail('The workout contains too many exercise portions.');unique(values.map(e=>e.id));const result=values.map((v,i)=>{const e=validateExercise4(v,{planned});if(e.position!==i+1)fail('Invalid exercise order.');return e;});unique(result.flatMap(e=>(planned?e.plan:e.sets).map(s=>s.id)));if(!planned&&result.filter(e=>!e.archived).length>50)fail('Use at most 50 active exercises.');return result;}
export function validateRoutine4(v){if(!v||v.version!==4||v.entity!=='template'||!idValid(v.id)||typeof v.deleted!=='boolean')fail('Invalid routine.');return {version:4,entity:'template',id:v.id,name:text(v.name,80,true),exercises:exercises(v.exercises,true),deleted:v.deleted,...meta(v)};}
function snapshot(v,templateId){if(v===null||v===undefined)return null;const r=validateRoutine4(v);if(r.id!==templateId)fail('The start plan must match its routine identity.');return r;}
export function validateSession4(v){
 if(!v||v.version!==4||v.entity!=='session'||!idValid(v.id)||(v.templateId!==null&&!idValid(v.templateId))||!day(v.date)||typeof v.deleted!=='boolean'||typeof v.paused!=='boolean'||typeof v.editing!=='boolean'||v.trackingMode!=='rest-only')fail('Invalid saved workout.');
 const result={version:4,entity:'session',id:v.id,templateId:v.templateId,name:text(v.name,80,true),date:v.date,startedAt:stamp(v.startedAt),endedAt:stamp(v.endedAt),deleted:v.deleted,paused:v.paused,editing:v.editing,trackingMode:'rest-only',timingSource:v.timingSource||'disabled',workoutTimer:stopped(v.workoutTimer),exercises:exercises(v.exercises),current:v.current,routineSnapshot:snapshot(v.routineSnapshot,v.templateId),...meta(v)};
 if(!numeric(v.current,0,result.exercises.length-1)||result.exercises[v.current].archived||!['disabled','recorded','resumed','unknown'].includes(result.timingSource))fail('Invalid workout position.');
 if(v.prompt){const p=v.prompt,e=result.exercises.find(e=>e.id===p.exerciseId);if(!idValid(p.token)||!['completion','edit'].includes(p.mode)||!e?.sets.some(s=>s.id===p.setId&&s.completed)||(p.selection!==null&&p.selection!==undefined&&!numeric(p.selection,6,20)))fail('Invalid pending Borg input.');result.prompt={token:p.token,exerciseId:p.exerciseId,setId:p.setId,mode:p.mode,selection:p.selection??null};}else result.prompt=null;
 if(v.rest){const r=v.rest;if(!idValid(r.id)||!['running','paused','finished','skipped'].includes(r.status)||!numeric(r.remainingMs,0,3600000)||(r.deadline!==null&&!numeric(r.deadline,0,10000000000000))||(r.status==='running'&&r.deadline===null)||(r.status!=='running'&&r.deadline!==null)||!idValid(r.afterExerciseId)||!idValid(r.afterSetId))fail('Invalid saved rest.');result.rest={...r};if(r.durationSeconds!==undefined&&!numeric(r.durationSeconds,0,3600))fail('Invalid rest duration.');}else result.rest=null;
 if(v.programContext!==undefined)result.programContext=validateProgramContext(v.programContext);
 if(v.finishedWorkoutId!=null){if(!idValid(v.finishedWorkoutId))fail('Invalid finished workout reference.');result.finishedWorkoutId=v.finishedWorkoutId;}
 if(v.baseRevision!==undefined){if(!Number.isSafeInteger(v.baseRevision)||v.baseRevision<0)fail('Invalid edit revision.');result.baseRevision=v.baseRevision;result.baseLocalVersion=v.baseLocalVersion||null;}
 return result;
}
export function validateWorkout4(v){if(!v||v.version!==4||!idValid(v.id)||(v.templateId!==null&&!idValid(v.templateId))||!day(v.date)||typeof v.deleted!=='boolean'||v.trackingMode!=='rest-only'||v.durationSeconds!==null&&!numeric(v.durationSeconds,0,315360000))fail('Invalid workout record.');const result={version:4,id:v.id,templateId:v.templateId,name:text(v.name,80,true),date:v.date,startedAt:stamp(v.startedAt),endedAt:stamp(v.endedAt),durationSeconds:v.durationSeconds,timingSource:v.timingSource||'disabled',trackingMode:'rest-only',routineSnapshot:snapshot(v.routineSnapshot,v.templateId),exercises:exercises(v.exercises),deleted:v.deleted,...meta(v)};if(v.programContext!==undefined)result.programContext=validateProgramContext(v.programContext);if(!['disabled','recorded','resumed','unknown'].includes(result.timingSource)||result.startedAt&&result.endedAt&&Date.parse(result.endedAt)<Date.parse(result.startedAt))fail('Invalid workout time.');return result;}
