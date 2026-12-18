import { AuthError } from './cloud.js';

// A closure references its finished workout. Editing history replaces that workout's
// queued operation/timestamp, so FIFO order alone cannot satisfy this dependency.
export function orderOperations(operations) {
  const workouts = new Map(operations.filter(op => !op.entity).map(op => [op.workoutId, op]));
  const documents=new Map(operations.filter(op=>op.entity).map(op=>[`${op.entity}:${op.workoutId}`,op]));
  const seen = new Set(), ordered = [];
  function visit(op) {
    if (seen.has(op.key)) return;
    seen.add(op.key);
    const dependency = op.record?.finishedWorkoutId && workouts.get(op.record.finishedWorkoutId);
    if (dependency) visit(dependency);
    const record=op.record,required=record?.entity==='program-run'?[documents.get(`program:${record.programId}`)]:record?.entity==='program'?record.steps.map(step=>documents.get(`template:${step.routineId}`)):record?.programContext?[documents.get(`program-run:${record.programContext.runId}`)]:[];for(const prerequisite of required)if(prerequisite)visit(prerequisite);
    ordered.push(op);
  }
  operations.forEach(visit);
  return ordered;
}

// Only server-confirmed acknowledgements clear a pending operation. Retrying the
// same UUID recovers a lost response through the server's receipt table.
export class Synchronizer {
  constructor(repository, cloud, {online=()=>navigator.onLine, onState=()=>{}, lock=callback=>navigator.locks?navigator.locks.request(`form-sync:${repository.owner}`,callback):callback()}={}) {
    this.repository=repository; this.cloud=cloud; this.online=online;
    this.onState=onState; this.lock=lock; this.running=null; this.again=false;
  }
  run() {
    if (this.running) { this.again=true; return this.running; }
    this.running=this.lock(async()=>{
      do { this.again=false; await this.pass(); } while(this.again&&this.online());
    }).finally(()=>{this.running=null;});
    return this.running;
  }
  async pass() {
    const operations=orderOperations(await this.repository.operations());
    if(!this.cloud){this.onState({state:'signin',pending:operations.length});return;}
    if(!this.online()){this.onState({state:operations.length?'pending':'device',pending:operations.length});return;}
    this.onState({state:'syncing',pending:operations.length});
    const failures=[], blocked=new Set();
    try {
      for(const op of operations) {
        if(op.conflict){blocked.add(op.workoutId);continue;}
        if(op.record?.finishedWorkoutId&&blocked.has(op.record.finishedWorkoutId)||op.record?.programContext&&blocked.has(op.record.programContext.runId)||op.entity==='program-run'&&blocked.has(op.record.programId)||op.entity==='program'&&op.record.steps.some(step=>blocked.has(step.routineId))){blocked.add(op.workoutId);continue;}
        try {
          const result=await this.cloud.push(op);
          if(result.status==='conflict'){await this.repository.markConflict(op,result.record);blocked.add(op.workoutId);}
          else {
            if(!result.record)throw new Error('Cloud did not confirm the saved record.');
            await this.repository.acknowledge(op,result.record);
          }
        } catch(error) {
          // Authentication, network, rate-limit and backend availability failures
          // affect the whole pass. A rejected record must not starve other records
          // or prevent downloading already-confirmed history.
          if(error instanceof AuthError||error.name==='SchemaUpgradeRequired'||!error.status||error.status===429||error.status>=500)throw error;
          failures.push({key:op.key,message:error.message});blocked.add(op.workoutId);
          await this.repository.markFailure?.(op,error);
        }
      }
      await this.repository.mergeRemote(await this.cloud.pull());
      const remaining=await this.repository.operations(),conflicts=remaining.filter(op=>op.conflict).length;
      this.onState({state:this.cloud.upgradeNeeded?'upgrade':conflicts?'conflict':failures.length?'failed':remaining.length?'pending':'synced',pending:remaining.length,conflicts,failed:failures.length,message:failures[0]?.message});
    } catch(error) {
      const remaining=await this.repository.operations();
      if(error.name==='SchemaUpgradeRequired')try{await this.repository.mergeRemote(await this.cloud.pull());}catch(readError){this.onState({state:readError instanceof AuthError?'signin':'failed',pending:remaining.length,message:readError.message});return;}
      this.onState({state:error.name==='SchemaUpgradeRequired'?'upgrade':error instanceof AuthError?'signin':'failed',pending:remaining.length,message:error.message});
    }
  }
}
