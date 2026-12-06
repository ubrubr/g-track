import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import * as A from '../js/automatic.js';
import * as M from '../js/model.js';
import {openDatabase,transaction} from '../js/db.js';
import {RoutineRepository} from '../js/routine-db.js';
import {Synchronizer} from '../js/sync.js';

async function setup(){const db=await openDatabase('gtrack-test-dependencies-'+M.newId());return {db,repo:new RoutineRepository(db,'test-owner')};}
function routine(){const r=A.blankRoutine('Leg day');r.exercises=[A.plannedExercise({id:'squats',name:'Squats'},{sets:1,weight:80})];return r;}

test('a finished-workout edit uploads before its older pending closure, then a second cache receives one record',async()=>{
 const {db,repo}=await setup();let secondDB;
 try {
  let s=await repo.saveActive(A.startWorkout(routine(),'2026-12-06'));A.completeSet(s,s.exercises[0].id,s.exercises[0].sets[0].id,{rpeEnabled:false});s=await repo.saveActive(s);let w=await repo.finish(s);w.exercises[0].sets[0].weight=82.5;await repo.saveFinal(w,{editing:true,baseRevision:w.revision,baseLocalVersion:w.localVersion});
  await transaction(db,['ops'],'readwrite',stores=>new Promise((resolve,reject)=>{const req=stores.ops.index('owner').getAll(repo.owner);req.onsuccess=()=>{for(const op of req.result){op.createdAt=op.entity?'2026-12-06T10:00:00Z':'2026-12-06T10:01:00Z';stores.ops.put(op);}resolve();};req.onerror=()=>reject(req.error);}));
  const server=new Map(),receipts=new Map(),attempts=[];let state;
  const cloud={push:async op=>{attempts.push(op.entity||'workout');if(receipts.has(op.id))return receipts.get(op.id);if(op.record.finishedWorkoutId&&!server.has(`workout:${op.record.finishedWorkoutId}`)){const err=new Error('Finished workout ownership mismatch');err.status=403;err.code='42501';throw err;}const record={...M.copy(op.record),revision:1,lastOperationId:op.id},result={status:'ok',record};server.set(`${op.entity||'workout'}:${op.workoutId}`,record);receipts.set(op.id,result);return result;},pull:async()=>[...server.values()]};
  const sync=new Synchronizer(repo,cloud,{online:()=>true,lock:fn=>fn(),onState:s=>state=s});await sync.run();await sync.run();assert.equal(state.state,'synced');assert.equal(attempts[0],'workout');assert.equal((await repo.operations()).length,0);assert.equal((await repo.sessions()).length,0);
  secondDB=await openDatabase('gtrack-test-second-device-'+M.newId());const other=new RoutineRepository(secondDB,repo.owner);await new Synchronizer(other,cloud,{online:()=>true,lock:fn=>fn()}).run();assert.equal((await other.all()).length,1);assert.equal((await other.all())[0].exercises[0].sets[0].weight,82.5);assert.equal((await other.sessions()).length,0);
 } finally {db.close();secondDB?.close();}
});

test('a rejected document stays pending while independent writes and tombstone downloads continue',async()=>{
 const {db,repo}=await setup();try{const bad=await repo.saveTemplate(routine()),good=await repo.saveTemplate({...routine(),name:'Other'}),deleted={...A.finishWorkout(A.startWorkout(routine(),'2026-12-06')),deleted:true,revision:2};let state,pulled=false;
 const cloud={push:async op=>{if(op.workoutId===bad.id){const e=new Error('Record unavailable');e.status=403;e.code='42501';throw e;}return {status:'ok',record:{...op.record,revision:1,lastOperationId:op.id}};},pull:async()=>{pulled=true;return [deleted];}};
 await new Synchronizer(repo,cloud,{online:()=>true,lock:fn=>fn(),onState:s=>state=s}).run();assert.ok(pulled);assert.equal(state.state,'failed');const ops=await repo.operations();assert.equal(ops.length,1);assert.equal(ops[0].workoutId,bad.id);assert.equal(ops[0].failure.code,'42501');assert.equal((await repo.templates()).find(r=>r.id===good.id).sync,'synced');assert.equal((await repo.all())[0].deleted,true);
 }finally{db.close();}
});
