-- Rest/RPE-only workout documents. Existing v1/v2/v3 values remain valid and unchanged.
begin;
create function gtrack_private.valid_exercises_v4(payload jsonb,planned boolean) returns boolean language plpgsql immutable set search_path='' as $$
declare e jsonb;s jsonb;adapted jsonb;items jsonb;converted jsonb;pos integer:=0;active_count integer:=0;seen_e text[]:='{}';seen_s text[]:='{}';seen_positions text[];p jsonb;
begin
 if jsonb_typeof(payload) is distinct from 'array' or jsonb_array_length(payload)<1 or jsonb_array_length(payload)>(case when planned then 50 else 100 end) then return false;end if;
 for e in select value from jsonb_array_elements(payload) loop
  pos:=pos+1;
  if e->'version' is distinct from '4'::jsonb or not gtrack_private.valid_number(e->'position',pos,pos) or e->>'id'=any(seen_e) then return false;end if;seen_e:=array_append(seen_e,e->>'id');
  adapted:=jsonb_set(jsonb_set(e,'{version}','3'),'{position}','1');
  items:=case when planned then e->'plan' else e->'sets' end;converted:='[]';seen_positions:='{}';
  if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items) not between 1 and 30 then return false;end if;
  if not planned then
   if not gtrack_private.valid_uuid(e->>'slotId') or jsonb_typeof(e->'archived') is distinct from 'boolean' or e->'timing'->'runningSince' is distinct from 'null'::jsonb or coalesce(e->>'timingSource','') not in ('disabled','recorded','resumed','unknown') then return false;end if;
   if e?'replacementOf' and not gtrack_private.valid_uuid(e->>'replacementOf') then return false;end if;
   if not (e->>'archived')::boolean then active_count:=active_count+1;end if;
   adapted:=jsonb_set(adapted,'{timingSource}',case when e->>'timingSource'='disabled' then '"unknown"'::jsonb else e->'timingSource' end);
   if e?'progression' and e->'progression'?'metric' then
    p:=e->'progression';if coalesce(p->>'metric','') not in ('volume','reps') then return false;end if;
    if not coalesce(p->'baselineValue'='null'::jsonb or gtrack_private.valid_number(p->'baselineValue',0,1000000000000,.000001),false) or not coalesce(p->'plannedChange'='null'::jsonb or gtrack_private.valid_number(p->'plannedChange',-1000000000000,1000000000000,.000001),false) or not coalesce(p->'achievedChange'='null'::jsonb or gtrack_private.valid_number(p->'achievedChange',-1000000000000,1000000000000,.000001),false) then return false;end if;
   end if;
  end if;
  for s in select value from jsonb_array_elements(items) loop
   if s->>'id'=any(seen_s) then return false;end if;seen_s:=array_append(seen_s,s->>'id');
   if planned then
    if s->'targetWeight'='null'::jsonb then s:=jsonb_set(s,'{targetWeight}','0');end if;
   else
    if not gtrack_private.valid_number(s->'comparisonIndex',0,999) or s->>'comparisonIndex'=any(seen_positions) then return false;end if;seen_positions:=array_append(seen_positions,s->>'comparisonIndex');
    if (e->>'archived')::boolean and s->'completed' is distinct from 'true'::jsonb and s->'skipped' is distinct from 'true'::jsonb then return false;end if;
    if s->'weight'='null'::jsonb then if s->'completed' is distinct from 'false'::jsonb then return false;end if;s:=jsonb_set(s,'{weight}','0');end if;
    if s->'plannedWeight'='null'::jsonb then s:=jsonb_set(s,'{plannedWeight}','0');end if;
   end if;
   converted:=converted||jsonb_build_array(s);
  end loop;
  adapted:=jsonb_set(adapted,array[case when planned then 'plan' else 'sets' end],converted);
  -- Reuse the established shape, decimal, UUID, Borg and retained-timing checks.
  if not gtrack_private.valid_exercises_v3(jsonb_build_array(adapted),planned,false) then return false;end if;
 end loop;
 return planned or active_count between 1 and 50;
exception when others then return false;end $$;
create function gtrack_private.valid_snapshot_v4(snapshot jsonb,template_id jsonb) returns boolean language plpgsql immutable set search_path='' as $$
begin
 if snapshot='null'::jsonb then return true;end if;
 return coalesce(jsonb_typeof(snapshot)='object' and snapshot->'version'='4'::jsonb and snapshot->>'entity'='template' and gtrack_private.valid_uuid(snapshot->>'id') and snapshot->'id'=template_id and jsonb_typeof(snapshot->'deleted')='boolean' and gtrack_private.valid_text(snapshot->'name',80,1) and gtrack_private.valid_exercises_v4(snapshot->'exercises',true),false);
