-- Additive ordered programs. Existing workout, routine, Auth and receipt rows are not rewritten.
begin;
create function gtrack_private.valid_program_context(v jsonb) returns boolean language plpgsql immutable set search_path='' as $$
begin
 if v is null then return true;end if;
 return coalesce(jsonb_typeof(v)='object' and gtrack_private.valid_uuid(v->>'programId') and gtrack_private.valid_uuid(v->>'runId') and gtrack_private.valid_uuid(v->>'stepId') and gtrack_private.valid_text(v->'programName',80,1) and gtrack_private.valid_number(v->'total',1,50) and gtrack_private.valid_number(v->'position',1,(v->>'total')::integer),false);
exception when others then return false;end $$;

alter function gtrack_private.valid_workout(jsonb,jsonb,boolean) rename to valid_workout_v4;
create function gtrack_private.valid_workout(payload jsonb,details jsonb,deleted boolean) returns boolean language plpgsql immutable set search_path='' as $$
begin
 return gtrack_private.valid_workout_v4(payload,details,deleted) and gtrack_private.valid_program_context(details->'programContext') and (not details?'programContext' or details->'version'='4'::jsonb);
exception when others then return false;end $$;
alter table public.workouts drop constraint workouts_payload_check;
alter table public.workouts add constraint workouts_payload_check check(gtrack_private.valid_workout(exercises,details,deleted));

alter function gtrack_private.valid_document(text,jsonb,boolean) rename to valid_document_v4;
create function gtrack_private.valid_document(kind text,payload jsonb,deleted boolean) returns boolean language plpgsql immutable set search_path='' as $$
begin
 return gtrack_private.valid_document_v4(kind,payload,deleted) and gtrack_private.valid_program_context(payload->'programContext') and (not payload?'programContext' or (kind='session' and payload->'version'='4'::jsonb));
exception when others then return false;end $$;
alter table public.training_documents drop constraint training_documents_payload_check;
alter table public.training_documents add constraint training_documents_payload_check check(gtrack_private.valid_document(kind,data,deleted));

create function gtrack_private.valid_program_document(kind text,payload jsonb,deleted boolean) returns boolean language plpgsql immutable set search_path='' as $$
declare step jsonb;seen text[]:='{}';workout_ids text[]:='{}';
begin
 if kind not in ('program','program-run') or payload->>'entity' is distinct from kind or payload->'version' is distinct from '1'::jsonb or not gtrack_private.valid_uuid(payload->>'id') or payload->'deleted' is distinct from to_jsonb(deleted) or not gtrack_private.valid_text(payload->'name',80,1) or octet_length(payload::text)>1048576 or jsonb_typeof(payload->'steps') is distinct from 'array' or jsonb_array_length(payload->'steps') not between 1 and 50 then return false;end if;
 if kind='program-run' and (not gtrack_private.valid_uuid(payload->>'programId') or jsonb_typeof(payload->'startedAt') is distinct from 'string' or not gtrack_private.valid_timestamp(payload->'startedAt')) then return false;end if;
 for step in select value from jsonb_array_elements(payload->'steps') loop
  if not gtrack_private.valid_uuid(step->>'id') or step->>'id'=any(seen) then return false;end if;seen:=array_append(seen,step->>'id');
  if kind='program' then
   if not gtrack_private.valid_uuid(step->>'routineId') then return false;end if;
  else
   if not gtrack_private.valid_uuid(step->>'workoutId') or step->>'workoutId'=any(workout_ids) or step->'routine'->'version' is distinct from '4'::jsonb or not gtrack_private.valid_document('template',step->'routine',(step->'routine'->>'deleted')::boolean) then return false;end if;workout_ids:=array_append(workout_ids,step->>'workoutId');
  end if;
 end loop;
 return true;
