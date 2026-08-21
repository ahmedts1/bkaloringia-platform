-- منصة البكالورينجية - Performance & Security hardening
-- Run this file once in Supabase Dashboard > SQL Editor.
-- It is intentionally idempotent so it can be run again after a failed deployment.

begin;

-- ---------------------------------------------------------------------------
-- 1) Indexes for the hot paths used by the student and admin pages
-- ---------------------------------------------------------------------------
create index if not exists idx_course_enrollments_student_course_status
  on public.course_enrollments (student_id, course_id, status);

create index if not exists idx_course_enrollments_course_status
  on public.course_enrollments (course_id, status);

create index if not exists idx_lesson_progress_student_course_lesson
  on public.lesson_progress (student_id, course_id, lesson_id);

create index if not exists idx_course_lessons_course_sort
  on public.course_lessons (course_id, sort_order);

create index if not exists idx_questions_quiz_created
  on public.questions (quiz_id, created_at);

create index if not exists idx_quizzes_course_active_created
  on public.quizzes (course_id, is_active, created_at desc);

create index if not exists idx_teacher_subjects_subject_teacher
  on public.teacher_subjects (subject_id, teacher_id);

create index if not exists idx_courses_published_featured_order
  on public.courses (is_published, is_featured, featured_order);

create index if not exists idx_student_payments_student_created
  on public.student_payments (student_id, created_at desc);

create index if not exists idx_student_quiz_attempts_student_quiz_submitted
  on public.student_quiz_attempts (student_id, quiz_id, submitted_at desc);

-- ---------------------------------------------------------------------------
-- 2) Safe quiz question endpoint: never returns correct_answer to the browser
-- ---------------------------------------------------------------------------
create or replace function public.get_quiz_questions(p_quiz_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', q.id,
        'question_text', q.question_text,
        'image_url', q.image_url,
        'option_a', q.option_a,
        'option_b', q.option_b,
        'option_c', q.option_c,
        'option_d', q.option_d,
        'degree', q.degree
      ) order by q.created_at
    ),
    '[]'::jsonb
  )
  from public.questions q
  join public.quizzes z on z.id = q.quiz_id
  where q.quiz_id = p_quiz_id
    and z.is_active = true
    and auth.uid() is not null;
$$;

revoke all on function public.get_quiz_questions(uuid) from public;
grant execute on function public.get_quiz_questions(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 3) Server-side quiz grading: correct answers stay inside PostgreSQL
-- ---------------------------------------------------------------------------
create or replace function public.submit_quiz_attempt(
  p_quiz_id uuid,
  p_answers jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_attempt_id public.student_quiz_attempts.id%type;
  v_score numeric := 0;
  v_total_degree numeric := 0;
  v_question_count integer := 0;
  v_answer_count integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1 from public.quizzes
    where id = p_quiz_id and is_active = true
  ) then
    raise exception 'Quiz is not available';
  end if;

  select count(*)::integer,
         coalesce(sum(coalesce(q.degree, 1)), 0)
    into v_question_count, v_total_degree
  from public.questions q
  where q.quiz_id = p_quiz_id;

  with submitted as (
    select distinct on ((item->>'question_id')::uuid)
      (item->>'question_id')::uuid as question_id,
      upper(item->>'selected_answer') as selected_answer
    from jsonb_array_elements(coalesce(p_answers, '[]'::jsonb)) as x(item)
    where item ? 'question_id'
      and upper(coalesce(item->>'selected_answer', '')) in ('A','B','C','D')
  )
  select count(*)::integer,
         coalesce(sum(
           case
             when upper(s.selected_answer) = upper(q.correct_answer)
               then coalesce(q.degree, 1)
             else 0
           end
         ), 0)
    into v_answer_count, v_score
  from public.questions q
  join submitted s on s.question_id = q.id
  where q.quiz_id = p_quiz_id;

  if v_question_count = 0 then
    raise exception 'Quiz has no questions';
  end if;

  if v_answer_count <> v_question_count then
    raise exception 'All quiz questions must be answered';
  end if;

  insert into public.student_quiz_attempts (
    quiz_id,
    student_id,
    score,
    total_degree,
    submitted_at,
    status
  ) values (
    p_quiz_id,
    v_user_id,
    v_score,
    v_total_degree,
    now(),
    'submitted'
  )
  returning id into v_attempt_id;

  with submitted as (
    select distinct on ((item->>'question_id')::uuid)
      (item->>'question_id')::uuid as question_id,
      upper(item->>'selected_answer') as selected_answer
    from jsonb_array_elements(coalesce(p_answers, '[]'::jsonb)) as x(item)
    where item ? 'question_id'
      and upper(coalesce(item->>'selected_answer', '')) in ('A','B','C','D')
  )
  insert into public.student_answers (
    attempt_id,
    question_id,
    selected_answer,
    is_correct,
    degree_awarded
  )
  select
    v_attempt_id,
    q.id,
    s.selected_answer,
    upper(s.selected_answer) = upper(q.correct_answer),
    case
      when upper(s.selected_answer) = upper(q.correct_answer)
        then coalesce(q.degree, 1)
      else 0
    end
  from public.questions q
  join submitted s on s.question_id = q.id
  where q.quiz_id = p_quiz_id;

  return jsonb_build_object(
    'attempt_id', v_attempt_id,
    'score', v_score,
    'total_degree', v_total_degree
  );
