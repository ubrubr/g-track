import {validateProgram,validateProgramRun} from './programs.js';
import { SCHEMA_VERSION, validateWorkout, validateDraft, validateSettings, contentKey } from './domain.js';
import { validateTemplate, validateSession, completedSets } from './model.js';
import { validateProfile } from './schema3.js';

export function createBackup(workouts, settings, draft = null, {templates=[],activeSession=null,activeSessions=[],profile=null,programs=[],programRuns=[]}={}) {
  const active=activeSession?validateSession(activeSession):null;
  if(active)for(const key of ['key','owner','sync','localVersion'])delete active[key];
  const sessions=activeSessions.map(validateSession).map(value=>{for(const key of ['key','owner','sync','localVersion'])delete value[key];return value;});
  return { app: 'G-Track', schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), settings: validateSettings(settings), workouts: workouts.map(validateWorkout), draft: draft ? validateDraft(draft) : null, templates:templates.map(validateTemplate),activeSession:active,activeSessions:sessions,profile:profile?validateProfile(profile):null,programs:programs.map(validateProgram),programRuns:programRuns.map(validateProgramRun) };
}
export function parseBackup(text) {
  if (typeof text !== 'string' || text.length > 25 * 1024 * 1024) throw new Error('Choose a JSON backup smaller than 25 MB.');
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('This file is not valid JSON.'); }
  if (!((data?.app==='FORM'&&data.schemaVersion===1)||(['FORM','G-Track'].includes(data?.app)&&[2,3,4,5].includes(data.schemaVersion))) || !Array.isArray(data.workouts) || data.workouts.length > 20000) throw new Error('This is not a supported G-Track backup (versions 1–5).');
  const ids = new Set(), dates = new Set();
  const workouts = data.workouts.map(value => {
    const workout = validateWorkout(value);
    if (ids.has(workout.id) || (data.schemaVersion<3&&dates.has(workout.date))) throw new Error('The backup contains duplicate workout IDs or dates.');
    ids.add(workout.id); dates.add(workout.date);
    return workout;
  });
  const templates=(data.templates||[]).map(validateTemplate);if(new Set(templates.map(t=>t.id)).size!==templates.length)throw new Error('Duplicate template IDs in backup.');
  const sessions=(data.activeSessions||[]).map(validateSession);if(new Set(sessions.map(s=>s.id)).size!==sessions.length)throw new Error('Duplicate unfinished workout IDs.');
  const programs=(data.programs||[]).map(validateProgram),programRuns=(data.programRuns||[]).map(validateProgramRun);for(const list of [programs,programRuns])if(new Set(list.map(p=>p.id)).size!==list.length)throw new Error('Duplicate program identifiers in backup.');
  return { programs,programRuns,workouts, settings: validateSettings(data.settings), draft: data.draft ? validateDraft(data.draft) : null,templates,activeSession:data.activeSession?validateSession(data.activeSession):null,activeSessions:sessions,profile:data.profile?validateProfile(data.profile):null };
}
export function planImport(backup, existing) {
  return backup.workouts.map(incoming => {
    const byId = existing.find(w => w.id === incoming.id), byDate = incoming.version>=3?null:existing.find(w => w.date === incoming.date&&!(w.version>=3));
    if (byId && byDate && byId.id !== byDate.id) throw new Error('A backup ID and date match different workouts. Resolve those dates before importing.');
    const current = byId || byDate;
    return { incoming, existing: current, kind: !current ? 'new' : contentKey(current) === contentKey(incoming) ? 'duplicate' : 'conflict' };
  });
}
const csvCell = value => {
  let text = String(value ?? '');
  if (/^[\s]*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
};
export function exportCSV(workouts) {
  const rows = [['workout_id', 'date', 'exercise_id', 'exercise', 'position', 'equipment', 'notes', 'rep_convention', 'set', 'reps', 'weight_kg', 'total_reps', 'volume_kg','workout_name','routine_id','planned_reps','planned_weight_kg','set_duration_seconds','borg_rpe','workout_duration_seconds','completed_at','exercise_duration_seconds','baseline_volume_kg_reps','planned_progression_kg_reps','achieved_progression_kg_reps','progression_metric','baseline_reps','planned_progression_reps','achieved_progression_reps','program','program_id','program_run_id','workout_number','program_workouts']];
  for (const w of workouts.filter(w => !w.deleted).sort((a, b) => a.date.localeCompare(b.date))) for (const e of w.exercises.filter(e=>!e.skipped)) e.sets.forEach((s, i) => {
    if(s.completed===false||s.skipped)return;
    const reps = s.reps * (e.repMode === 'per-leg' ? 2 : 1);
    const hasPlan=Boolean(e.version)&&e.planSource!=='unknown',baseline=e.progression?.baselineVolume,planned=e.sets.some(set=>set.plannedWeight===null)?null:e.sets.reduce((sum,set)=>sum+(set.plannedWeight??set.weight)*(set.plannedReps??set.reps)*(e.repMode==='per-leg'?2:1),0),actual=e.sets.filter(set=>set.completed!==false&&!set.skipped).reduce((sum,set)=>sum+set.weight*set.reps*(e.repMode==='per-leg'?2:1),0);
    rows.push([w.id, w.date, e.exerciseId, e.name, e.position, e.variation, e.notes, e.repMode, i + 1, s.reps, s.weight, reps, reps * s.weight,w.name||'Workout',w.templateId||'',hasPlan?s.plannedReps??'':'',hasPlan?s.plannedWeight??'':'',s.durationSeconds??'',s.borgRpe??'',w.durationSeconds??'',s.completedAt||'',e.durationSeconds??'',baseline??'',e.progression?.metric==='reps'?'':e.progression?.metric==='volume'?e.progression.plannedChange??'':baseline==null||!hasPlan||planned===null?'':planned-baseline,e.progression?.metric==='reps'?'':e.progression?.metric==='volume'?e.progression.achievedChange??'':baseline==null?'':actual-baseline,e.progression?.metric||'volume',e.progression?.metric==='reps'?e.progression.baselineValue??'':'',e.progression?.metric==='reps'?e.progression.plannedChange??'':'',e.progression?.metric==='reps'?e.progression.achievedChange??'':'',w.programContext?.programName||'',w.programContext?.programId||'',w.programContext?.runId||'',w.programContext?.position??'',w.programContext?.total??'']);
  });
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
}
export function download(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const anchor = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