exception when others then return false;end $$;
alter function gtrack_private.valid_workout(jsonb,jsonb,boolean) rename to valid_workout_v3;
create function gtrack_private.valid_workout(payload jsonb,details jsonb,deleted boolean) returns boolean language plpgsql immutable set search_path='' as $$
begin
 if details->'version' is distinct from '4'::jsonb then return gtrack_private.valid_workout_v3(payload,details,deleted);end if;
 if octet_length((payload||details)::text)>1048576 or details->>'trackingMode' is distinct from 'rest-only' or not gtrack_private.valid_text(details->'name',80,1) or not coalesce(details->'templateId'='null'::jsonb or gtrack_private.valid_uuid(details->>'templateId'),false) or not gtrack_private.valid_timestamp(details->'startedAt') or not gtrack_private.valid_timestamp(details->'endedAt') or coalesce(details->>'timingSource','') not in ('disabled','recorded','resumed','unknown') or not coalesce(details->'durationSeconds'='null'::jsonb or gtrack_private.valid_number(details->'durationSeconds',0,315360000),false) or not gtrack_private.valid_snapshot_v4(details->'routineSnapshot',details->'templateId') then return false;end if;
 if jsonb_typeof(details->'startedAt')='string' and jsonb_typeof(details->'endedAt')='string' and (details->>'endedAt')::timestamptz<(details->>'startedAt')::timestamptz then return false;end if;
 return gtrack_private.valid_exercises_v4(payload,false);
exception when others then return false;end $$;
alter table public.workouts drop constraint workouts_payload_check;
alter table public.workouts add constraint workouts_payload_check check(gtrack_private.valid_workout(exercises,details,deleted));
alter function gtrack_private.valid_document(text,jsonb,boolean) rename to valid_document_v3;
create function gtrack_private.valid_document(kind text,payload jsonb,deleted boolean) returns boolean language plpgsql immutable set search_path='' as $$
declare p jsonb;r jsonb;day date;current_e jsonb;
begin
 if payload->'version' is distinct from '4'::jsonb then return gtrack_private.valid_document_v3(kind,payload,deleted);end if;
 if kind not in ('template','session') or payload->>'entity' is distinct from kind or not gtrack_private.valid_uuid(payload->>'id') or payload->'deleted' is distinct from to_jsonb(deleted) or octet_length(payload::text)>1048576 or not gtrack_private.valid_text(payload->'name',80,1) or not gtrack_private.valid_exercises_v4(payload->'exercises',kind='template') then return false;end if;
 if kind='template' then return true;end if;
 if coalesce(payload->>'date','')!~'^\d{4}-\d{2}-\d{2}$' then return false;end if;day:=(payload->>'date')::date;
 if day<'1900-01-01'::date or day>'2200-12-31'::date or to_char(day,'YYYY-MM-DD')<>payload->>'date' or not gtrack_private.valid_number(payload->'current',0,jsonb_array_length(payload->'exercises')-1) or jsonb_typeof(payload->'paused') is distinct from 'boolean' or jsonb_typeof(payload->'editing') is distinct from 'boolean' or not gtrack_private.valid_clock_v3(payload->'workoutTimer') or payload->'workoutTimer'->'runningSince' is distinct from 'null'::jsonb or payload->>'trackingMode' is distinct from 'rest-only' then return false;end if;
 current_e:=payload->'exercises'->((payload->>'current')::integer);if current_e->'archived' is distinct from 'false'::jsonb then return false;end if;
 if not coalesce(payload->'templateId'='null'::jsonb or gtrack_private.valid_uuid(payload->>'templateId'),false) or not gtrack_private.valid_timestamp(payload->'startedAt') or not gtrack_private.valid_timestamp(payload->'endedAt') or coalesce(payload->>'timingSource','') not in ('disabled','recorded','resumed','unknown') or not gtrack_private.valid_snapshot_v4(payload->'routineSnapshot',payload->'templateId') then return false;end if;
 p:=payload->'prompt';
 if jsonb_typeof(p) is distinct from 'null' then
  if jsonb_typeof(p) is distinct from 'object' or not gtrack_private.valid_uuid(p->>'token') or not gtrack_private.valid_borg(p->'selection') or coalesce(p->>'mode','') not in ('completion','edit') or not exists(select 1 from jsonb_array_elements(payload->'exercises') entries(value) cross join lateral jsonb_array_elements(entries.value->'sets') items(value) where entries.value->>'id'=p->>'exerciseId' and items.value->>'id'=p->>'setId' and items.value->'completed'='true'::jsonb) then return false;end if;
 end if;
 r:=payload->'rest';
 if jsonb_typeof(r) is distinct from 'null' then
  if jsonb_typeof(r) is distinct from 'object' or not gtrack_private.valid_uuid(r->>'id') or coalesce(r->>'status','') not in ('running','paused','finished','skipped') or not gtrack_private.valid_number(r->'remainingMs',0,3600000) or not gtrack_private.valid_uuid(r->>'afterExerciseId') or not gtrack_private.valid_uuid(r->>'afterSetId') then return false;end if;
  if r?'durationSeconds' and not gtrack_private.valid_number(r->'durationSeconds',0,3600) then return false;end if;
  if r->>'status'='running' then if not gtrack_private.valid_number(r->'deadline',0,10000000000000) then return false;end if;elsif r->'deadline' is distinct from 'null'::jsonb then return false;end if;
 end if;
 if payload->>'finishedWorkoutId' is not null and not gtrack_private.valid_uuid(payload->>'finishedWorkoutId') then return false;end if;
 return true;