exception when others then return false;end $$;
create table public.program_documents(
 id uuid primary key,user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check(kind in ('program','program-run')),data jsonb not null,
 deleted boolean not null default false,revision bigint not null default 1 check(revision>0 and revision<9007199254740991),
 last_operation_id uuid not null,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(id,user_id),constraint program_documents_payload_check check(gtrack_private.valid_program_document(kind,data,deleted)),check(data->>'id'=id::text)
);
create index program_documents_owner_updated on public.program_documents(user_id,updated_at);
create table public.program_receipts(
 operation_id uuid primary key,user_id uuid not null references auth.users(id) on delete cascade,
 document_id uuid not null,request_hash text not null,result jsonb not null,created_at timestamptz not null default now(),
 foreign key(document_id,user_id) references public.program_documents(id,user_id) on delete cascade
);
create index program_receipts_owner on public.program_receipts(user_id);
create index program_receipts_document_owner on public.program_receipts(document_id,user_id);
alter table public.program_documents enable row level security;
alter table public.program_receipts enable row level security;
create policy program_documents_owner_read on public.program_documents for select to authenticated using(user_id=(select auth.uid()));
create policy program_receipts_owner_read on public.program_receipts for select to authenticated using(user_id=(select auth.uid()) and exists(select 1 from public.program_documents d where d.id=document_id and d.user_id=(select auth.uid())));
revoke all on public.program_documents,public.program_receipts from public,anon,authenticated;
grant select on public.program_documents,public.program_receipts to authenticated;

create function gtrack_private.assert_program_context(owner_id uuid,target_id uuid,template_id uuid,context jsonb,previous jsonb) returns void language plpgsql security invoker set search_path='' as $$
declare run public.program_documents%rowtype;step jsonb;position integer;
begin
 if previous is not null and previous is distinct from context then raise exception 'A saved workout program position cannot change' using errcode='22023';end if;
 if context is null then return;end if;
 if not gtrack_private.valid_program_context(context) then raise exception 'Invalid workout program position';end if;
 select * into run from public.program_documents where id=(context->>'runId')::uuid and user_id=owner_id and kind='program-run';
 if not found then raise exception 'Program execution ownership mismatch' using errcode='42501';end if;
 position:=(context->>'position')::integer;step:=run.data->'steps'->(position-1);
 if context->>'programId' is distinct from run.data->>'programId' or context->>'programName' is distinct from run.data->>'name' or (context->>'total')::integer<>jsonb_array_length(run.data->'steps') or context->>'stepId' is distinct from step->>'id' or target_id::text is distinct from step->>'workoutId' or template_id::text is distinct from step->'routine'->>'id' then raise exception 'Workout does not match the saved program order' using errcode='22023';end if;
end $$;

