-- ============================================================================
-- Waylo Atomic Habit Completion and Streak Update Migration
-- File: supabase/migrations/002_atomic_habit_completion.sql
-- Notes:
--   - Replaces two-step habit_completions + habits.longest_streak writes
--     with a single atomic PostgreSQL transaction via set_habit_completion().
--   - Preserves daily, weekdays, and weekends schedule rules and existing
--     monotonic longest_streak semantics from script.js.
--   - Uses caller-supplied local calendar date (p_completed_date) without
--     UTC date shifting.
--   - SECURITY INVOKER + authenticated-only execution + existing RLS policies.
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.set_habit_completion(
  p_habit_id uuid,
  p_completed boolean,
  p_completed_date date DEFAULT CURRENT_DATE
)
RETURNS TABLE (
  habit_id uuid,
  completed boolean,
  completed_date date,
  current_streak integer,
  longest_streak integer,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_effective_date date := COALESCE(p_completed_date, CURRENT_DATE);
  v_habit public.habits%ROWTYPE;
  v_freq text;
  v_today_dow integer;
  v_today_scheduled boolean;
  v_today_completed boolean;
  v_anchor date := NULL;
  v_candidate date;
  v_candidate_dow integer;
  v_candidate_scheduled boolean;
  v_step integer;
  v_expected_date date;
  v_rec record;
  v_rec_dow integer;
  v_rec_scheduled boolean;
  v_current_streak integer := 0;
  v_history_longest integer := 0;
  v_run integer := 0;
  v_next_expected date := NULL;
  v_next_longest_streak integer := 0;
  v_updated_at timestamptz;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  IF p_habit_id IS NULL THEN
    RAISE EXCEPTION 'p_habit_id must not be null'
      USING ERRCODE = '22004';
  END IF;

  IF p_completed IS NULL THEN
    RAISE EXCEPTION 'p_completed must not be null'
      USING ERRCODE = '22004';
  END IF;

  -- Lock owning habit row first to verify ownership under RLS and serialize
  -- concurrent toggles for the same habit.
  SELECT h.*
  INTO v_habit
  FROM public.habits h
  WHERE h.id = p_habit_id
    AND h.user_id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Habit not found or not accessible'
      USING ERRCODE = 'P0002';
  END IF;

  IF p_completed THEN
    INSERT INTO public.habit_completions (
      user_id,
      habit_id,
      completed_date
    )
    VALUES (
      v_uid,
      v_habit.id,
      v_effective_date
    )
    ON CONFLICT ON CONSTRAINT habit_completions_habit_date_key DO NOTHING;
  ELSE
    DELETE FROM public.habit_completions hc
    WHERE hc.habit_id = v_habit.id
      AND hc.user_id = v_uid
      AND hc.completed_date = v_effective_date;
  END IF;

  v_freq := lower(COALESCE(v_habit.frequency, 'daily'));

  -- Determine whether v_effective_date is scheduled (DOW: 0=Sun .. 6=Sat).
  v_today_dow := EXTRACT(DOW FROM v_effective_date::timestamp)::integer;
  v_today_scheduled := CASE
    WHEN v_freq = 'weekdays' THEN (v_today_dow BETWEEN 1 AND 5)
    WHEN v_freq = 'weekends' THEN (v_today_dow IN (0, 6))
    ELSE true
  END;

  SELECT EXISTS (
    SELECT 1
    FROM public.habit_completions hc
    WHERE hc.habit_id = v_habit.id
      AND hc.user_id = v_uid
      AND hc.completed_date = v_effective_date
  ) INTO v_today_completed;

  -- Match calculateHabitStreak(habit, referenceDate):
  --   * Scheduled & completed on v_effective_date -> anchor at v_effective_date.
  --   * Incomplete or unscheduled rest day -> anchor at previous scheduled day
  --     if that previous scheduled day was completed; otherwise streak is 0.
  IF v_today_scheduled AND v_today_completed THEN
    v_anchor := v_effective_date;
  ELSE
    FOR v_step IN 1..7 LOOP
      v_candidate := v_effective_date - v_step;
      v_candidate_dow := EXTRACT(DOW FROM v_candidate::timestamp)::integer;
      v_candidate_scheduled := CASE
        WHEN v_freq = 'weekdays' THEN (v_candidate_dow BETWEEN 1 AND 5)
        WHEN v_freq = 'weekends' THEN (v_candidate_dow IN (0, 6))
        ELSE true
      END;
      IF v_candidate_scheduled THEN
        IF EXISTS (
          SELECT 1
          FROM public.habit_completions hc
          WHERE hc.habit_id = v_habit.id
            AND hc.user_id = v_uid
            AND hc.completed_date = v_candidate
        ) THEN
          v_anchor := v_candidate;
        END IF;
        EXIT;
      END IF;
    END LOOP;
  END IF;

  IF v_anchor IS NOT NULL THEN
    v_expected_date := v_anchor;
    FOR v_rec IN
      SELECT hc.completed_date AS comp_date
      FROM public.habit_completions hc
      WHERE hc.habit_id = v_habit.id
        AND hc.user_id = v_uid
        AND hc.completed_date <= v_anchor
      ORDER BY hc.completed_date DESC
    LOOP
      v_rec_dow := EXTRACT(DOW FROM v_rec.comp_date::timestamp)::integer;
      v_rec_scheduled := CASE
        WHEN v_freq = 'weekdays' THEN (v_rec_dow BETWEEN 1 AND 5)
        WHEN v_freq = 'weekends' THEN (v_rec_dow IN (0, 6))
        ELSE true
      END;

      IF NOT v_rec_scheduled THEN
        CONTINUE;
      END IF;

      IF v_rec.comp_date = v_expected_date THEN
        v_current_streak := v_current_streak + 1;
        -- Advance expected date backward to previous scheduled day.
        FOR v_step IN 1..7 LOOP
          v_candidate := v_rec.comp_date - v_step;
          v_candidate_dow := EXTRACT(DOW FROM v_candidate::timestamp)::integer;
          v_candidate_scheduled := CASE
            WHEN v_freq = 'weekdays' THEN (v_candidate_dow BETWEEN 1 AND 5)
            WHEN v_freq = 'weekends' THEN (v_candidate_dow IN (0, 6))
            ELSE true
          END;
          IF v_candidate_scheduled THEN
            v_expected_date := v_candidate;
            EXIT;
          END IF;
        END LOOP;
      ELSE
        EXIT;
      END IF;
    END LOOP;
  END IF;

  -- Match calculateLongestStreak(habit): longest consecutive run of scheduled
  -- completions across all persisted completion history, preserving existing
  -- monotonic habits.longest_streak floor.
  FOR v_rec IN
    SELECT hc.completed_date AS comp_date
    FROM public.habit_completions hc
    WHERE hc.habit_id = v_habit.id
      AND hc.user_id = v_uid
    ORDER BY hc.completed_date ASC
  LOOP
    v_rec_dow := EXTRACT(DOW FROM v_rec.comp_date::timestamp)::integer;
    v_rec_scheduled := CASE
      WHEN v_freq = 'weekdays' THEN (v_rec_dow BETWEEN 1 AND 5)
      WHEN v_freq = 'weekends' THEN (v_rec_dow IN (0, 6))
      ELSE true
    END;

    IF NOT v_rec_scheduled THEN
      CONTINUE;
    END IF;

    IF v_next_expected IS NOT NULL AND v_rec.comp_date = v_next_expected THEN
      v_run := v_run + 1;
    ELSE
      v_run := 1;
    END IF;

    v_history_longest := GREATEST(v_history_longest, v_run);

    FOR v_step IN 1..7 LOOP
      v_candidate := v_rec.comp_date + v_step;
      v_candidate_dow := EXTRACT(DOW FROM v_candidate::timestamp)::integer;
      v_candidate_scheduled := CASE
        WHEN v_freq = 'weekdays' THEN (v_candidate_dow BETWEEN 1 AND 5)
        WHEN v_freq = 'weekends' THEN (v_candidate_dow IN (0, 6))
        ELSE true
      END;
      IF v_candidate_scheduled THEN
        v_next_expected := v_candidate;
        EXIT;
      END IF;
    END LOOP;
  END LOOP;

  v_next_longest_streak := GREATEST(
    COALESCE(v_habit.longest_streak, 0),
    v_current_streak,
    v_history_longest
  );

  IF v_next_longest_streak IS DISTINCT FROM v_habit.longest_streak THEN
    UPDATE public.habits h
    SET longest_streak = v_next_longest_streak
    WHERE h.id = v_habit.id
      AND h.user_id = v_uid
    RETURNING h.updated_at INTO v_updated_at;
  ELSE
    v_updated_at := v_habit.updated_at;
  END IF;

  RETURN QUERY
  SELECT
    v_habit.id,
    p_completed,
    v_effective_date,
    v_current_streak,
    v_next_longest_streak,
    v_updated_at;
END;
$$;

REVOKE ALL ON FUNCTION public.set_habit_completion(uuid, boolean, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_habit_completion(uuid, boolean, date) TO authenticated;

COMMIT;
