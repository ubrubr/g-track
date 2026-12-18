import {idValid} from './schema3.js';
import {validateRoutine4,validateSession4} from './schema4.js';
import * as A from './workout.js';
const id=()=>crypto.randomUUID(),copy=v=>structuredClone(v),stamp=now=>new Date(now).toISOString();
const meta=v=>({revision:Number.isSafeInteger(v.revision)&&v.revision>=0?v.revision:0,updatedAt:v.updatedAt||stamp(Date.now()),lastOperationId:v.lastOperationId||null});
function common(v,entity){if(!v||v.version!==1||v.entity!==entity||!idValid(v.id)||typeof v.name!=='string'||!v.name.trim()||v.name.length>80||typeof v.deleted!=='boolean'||!Array.isArray(v.steps)||v.steps.length<1||v.steps.length>50||new Set(v.steps.map(s=>s.id)).size!==v.steps.length)throw new Error('Use a program name and 1–50 ordered workouts.');}
export const blankProgram=(name='New program')=>({version:1,entity:'program',id:id(),name,steps:[],deleted:false,revision:0,updatedAt:stamp(Date.now())});
export function validateProgram(v){common(v,'program');return {version:1,entity:'program',id:v.id,name:v.name.trim(),steps:v.steps.map(s=>{if(!idValid(s.id)||!idValid(s.routineId))throw new Error('Choose a saved routine for every workout.');return {id:s.id,routineId:s.routineId};}),deleted:v.deleted,...meta(v)};}
export function validateProgramRun(v){common(v,'program-run');if(!idValid(v.programId)||typeof v.startedAt!=='string'||v.startedAt.length>40||!/^\d{4}-\d\d-\d\dT/.test(v.startedAt)||!Number.isFinite(Date.parse(v.startedAt))||new Set(v.steps.map(s=>s.workoutId)).size!==v.steps.length)throw new Error('Invalid saved program execution.');return {version:1,entity:'program-run',id:v.id,programId:v.programId,name:v.name.trim(),startedAt:v.startedAt,steps:v.steps.map(s=>{if(!idValid(s.id)||!idValid(s.workoutId))throw new Error('Invalid program workout identity.');return {id:s.id,workoutId:s.workoutId,routine:validateRoutine4(s.routine)};}),deleted:v.deleted,...meta(v)};}
export const validateProgramDocument=v=>v?.entity==='program'?validateProgram(v):validateProgramRun(v);
export function startProgram(program,routines,now=Date.now()){
 const p=validateProgram(program);if(p.deleted)throw new Error('Program unavailable.');
 return validateProgramRun({version:1,entity:'program-run',id:id(),programId:p.id,name:p.name,startedAt:stamp(now),steps:p.steps.map(step=>{const r=routines.find(r=>r.id===step.routineId&&!r.deleted);if(!r)throw new Error('A routine is unavailable. Edit the program before starting.');return {id:step.id,workoutId:id(),routine:validateRoutine4(A.upgradeRoutine(r))};}),deleted:false,revision:0});
}
export function workoutForStep(run,index,date,now=Date.now()){
 const r=validateProgramRun(run),step=r.steps[index];if(r.deleted||!step)throw new Error('Program workout unavailable.');
 const s=A.startWorkout(step.routine,date,now);s.id=step.workoutId;s.programContext={programId:r.programId,runId:r.id,stepId:step.id,programName:r.name,position:index+1,total:r.steps.length};return validateSession4(s);
}
export function programProgress(run,history,drafts=[]){
 const steps=run.steps.map((step,index)=>{const completed=history.some(w=>w.id===step.workoutId&&w.programContext?.runId===run.id&&w.programContext.stepId===step.id),draft=drafts.find(s=>!s.deleted&&s.id===step.workoutId&&s.programContext?.runId===run.id);return {index,step,completed,draft:completed?null:draft};});
 return {steps,next:steps.find(s=>!s.completed)||null,completed:steps.filter(s=>s.completed).length,total:steps.length};
}
export function reorderProgram(program,from,to){if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=program.steps.length||to>=program.steps.length)return false;const [step]=program.steps.splice(from,1);program.steps.splice(to,0,step);return true;}

export function programRunContent(value){const run=validateProgramRun(value);for(const key of ['revision','updatedAt','lastOperationId','deleted'])delete run[key];return JSON.stringify(run);}