create function gtrack_private.apply_program_document(p_operation_id uuid,p_base_revision bigint,p_document jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare owner_id uuid:=auth.uid();target_id uuid;kind_value text;payload jsonb;is_deleted boolean;existing public.program_documents%rowtype;parent public.program_documents%rowtype;receipt public.program_receipts%rowtype;fingerprint text;response jsonb;
begin
 if owner_id is null then raise exception 'Authentication required' using errcode='42501';end if;
 if p_operation_id is null or p_base_revision is null or p_base_revision<0 or jsonb_typeof(p_document) is distinct from 'object' then raise exception 'Invalid operation';end if;
 target_id:=(p_document->>'id')::uuid;kind_value:=p_document->>'kind';payload:=p_document->'data';
 if target_id is null or jsonb_typeof(p_document->'deleted') is distinct from 'boolean' then raise exception 'Invalid document';end if;is_deleted:=(p_document->>'deleted')::boolean;
 if not gtrack_private.valid_program_document(kind_value,payload,is_deleted) or payload->>'id'<>target_id::text then raise exception 'Invalid program document';end if;
 fingerprint:=md5(p_document::text||':'||p_base_revision::text);perform pg_advisory_xact_lock(hashtextextended(owner_id::text,0));
 select * into receipt from public.program_receipts where operation_id=p_operation_id;
 if found then if receipt.user_id<>owner_id or receipt.document_id<>target_id or receipt.request_hash<>fingerprint then raise exception 'Operation ID cannot be reused' using errcode='42501';end if;return receipt.result;end if;
 select * into existing from public.program_documents where id=target_id for update;
 if found and (existing.user_id<>owner_id or existing.kind<>kind_value) then raise exception 'Document ID is unavailable' using errcode='42501';end if;
 if existing.id is not null and existing.revision<>p_base_revision then return jsonb_build_object('status','conflict','document',to_jsonb(existing));end if;
 if existing.id is null and p_base_revision<>0 then return jsonb_build_object('status','conflict','document',null);end if;
 if kind_value='program' then
  if exists(select 1 from jsonb_array_elements(payload->'steps') step join public.training_documents routine on routine.id=(step->>'routineId')::uuid where routine.user_id<>owner_id or routine.kind<>'template') then raise exception 'Routine ownership mismatch' using errcode='42501';end if;
 else
  select * into parent from public.program_documents where id=(payload->>'programId')::uuid and user_id=owner_id and kind='program';
  if not found or (existing.id is null and parent.deleted and not is_deleted) then raise exception 'Program ownership mismatch' using errcode='42501';end if;
  if existing.id is not null and (existing.data-'deleted') is distinct from (payload-'deleted') then raise exception 'A started program order cannot change' using errcode='22023';end if;
  if exists(select 1 from jsonb_array_elements(payload->'steps') step join public.training_documents routine on routine.id=(step->'routine'->>'id')::uuid where routine.user_id<>owner_id or routine.kind<>'template') then raise exception 'Routine ownership mismatch' using errcode='42501';end if;
  if existing.id is null and (exists(select 1 from jsonb_array_elements(payload->'steps') step join public.workouts w on w.id=(step->>'workoutId')::uuid) or exists(select 1 from jsonb_array_elements(payload->'steps') step join public.training_documents s on s.id=(step->>'workoutId')::uuid)) then raise exception 'Program workout ID is unavailable' using errcode='42501';end if;
 end if;
 insert into public.program_documents(id,user_id,kind,data,deleted,revision,last_operation_id) values(target_id,owner_id,kind_value,payload,is_deleted,1,p_operation_id)
 on conflict(id) do update set data=excluded.data,deleted=excluded.deleted,revision=public.program_documents.revision+1,last_operation_id=p_operation_id,updated_at=clock_timestamp() returning * into existing;
 response:=jsonb_build_object('status','ok','document',to_jsonb(existing));
 insert into public.program_receipts(operation_id,user_id,document_id,request_hash,result) values(p_operation_id,owner_id,target_id,fingerprint,response);return response;
end $$;
create function public.apply_program_document(p_operation_id uuid,p_base_revision bigint,p_document jsonb) returns jsonb language sql security invoker set search_path='' as $$select gtrack_private.apply_program_document(p_operation_id,p_base_revision,p_document)$$;

-- Existing CAS, owner guards, downgrade checks and idempotent receipts are retained below.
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
 perform gtrack_private.assert_program_context(owner_id,target_id,(details->>'templateId')::uuid,details->'programContext',existing.details->'programContext');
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
 if kind_value='session' then perform gtrack_private.assert_program_context(owner_id,target_id,(payload->>'templateId')::uuid,payload->'programContext',existing.data->'programContext');end if;
 insert into public.training_documents(id,user_id,kind,data,deleted,revision,last_operation_id) values(target_id,owner_id,kind_value,payload,is_deleted,1,p_operation_id)
 on conflict(id) do update set data=excluded.data,deleted=excluded.deleted,revision=public.training_documents.revision+1,last_operation_id=p_operation_id,updated_at=clock_timestamp() returning * into existing;
 response:=jsonb_build_object('status','ok','document',to_jsonb(existing));
 insert into public.training_receipts(operation_id,user_id,document_id,request_hash,result) values(p_operation_id,owner_id,target_id,fingerprint,response);return response;
end $$;

create or replace function public.gtrack_api_version() returns integer language sql stable security invoker set search_path='' as $$select 5$$;
revoke all on all functions in schema gtrack_private from public,anon,authenticated;
grant execute on function gtrack_private.apply_workout(uuid,bigint,jsonb),gtrack_private.apply_training_document(uuid,bigint,jsonb),gtrack_private.apply_program_document(uuid,bigint,jsonb) to authenticated;
revoke all on function public.apply_program_document(uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.apply_program_document(uuid,bigint,jsonb) to authenticated;
commit;