end;
$$;

revoke all on function public.submit_quiz_attempt(uuid, jsonb) from public;
grant execute on function public.submit_quiz_attempt(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 4) Course lesson metadata endpoint.
--    Everyone can see lesson titles for published courses, but protected URLs
--    are only included for free lessons or users with actual course access.
-- ---------------------------------------------------------------------------
create or replace function public.get_course_lessons_metadata(p_course_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with access_rows as (
    select
      l.*,
      (
        l.is_free = true
        or exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.role = 'admin'
        )
        or exists (
          select 1
          from public.courses c
          join public.teachers t on t.id = c.teacher_id
          where c.id = l.course_id and t.user_id = auth.uid()
        )
        or exists (
          select 1 from public.course_enrollments e
          where e.student_id = auth.uid()
            and e.course_id = l.course_id
            and e.status = 'active'
        )
      ) as can_access
    from public.course_lessons l
    join public.courses c on c.id = l.course_id
    where l.course_id = p_course_id
      and (c.is_published = true or exists (
        select 1 from public.profiles p
        where p.id = auth.uid() and p.role in ('admin','teacher')
      ))
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', id,
        'course_id', course_id,
        'title', title,
        'description', description,
        'youtube_url', case when can_access then youtube_url else null end,
        'pdf_url', case when can_access then pdf_url else null end,
        'sort_order', sort_order,
        'is_free', is_free
      ) order by sort_order
    ),
    '[]'::jsonb
  )
  from access_rows;
$$;

revoke all on function public.get_course_lessons_metadata(uuid) from public;
grant execute on function public.get_course_lessons_metadata(uuid) to anon, authenticated;

