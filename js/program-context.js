import {idValid,numeric} from './schema3.js';
export function validateProgramContext(value){
 if(!value||!idValid(value.programId)||!idValid(value.runId)||!idValid(value.stepId)||typeof value.programName!=='string'||!value.programName.trim()||value.programName.length>80||!numeric(value.total,1,50)||!numeric(value.position,1,value.total))throw new Error('Invalid workout program position.');
 return {programId:value.programId,runId:value.runId,stepId:value.stepId,programName:value.programName.trim(),position:value.position,total:value.total};
}
export const programCounter=value=>value?.programContext?`${value.programContext.position} of ${value.programContext.total}`:'';

export function assertProgramContextPreserved(value,existing){if(existing?.programContext&&JSON.stringify(validateProgramContext(existing.programContext))!==JSON.stringify(value.programContext?validateProgramContext(value.programContext):null))throw new Error('A saved workout program position cannot change.');}
