-- GuessWhat Season 3 Rules: 1 Vote per Player + Latest Attempt Counts (Risk vs Reward)
--
-- Introduces `game_sessions.scoring_mode`:
--   - 'latest_unique' (default for active & future sessions):
--       1. Crowd option rankings and percentages count strictly 1 vote per player
--          (each player's latest picks in `public.answers`), eliminating replay echo chambers
--          and keeping market-research data clean (1 unique respondent = 1 vote).
--       2. Each player's leaderboard score and tie-breaker time come strictly from their
--          latest attempt (`public.answers`), so replaying replaces their previous score
--          and time (risk vs reward). Archived attempts remain in `audit_logs` for telemetry.
--   - 'legacy_best_all_votes' (backfilled on historical completed sessions):
--       Preserves exact published results and winners for Seasons 1, 2, and 2B unchanged.

alter table public.game_sessions
  add column if not exists scoring_mode text not null default 'latest_unique'
  check (scoring_mode in ('latest_unique', 'legacy_best_all_votes'));

update public.game_sessions
set scoring_mode = 'legacy_best_all_votes'
where status = 'completed';

-- ========================================================= 1. Session Guess Count RPC
create or replace function public.get_session_guess_count(p_session_id uuid)
returns bigint
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_mode text := 'latest_unique';
  v_live_count bigint := 0;
  v_archived_count bigint := 0;
begin
  if p_session_id is null then
    return 0;
  end if;

  select coalesce(scoring_mode, 'latest_unique')
  into v_mode
  from public.game_sessions
  where id = p_session_id;

  select count(*)::bigint
  into v_live_count
  from public.answers
  where session_id = p_session_id;

  if v_mode <> 'legacy_best_all_votes' then
    return v_live_count;
  end if;

  select coalesce(
    sum(
      case
        when jsonb_typeof(detail -> 'answers') = 'array' then jsonb_array_length(detail -> 'answers')
        else coalesce((detail ->> 'questions_answered')::int, 0)
      end
    ),
    0
  )::bigint
  into v_archived_count
  from public.audit_logs
  where target_id = p_session_id::text
    and action = 'gameplay_attempt_archived';

  return v_live_count + v_archived_count;
end;
$$;

-- ========================================================= 2. Recalculate Leaderboard RPC
create or replace function public.recalculate_session_leaderboard(
  p_session_id uuid,
  p_entry_id uuid default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prize_structure jsonb;
  v_scoring_mode text := 'latest_unique';
  v_total_players int := 0;
  v_my_entry jsonb := null;
begin
  if p_session_id is null then
    return jsonb_build_object('totalPlayers', 0, 'myEntry', null);
  end if;

  perform pg_advisory_xact_lock(hashtext('gw_lb_' || p_session_id::text));

  if not exists (select 1 from public.session_entries where session_id = p_session_id) then
    delete from public.leaderboards where session_id = p_session_id;
    return jsonb_build_object('totalPlayers', 0, 'myEntry', null);
  end if;

  select
    case
      when jsonb_typeof(prize_structure) = 'array' and jsonb_array_length(prize_structure) > 0
        then prize_structure
      else '[{"rank_from":1,"rank_to":1,"amount":100000},{"rank_from":2,"rank_to":2,"amount":50000},{"rank_from":3,"rank_to":3,"amount":20000},{"rank_from":4,"rank_to":36,"amount":10000}]'::jsonb
    end,
    coalesce(scoring_mode, 'latest_unique')
  into v_prize_structure, v_scoring_mode
  from public.game_sessions
  where id = p_session_id;

  v_prize_structure := coalesce(
    v_prize_structure,
    '[{"rank_from":1,"rank_to":1,"amount":100000},{"rank_from":2,"rank_to":2,"amount":50000},{"rank_from":3,"rank_to":3,"amount":20000},{"rank_from":4,"rank_to":36,"amount":10000}]'::jsonb
  );
  v_scoring_mode := coalesce(v_scoring_mode, 'latest_unique');

  create temporary table tmp_lb_calc (
    entry_id uuid primary key,
    user_id uuid not null,
    best_points int not null,
    best_ms bigint not null,
    latest_points int not null,
    latest_ms bigint not null,
    attempts_count int not null,
    computed_rank int not null,
    computed_prize numeric(14, 2) not null
  ) on commit drop;

  if v_scoring_mode = 'latest_unique' then
    -- New standard: 1 vote per player (`public.answers`) + latest attempt counts on leaderboard
    insert into tmp_lb_calc (
      entry_id,
      user_id,
      best_points,
      best_ms,
      latest_points,
      latest_ms,
      attempts_count,
      computed_rank,
      computed_prize
    )
    with vote_agg as (
      select
        a.question_id,
        a.option_id,
        count(*)::bigint as picks,
        coalesce(sum(a.response_ms::bigint), 0)::bigint as total_ms
      from public.answers a
      where a.session_id = p_session_id
      group by a.question_id, a.option_id
    ),
    raw_option_universe as (
      select
        sq.question_id,
        qo.id as option_id,
        coalesce(qo.position, 0) as opt_pos
      from public.session_questions sq
      join public.question_options qo on qo.question_id = sq.question_id
      where sq.session_id = p_session_id
      union all
      select
        va.question_id,
        va.option_id,
        999999 as opt_pos
      from vote_agg va
    ),
    option_universe as (
      select distinct on (question_id, option_id)
        question_id,
        option_id,
        opt_pos
      from raw_option_universe
      order by question_id, option_id, opt_pos asc
    ),
    option_ranked as (
      select
        ou.question_id,
        ou.option_id,
        row_number() over (
          partition by ou.question_id
          order by
            coalesce(va.picks, 0) desc,
            case
              when coalesce(va.picks, 0) > 0 then coalesce(va.total_ms, 0)
              else 9223372036854775807
            end asc,
            ou.opt_pos asc,
            ou.option_id asc
        ) as opt_rank
      from option_universe ou
      left join vote_agg va
        on va.question_id = ou.question_id and va.option_id = ou.option_id
    ),
    option_points as (
      select
        question_id,
        option_id,
        greatest(11 - opt_rank::int, 1) as pts
      from option_ranked
    ),
    current_attempt_scores as (
      select
        a.entry_id,
        count(*)::int as ans_count,
        coalesce(sum(coalesce(op.pts, 1)), 0)::int as pts,
        coalesce(sum(a.response_ms::bigint), 0)::bigint as ms
      from public.answers a
      left join option_points op
        on op.question_id = a.question_id and op.option_id = a.option_id
      where a.session_id = p_session_id
      group by a.entry_id
    ),
    entry_archived_counts as (
      select
        e.id as entry_id,
        count(al.id)::int as arch_count
      from public.session_entries e
      join public.audit_logs al
        on al.target_id = p_session_id::text
       and al.action = 'gameplay_attempt_archived'
       and (nullif(al.detail ->> 'entry_id', '') = e.id::text or al.actor_id = e.user_id)
      where e.session_id = p_session_id
      group by e.id
    ),
    scored_entries as (
      select
        e.id as entry_id,
        e.user_id,
        e.joined_at,
        cas.pts as best_points,
        cas.ms as best_ms,
        cas.pts as latest_points,
        cas.ms as latest_ms,
        (coalesce(eac.arch_count, 0) + 1)::int as attempts_count
      from public.session_entries e
      join current_attempt_scores cas on cas.entry_id = e.id and cas.ans_count > 0
      left join entry_archived_counts eac on eac.entry_id = e.id
      where e.session_id = p_session_id
    ),
    ranked_entries as (
      select
        se.*,
        row_number() over (
          order by se.best_points desc, se.best_ms asc, se.joined_at asc, se.entry_id asc
        )::int as computed_rank
      from scored_entries se
    )
    select
      re.entry_id,
      re.user_id,
      re.best_points,
      re.best_ms,
      re.latest_points,
      re.latest_ms,
      re.attempts_count,
      re.computed_rank,
      coalesce((
        select (tier ->> 'amount')::numeric(14, 2)
        from jsonb_array_elements(v_prize_structure) as tier
        where re.computed_rank between (tier ->> 'rank_from')::int and (tier ->> 'rank_to')::int
        limit 1
      ), 0::numeric(14, 2)) as computed_prize
    from ranked_entries re;
  else
    -- Legacy mode (historical completed Seasons 1, 2, 2B): all votes + best attempt across replays
    insert into tmp_lb_calc (
      entry_id,
      user_id,
      best_points,
      best_ms,
      latest_points,
      latest_ms,
      attempts_count,
      computed_rank,
      computed_prize
    )
    with archived_logs as (
      select
        al.id as log_id,
        al.actor_id,
        nullif(al.detail ->> 'entry_id', '') as detail_entry_id,
        coalesce((al.detail ->> 'total_score')::int, 0) as stored_score,
        coalesce((al.detail ->> 'total_response_ms')::bigint, 0) as stored_ms,
        case
          when jsonb_typeof(al.detail -> 'answers') = 'array' then al.detail -> 'answers'
          else '[]'::jsonb
        end as answers_json
      from public.audit_logs al
      where al.target_id = p_session_id::text
        and al.action = 'gameplay_attempt_archived'
    ),
    archived_answers as (
      select
        al.log_id,
        (elem ->> 'question_id')::uuid as question_id,
        (elem ->> 'option_id')::uuid as option_id,
        greatest(0, coalesce((elem ->> 'response_ms')::bigint, 0)) as response_ms
      from archived_logs al
      cross join lateral jsonb_array_elements(al.answers_json) as elem
      where (elem ->> 'question_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        and (elem ->> 'option_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    ),
    all_votes as (
      select a.question_id, a.option_id, a.response_ms::bigint as response_ms
      from public.answers a
      where a.session_id = p_session_id
      union all
      select aa.question_id, aa.option_id, aa.response_ms
      from archived_answers aa
    ),
    vote_agg as (
      select
        question_id,
        option_id,
        count(*)::bigint as picks,
        coalesce(sum(response_ms), 0)::bigint as total_ms
      from all_votes
      group by question_id, option_id
    ),
    raw_option_universe as (
      select
        sq.question_id,
        qo.id as option_id,
        coalesce(qo.position, 0) as opt_pos
      from public.session_questions sq
      join public.question_options qo on qo.question_id = sq.question_id
      where sq.session_id = p_session_id
      union all
      select
        va.question_id,
        va.option_id,
        999999 as opt_pos
      from vote_agg va
    ),
    option_universe as (
      select distinct on (question_id, option_id)
        question_id,
        option_id,
        opt_pos
      from raw_option_universe
      order by question_id, option_id, opt_pos asc
    ),
    option_ranked as (
      select
        ou.question_id,
        ou.option_id,
        row_number() over (
          partition by ou.question_id
          order by
            coalesce(va.picks, 0) desc,
            case
              when coalesce(va.picks, 0) > 0 then coalesce(va.total_ms, 0)
              else 9223372036854775807
            end asc,
            ou.opt_pos asc,
            ou.option_id asc
        ) as opt_rank
      from option_universe ou
      left join vote_agg va
        on va.question_id = ou.question_id and va.option_id = ou.option_id
    ),
    option_points as (
      select
        question_id,
        option_id,
        greatest(11 - opt_rank::int, 1) as pts
      from option_ranked
    ),
    current_attempt_scores as (
      select
        a.entry_id,
        count(*)::int as ans_count,
        coalesce(sum(coalesce(op.pts, 1)), 0)::int as pts,
        coalesce(sum(a.response_ms), 0)::bigint as ms
      from public.answers a
      left join option_points op
        on op.question_id = a.question_id and op.option_id = a.option_id
      where a.session_id = p_session_id
      group by a.entry_id
    ),
    archived_attempt_dyn as (
      select
        aa.log_id,
        count(*)::int as ans_count,
        coalesce(sum(coalesce(op.pts, 1)), 0)::int as pts,
        coalesce(sum(aa.response_ms), 0)::bigint as ms
      from archived_answers aa
      left join option_points op
        on op.question_id = aa.question_id and op.option_id = aa.option_id
      group by aa.log_id
    ),
    entry_archived_logs as (
      select
        e.id as entry_id,
        al.log_id,
        case
          when coalesce(aad.ans_count, 0) > 0 then aad.pts
          else al.stored_score
        end as pts,
        coalesce(nullif(al.stored_ms, 0), aad.ms, 0)::bigint as ms
      from public.session_entries e
      join archived_logs al
        on (al.detail_entry_id = e.id::text or al.actor_id = e.user_id)
      left join archived_attempt_dyn aad on aad.log_id = al.log_id
      where e.session_id = p_session_id
    ),
    entry_archived_counts as (
      select entry_id, count(*)::int as arch_count
      from entry_archived_logs
      group by entry_id
    ),
    candidates as (
      select entry_id, pts, ms, 1 as src_prio
      from entry_archived_logs
      where pts > 0
      union all
      select cas.entry_id, cas.pts, cas.ms, 2 as src_prio
      from current_attempt_scores cas
      where cas.ans_count > 0
      union all
      select
        e.id as entry_id,
        e.total_score as pts,
        coalesce(e.total_response_ms, 0)::bigint as ms,
        3 as src_prio
      from public.session_entries e
      left join current_attempt_scores cas on cas.entry_id = e.id
      left join entry_archived_counts eac on eac.entry_id = e.id
      where e.session_id = p_session_id
        and coalesce(cas.ans_count, 0) = 0
        and coalesce(eac.arch_count, 0) = 0
        and coalesce(e.total_score, 0) > 0
    ),
    best_per_entry as (
      select distinct on (c.entry_id)
        c.entry_id,
        c.pts as best_points,
        c.ms as best_ms
      from candidates c
      order by c.entry_id, c.pts desc, c.ms asc, c.src_prio asc
    ),
    scored_entries as (
      select
        e.id as entry_id,
        e.user_id,
        e.joined_at,
        b.best_points,
        b.best_ms,
        case when coalesce(cas.ans_count, 0) > 0 then cas.pts else b.best_points end as latest_points,
        case when coalesce(cas.ans_count, 0) > 0 then cas.ms else b.best_ms end as latest_ms,
        (
          coalesce(eac.arch_count, 0)
          + (case when coalesce(cas.ans_count, 0) > 0 then 1 else 0 end)
        )::int as attempts_count
      from public.session_entries e
      join best_per_entry b on b.entry_id = e.id
      left join current_attempt_scores cas on cas.entry_id = e.id
      left join entry_archived_counts eac on eac.entry_id = e.id
      where e.session_id = p_session_id
    ),
    ranked_entries as (
      select
        se.*,
        row_number() over (
          order by se.best_points desc, se.best_ms asc, se.joined_at asc, se.entry_id asc
        )::int as computed_rank
      from scored_entries se
    )
    select
      re.entry_id,
      re.user_id,
      re.best_points,
      re.best_ms,
      re.latest_points,
      re.latest_ms,
      re.attempts_count,
      re.computed_rank,
      coalesce((
        select (tier ->> 'amount')::numeric(14, 2)
        from jsonb_array_elements(v_prize_structure) as tier
        where re.computed_rank between (tier ->> 'rank_from')::int and (tier ->> 'rank_to')::int
        limit 1
      ), 0::numeric(14, 2)) as computed_prize
    from ranked_entries re;
  end if;

  select count(*)::int into v_total_players from tmp_lb_calc;

  -- Update scored entries
  update public.session_entries e
  set
    total_score = t.best_points,
    total_response_ms = t.best_ms,
    final_rank = t.computed_rank,
    prize_awarded = t.computed_prize
  from tmp_lb_calc t
  where e.id = t.entry_id;

  -- In latest_unique mode, clear entries whose answers were reset for a replay until they submit new picks
  if v_scoring_mode = 'latest_unique' then
    update public.session_entries e
    set
      total_score = null,
      total_response_ms = null,
      final_rank = null,
      prize_awarded = 0
    where e.session_id = p_session_id
      and not exists (select 1 from tmp_lb_calc t where t.entry_id = e.id);
  end if;

  delete from public.leaderboards l
  where l.session_id = p_session_id
    and not exists (select 1 from tmp_lb_calc t where t.user_id = l.user_id);

  insert into public.leaderboards (session_id, user_id, rank, points, response_ms, prize)
  select
    p_session_id,
    t.user_id,
    t.computed_rank,
    t.best_points,
    t.best_ms,
    t.computed_prize
  from tmp_lb_calc t
  on conflict (session_id, user_id) do update
  set
    rank = excluded.rank,
    points = excluded.points,
    response_ms = excluded.response_ms,
    prize = excluded.prize;

  if p_entry_id is not null then
    select jsonb_build_object(
      'entryId', t.entry_id,
      'userId', t.user_id,
      'rank', t.computed_rank,
      'points', t.best_points,
      'responseMs', t.best_ms,
      'prize', t.computed_prize,
      'latestPoints', t.latest_points,
      'latestResponseMs', t.latest_ms,
      'attemptsCount', t.attempts_count,
      'scoringMode', v_scoring_mode
    )
    into v_my_entry
    from tmp_lb_calc t
    where t.entry_id = p_entry_id;
  end if;

  return jsonb_build_object(
    'totalPlayers', v_total_players,
    'scoringMode', v_scoring_mode,
    'myEntry', v_my_entry
  );
end;
$$;

-- ========================================================= 3. Session Feedback Summary RPC
create or replace function public.get_session_feedback_summary(
  p_session_id uuid,
  p_user_id uuid default null,
  p_entry_id uuid default null
) returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_scoring_mode text := 'latest_unique';
  v_option_stats jsonb;
  v_total_entries int := 0;
  v_unique_players int := 0;
  v_archived_plays int := 0;
  v_total_answers_count bigint := 0;
  v_total_answers_ms bigint := 0;
  v_my_entry_record record;
  v_my_entry jsonb := null;
  v_my_picks jsonb := '[]'::jsonb;
begin
  if p_session_id is null then
    return jsonb_build_object(
      'optionStats', '[]'::jsonb,
      'totalPlays', 0,
      'uniquePlayers', 0,
      'totalGuesses', 0,
      'avgQuestionMs', 0,
      'scoringMode', 'latest_unique',
      'myEntry', null,
      'myPicks', '[]'::jsonb
    );
  end if;

  select coalesce(scoring_mode, 'latest_unique')
  into v_scoring_mode
  from public.game_sessions
  where id = p_session_id;

  v_scoring_mode := coalesce(v_scoring_mode, 'latest_unique');

  if v_scoring_mode = 'latest_unique' then
    -- 1 vote per player: aggregate strictly from `public.answers`
    with agg as (
      select
        a.option_id,
        count(*)::bigint as selection_count,
        coalesce(sum(a.response_ms::bigint), 0)::bigint as total_ms
      from public.answers a
      where a.session_id = p_session_id
      group by a.option_id
    )
    select
      coalesce(
        jsonb_agg(
          jsonb_build_object(
            'optionId', option_id,
            'selectionCount', selection_count,
            'totalMs', total_ms
          )
        ),
        '[]'::jsonb
      ),
      coalesce(sum(selection_count), 0)::bigint,
      coalesce(sum(total_ms), 0)::bigint
    into v_option_stats, v_total_answers_count, v_total_answers_ms
    from agg;
  else
    -- Legacy sessions (Seasons 1, 2, 2B): aggregate live answers + archived replay answers
    with archived_logs as (
      select
        al.id as log_id,
        case
          when jsonb_typeof(al.detail -> 'answers') = 'array' then al.detail -> 'answers'
          else '[]'::jsonb
        end as answers_json
      from public.audit_logs al
      where al.target_id = p_session_id::text
        and al.action = 'gameplay_attempt_archived'
    ),
    archived_answers as (
      select
        (elem ->> 'option_id')::uuid as option_id,
        greatest(0, coalesce((elem ->> 'response_ms')::bigint, 0)) as response_ms
      from archived_logs al
      cross join lateral jsonb_array_elements(al.answers_json) as elem
      where (elem ->> 'option_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    ),
    all_votes as (
      select a.option_id, a.response_ms::bigint as response_ms
      from public.answers a
      where a.session_id = p_session_id
      union all
      select aa.option_id, aa.response_ms
      from archived_answers aa
    ),
    agg as (
      select
        option_id,
        count(*)::bigint as selection_count,
        coalesce(sum(response_ms), 0)::bigint as total_ms
      from all_votes
      group by option_id
    )
    select
      coalesce(
        jsonb_agg(
          jsonb_build_object(
            'optionId', option_id,
            'selectionCount', selection_count,
            'totalMs', total_ms
          )
        ),
        '[]'::jsonb
      ),
      coalesce(sum(selection_count), 0)::bigint,
      coalesce(sum(total_ms), 0)::bigint
    into v_option_stats, v_total_answers_count, v_total_answers_ms
    from agg;
  end if;

  select
    count(*)::int,
    count(distinct user_id)::int
  into v_total_entries, v_unique_players
  from public.session_entries
  where session_id = p_session_id;

  select count(*)::int
  into v_archived_plays
  from public.audit_logs
  where target_id = p_session_id::text
    and action = 'gameplay_attempt_archived';

  if p_entry_id is not null or p_user_id is not null then
    select
      e.id,
      e.user_id,
      e.total_score,
      e.total_response_ms,
      e.final_rank,
      e.prize_awarded
    into v_my_entry_record
    from public.session_entries e
    where e.session_id = p_session_id
      and (
        (p_entry_id is not null and e.id = p_entry_id)
        or (p_user_id is not null and e.user_id = p_user_id)
      )
    order by (case when p_entry_id is not null and e.id = p_entry_id then 0 else 1 end) asc
    limit 1;

    if found then
      v_my_entry := jsonb_build_object(
        'id', v_my_entry_record.id,
        'user_id', v_my_entry_record.user_id,
        'total_score', v_my_entry_record.total_score,
        'total_response_ms', v_my_entry_record.total_response_ms,
        'final_rank', v_my_entry_record.final_rank,
        'prize_awarded', v_my_entry_record.prize_awarded
      );

      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'questionId', a.question_id,
            'optionId', a.option_id,
            'responseMs', a.response_ms
          )
        ),
        '[]'::jsonb
      )
      into v_my_picks
      from public.answers a
      where a.entry_id = v_my_entry_record.id;

      if v_scoring_mode = 'legacy_best_all_votes' and jsonb_array_length(v_my_picks) = 0 then
        select coalesce(
          (
            select jsonb_agg(
              jsonb_build_object(
                'questionId', elem ->> 'question_id',
                'optionId', elem ->> 'option_id',
                'responseMs', coalesce((elem ->> 'response_ms')::int, 0)
              )
            )
            from jsonb_array_elements(
              case
                when jsonb_typeof(al.detail -> 'answers') = 'array' then al.detail -> 'answers'
                else '[]'::jsonb
              end
            ) as elem
            where (elem ->> 'question_id') is not null
              and (elem ->> 'option_id') is not null
          ),
          '[]'::jsonb
        )
        into v_my_picks
        from public.audit_logs al
        where al.target_id = p_session_id::text
          and al.action = 'gameplay_attempt_archived'
          and (
            (al.detail ->> 'entry_id') = v_my_entry_record.id::text
            or al.actor_id = v_my_entry_record.user_id
          )
        order by al.created_at desc, al.id desc
        limit 1;

        v_my_picks := coalesce(v_my_picks, '[]'::jsonb);
      end if;
    end if;
  end if;

  return jsonb_build_object(
    'optionStats', coalesce(v_option_stats, '[]'::jsonb),
    'totalPlays', v_total_entries + v_archived_plays,
    'uniquePlayers', v_unique_players,
    'totalGuesses', v_total_answers_count,
    'avgQuestionMs',
      case
        when v_total_answers_count > 0 then round(v_total_answers_ms::numeric / v_total_answers_count::numeric)::int
        else 0
      end,
    'scoringMode', v_scoring_mode,
    'myEntry', v_my_entry,
    'myPicks', coalesce(v_my_picks, '[]'::jsonb)
  );
end;
$$;

revoke all on function public.get_session_guess_count(uuid) from public, anon, authenticated;
grant execute on function public.get_session_guess_count(uuid) to service_role;

revoke all on function public.recalculate_session_leaderboard(uuid, uuid) from public, anon, authenticated;
grant execute on function public.recalculate_session_leaderboard(uuid, uuid) to service_role;

revoke all on function public.get_session_feedback_summary(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.get_session_feedback_summary(uuid, uuid, uuid) to service_role;