exception when others then return false;end $$;
alter table public.training_documents drop constraint training_documents_payload_check;
alter table public.training_documents add constraint training_documents_payload_check check(gtrack_private.valid_document(kind,data,deleted));
create or replace function gtrack_private.apply_workout(p_operation_id uuid,p_base_revision bigint,p_workout jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare owner_id uuid:=auth.uid();target_id uuid;target_day date;details jsonb:=coalesce(p_workout->'details','{}'::jsonb);existing public.workouts%rowtype;collision public.workouts%rowtype;receipt public.sync_receipts%rowtype;fingerprint text;response jsonb;
begin
 if owner_id is null then raise exception 'Authentication required' using errcode='42501';end if;
 if p_operation_id is null or p_base_revision is null or p_base_revision<0 or jsonb_typeof(p_workout) is distinct from 'object' then raise exception 'Invalid operation';end if;
 target_id:=(p_workout->>'id')::uuid;target_day:=(p_workout->>'date')::date;
 if target_id is null or coalesce(p_workout->>'date','')!~'^\d{4}-\d{2}-\d{2}$' or jsonb_typeof(p_workout->'deleted') is distinct from 'boolean' then raise exception 'Invalid workout ID, date or deletion status';end if;
 if not gtrack_private.valid_workout(p_workout->'exercises',details,(p_workout->>'deleted')::boolean) then raise exception 'Invalid workout contents';end if;
 fingerprint:=md5(p_workout::text||':'||p_base_revision::text);perform pg_advisory_xact_lock(hashtextextended(owner_id::text,0));
 select * into receipt from public.sync_receipts where operation_id=p_operation_id;
 if found then
  if receipt.user_id<>owner_id or receipt.workout_id<>target_id or receipt.request_hash<>fingerprint then raise exception 'Operation ID cannot be reused' using errcode='42501';end if;return receipt.result;
 end if;
 select * into existing from public.workouts where id=target_id for update;
 if found and existing.user_id<>owner_id then raise exception 'Workout ID is unavailable' using errcode='42501';end if;
 if coalesce((existing.details->>'version')::integer,1)>coalesce((details->>'version')::integer,1) then raise exception 'Update G-Track before saving this record.' using errcode='22023';end if;
 if coalesce((details->>'version')::integer,1)>=3 and exists(select 1 from jsonb_array_elements(p_workout->'exercises') entries(value) join public.workouts baseline on baseline.id=(entries.value->'progression'->>'baselineWorkoutId')::uuid where baseline.user_id<>owner_id) then raise exception 'Baseline ownership mismatch' using errcode='42501';end if;
 if details->>'templateId' is not null and exists(select 1 from public.training_documents where id=(details->>'templateId')::uuid and user_id<>owner_id) then raise exception 'Template ownership mismatch' using errcode='42501';end if;
 if coalesce((details->>'version')::integer,1)<3 then
 select * into collision from public.workouts where user_id=owner_id and workout_date=target_day and id<>target_id for update;
 if found then return jsonb_build_object('status','conflict','workout',to_jsonb(collision));end if;
 end if;
 if existing.id is not null and existing.revision<>p_base_revision then return jsonb_build_object('status','conflict','workout',to_jsonb(existing));end if;
 if existing.id is null and p_base_revision<>0 then return jsonb_build_object('status','conflict','workout',null);end if;
 insert into public.workouts(id,user_id,workout_date,exercises,deleted,revision,last_operation_id,details)
 values(target_id,owner_id,target_day,p_workout->'exercises',(p_workout->>'deleted')::boolean,1,p_operation_id,details)
 on conflict(id) do update set workout_date=excluded.workout_date,exercises=excluded.exercises,deleted=excluded.deleted,revision=public.workouts.revision+1,last_operation_id=p_operation_id,updated_at=clock_timestamp(),details=excluded.details returning * into existing;
 response:=jsonb_build_object('status','ok','workout',to_jsonb(existing));
 insert into public.sync_receipts(operation_id,user_id,workout_id,request_hash,result) values(p_operation_id,owner_id,target_id,fingerprint,response);return response;
end $$;
create or replace function gtrack_private.apply_training_document(p_operation_id uuid,p_base_revision bigint,p_document jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare owner_id uuid:=auth.uid();target_id uuid;kind_value text;payload jsonb;is_deleted boolean;existing public.training_documents%rowtype;collision public.training_documents%rowtype;receipt public.training_receipts%rowtype;fingerprint text;response jsonb;
begin
 if owner_id is null then raise exception 'Authentication required' using errcode='42501';end if;
 if p_operation_id is null or p_base_revision is null or p_base_revision<0 or jsonb_typeof(p_document) is distinct from 'object' then raise exception 'Invalid operation';end if;
 target_id:=(p_document->>'id')::uuid;kind_value:=p_document->>'kind';payload:=p_document->'data';
 if jsonb_typeof(p_document->'deleted') is distinct from 'boolean' or target_id is null then raise exception 'Invalid document';end if;is_deleted:=(p_document->>'deleted')::boolean;
 if not gtrack_private.valid_document(kind_value,payload,is_deleted) or payload->>'id'<>target_id::text then raise exception 'Invalid training document';end if;
 fingerprint:=md5(p_document::text||':'||p_base_revision::text);perform pg_advisory_xact_lock(hashtextextended(owner_id::text,0));
 select * into receipt from public.training_receipts where operation_id=p_operation_id;
 if found then if receipt.user_id<>owner_id or receipt.document_id<>target_id or receipt.request_hash<>fingerprint then raise exception 'Operation ID cannot be reused' using errcode='42501';end if;return receipt.result;end if;
 select * into existing from public.training_documents where id=target_id for update;
 if found and (existing.user_id<>owner_id or existing.kind<>kind_value) then raise exception 'Document ID is unavailable' using errcode='42501';end if;
 if kind_value='profile' and target_id<>owner_id then raise exception 'Profile ownership mismatch' using errcode='42501';end if;
 if coalesce((existing.data->>'version')::integer,1)>coalesce((payload->>'version')::integer,1) then raise exception 'Update G-Track before saving this record' using errcode='22023';end if;
 if kind_value='profile' and exists(select 1 from jsonb_array_elements_text(payload->'routineOrder') ordered(id) join public.training_documents routine on routine.id=ordered.id::uuid where routine.user_id<>owner_id) then raise exception 'Routine ownership mismatch' using errcode='42501';end if;
 if payload->>'templateId' is not null and exists(select 1 from public.training_documents where id=(payload->>'templateId')::uuid and user_id<>owner_id) then raise exception 'Template ownership mismatch' using errcode='42501';end if;
 if nullif(payload->>'finishedWorkoutId','') is not null and not exists(select 1 from public.workouts where id=(payload->>'finishedWorkoutId')::uuid and user_id=owner_id) then raise exception 'Finished workout ownership mismatch' using errcode='42501';end if;
 if existing.id is not null and existing.revision<>p_base_revision then return jsonb_build_object('status','conflict','document',to_jsonb(existing));end if;
 if existing.id is null and p_base_revision<>0 then return jsonb_build_object('status','conflict','document',null);end if;
 insert into public.training_documents(id,user_id,kind,data,deleted,revision,last_operation_id) values(target_id,owner_id,kind_value,payload,is_deleted,1,p_operation_id)
 on conflict(id) do update set data=excluded.data,deleted=excluded.deleted,revision=public.training_documents.revision+1,last_operation_id=p_operation_id,updated_at=clock_timestamp() returning * into existing;
 response:=jsonb_build_object('status','ok','document',to_jsonb(existing));
 insert into public.training_receipts(operation_id,user_id,document_id,request_hash,result) values(p_operation_id,owner_id,target_id,fingerprint,response);return response;
end $$;

create or replace function public.gtrack_api_version() returns integer language sql stable security invoker set search_path='' as $$select 4$$;
revoke all on all functions in schema gtrack_private from public,anon,authenticated;
grant execute on function gtrack_private.apply_workout(uuid,bigint,jsonb),gtrack_private.apply_training_document(uuid,bigint,jsonb) to authenticated;
commit;