-- Protected lesson content endpoint.
create or replace function public.get_lesson_content(p_lesson_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_lesson public.course_lessons%rowtype;
  v_allowed boolean := false;
begin
  select * into v_lesson
  from public.course_lessons
  where id = p_lesson_id;

  if not found then
    raise exception 'Lesson not found';
  end if;

  v_allowed := coalesce(v_lesson.is_free, false)
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
    or exists (
      select 1
      from public.courses c
      join public.teachers t on t.id = c.teacher_id
      where c.id = v_lesson.course_id and t.user_id = auth.uid()
    )
    or exists (
      select 1 from public.course_enrollments e
      where e.student_id = auth.uid()
        and e.course_id = v_lesson.course_id
        and e.status = 'active'
    );

  if not v_allowed then
    raise exception 'Lesson access denied';
  end if;

  return jsonb_build_object(
    'youtube_url', v_lesson.youtube_url,
    'pdf_url', v_lesson.pdf_url
  );
end;
$$;

revoke all on function public.get_lesson_content(uuid) from public;
grant execute on function public.get_lesson_content(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5) One-call lesson completion + progress update
-- ---------------------------------------------------------------------------
create or replace function public.mark_lesson_completed(
  p_course_id uuid,
  p_lesson_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_total_lessons integer := 0;
  v_completed_lessons integer := 0;
  v_progress integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1 from public.course_lessons
    where id = p_lesson_id and course_id = p_course_id
  ) then
    raise exception 'Lesson does not belong to course';
  end if;

  if not exists (
    select 1 from public.course_enrollments
    where student_id = v_user_id
      and course_id = p_course_id
      and status = 'active'
  ) then
    raise exception 'Active enrollment required';
  end if;

  insert into public.lesson_progress (
    student_id,
    course_id,
    lesson_id,
    completed_at
  ) values (
    v_user_id,
    p_course_id,
    p_lesson_id,
    now()
  )
  on conflict (student_id, lesson_id)
  do update set
    course_id = excluded.course_id,
    completed_at = excluded.completed_at;

  select count(*)::integer
    into v_total_lessons
  from public.course_lessons
  where course_id = p_course_id;

  select count(*)::integer
    into v_completed_lessons
  from public.lesson_progress lp
  join public.course_lessons l on l.id = lp.lesson_id
  where lp.student_id = v_user_id
    and l.course_id = p_course_id;

  v_progress := case
    when v_total_lessons > 0
      then round((v_completed_lessons::numeric / v_total_lessons::numeric) * 100)::integer
    else 0
  end;

  update public.course_enrollments
  set progress_percent = v_progress,
      last_opened_at = now(),
      last_lesson_id = p_lesson_id
  where student_id = v_user_id
    and course_id = p_course_id
    and status = 'active';

  return jsonb_build_object(
    'progress_percent', v_progress,
    'completed_lessons', v_completed_lessons,
    'total_lessons', v_total_lessons
  );
end;
$$;

revoke all on function public.mark_lesson_completed(uuid, uuid) from public;
grant execute on function public.mark_lesson_completed(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 6) RLS hardening.
-- These RESTRICTIVE policies work in addition to the project's existing
-- permissive policies and prevent direct API reads from leaking quiz answers
-- or paid lesson rows. Security-definer RPCs above provide the safe read path.
-- ---------------------------------------------------------------------------
alter table public.questions enable row level security;
alter table public.course_lessons enable row level security;

drop policy if exists questions_secure_authenticated_select on public.questions;
create policy questions_secure_authenticated_select
  on public.questions
  as restrictive
  for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

drop policy if exists questions_secure_anon_select on public.questions;
create policy questions_secure_anon_select
  on public.questions
  as restrictive
  for select
  to anon
  using (false);

drop policy if exists course_lessons_secure_authenticated_select on public.course_lessons;
create policy course_lessons_secure_authenticated_select
  on public.course_lessons
  as restrictive
  for select
  to authenticated
  using (
    coalesce(is_free, false)
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
    or exists (
      select 1
      from public.courses c
      join public.teachers t on t.id = c.teacher_id
      where c.id = course_lessons.course_id and t.user_id = auth.uid()
    )
    or exists (
      select 1 from public.course_enrollments e
      where e.student_id = auth.uid()
        and e.course_id = course_lessons.course_id
        and e.status = 'active'
    )
  );

drop policy if exists course_lessons_secure_anon_select on public.course_lessons;
create policy course_lessons_secure_anon_select
  on public.course_lessons
  as restrictive
  for select
  to anon
  using (coalesce(is_free, false));

notify pgrst, 'reload schema';

commit;
