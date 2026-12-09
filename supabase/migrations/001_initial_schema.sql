-- ============================================================================
-- Waylo Initial Supabase PostgreSQL Schema Migration
-- File: supabase/migrations/001_initial_schema.sql
-- Notes:
--   - Preserves local calendar dates (DATE columns) without UTC shifting.
--   - AI personalization remains disabled by default (false).
--   - Avoids storing raw trusted HTML in ai_messages; clients must format from
--     escaped plain text / structured JSON metadata (or sanitize strictly).
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Shared Helper Functions (immutable search_path for Supabase security)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_user_id_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'user_id cannot be changed once created'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_same_user_ownership()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  parent_user_id uuid;
BEGIN
  IF TG_TABLE_NAME = 'user_settings' THEN
    IF NEW.active_journey_id IS NOT NULL THEN
      SELECT j.user_id INTO parent_user_id
      FROM public.journeys j
      WHERE j.id = NEW.active_journey_id;

      IF parent_user_id IS NULL OR parent_user_id <> NEW.user_id THEN
        RAISE EXCEPTION 'active_journey_id must belong to the same user'
          USING ERRCODE = '23503';
      END IF;
    END IF;

  ELSIF TG_TABLE_NAME = 'tasks' THEN
    IF NEW.journey_id IS NOT NULL THEN
      SELECT j.user_id INTO parent_user_id
      FROM public.journeys j
      WHERE j.id = NEW.journey_id;

      IF parent_user_id IS NULL OR parent_user_id <> NEW.user_id THEN
        RAISE EXCEPTION 'journey_id must belong to the same user'
          USING ERRCODE = '23503';
      END IF;
    END IF;

  ELSIF TG_TABLE_NAME = 'task_completions' THEN
    IF NEW.task_id IS NOT NULL THEN
      SELECT t.user_id INTO parent_user_id
      FROM public.tasks t
      WHERE t.id = NEW.task_id;

      IF parent_user_id IS NULL OR parent_user_id <> NEW.user_id THEN
        RAISE EXCEPTION 'task_id must belong to the same user'
          USING ERRCODE = '23503';
      END IF;
    END IF;

  ELSIF TG_TABLE_NAME = 'habit_completions' THEN
    SELECT h.user_id INTO parent_user_id
    FROM public.habits h
    WHERE h.id = NEW.habit_id;

    IF parent_user_id IS NULL OR parent_user_id <> NEW.user_id THEN
      RAISE EXCEPTION 'habit_id must belong to the same user'
        USING ERRCODE = '23503';
    END IF;

  ELSIF TG_TABLE_NAME = 'ai_messages' THEN
    SELECT c.user_id INTO parent_user_id
    FROM public.ai_conversations c
    WHERE c.id = NEW.conversation_id;

    IF parent_user_id IS NULL OR parent_user_id <> NEW.user_id THEN
      RAISE EXCEPTION 'conversation_id must belong to the same user'
        USING ERRCODE = '23503';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Application Tables (12 tables)
-- ----------------------------------------------------------------------------

-- 2.1 User Profiles (replaces unstuck_user_name, waylo_user_avatar_v1)
CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text CHECK (display_name IS NULL OR char_length(display_name) <= 120),
  avatar_path text CHECK (avatar_path IS NULL OR char_length(avatar_path) <= 512),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.2 Journeys (replaces unstuck_journeys_v1)
CREATE TABLE public.journeys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id text CHECK (client_id IS NULL OR char_length(trim(client_id)) > 0),
  title text NOT NULL CHECK (char_length(trim(title)) > 0),
  is_collapsed boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT journeys_user_client_id_key UNIQUE (user_id, client_id)
);

-- 2.3 User Settings (replaces active_journey_id, quick_tasks_collapsed, ai_personalization_enabled)
CREATE TABLE public.user_settings (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  active_journey_id uuid REFERENCES public.journeys(id) ON DELETE SET NULL,
  quick_tasks_collapsed boolean NOT NULL DEFAULT false,
  ai_personalization_enabled boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.4 Tasks & Journey Steps (replaces unstuck_tasks_v1; journey_id NULL = quick task)
CREATE TABLE public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id text CHECK (client_id IS NULL OR char_length(trim(client_id)) > 0),
  journey_id uuid REFERENCES public.journeys(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) > 0),
  category text NOT NULL DEFAULT 'productivity',
  scheduled_time_label text NOT NULL DEFAULT 'Anytime',
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
  deadline date,
  deadline_time time,
  duration_minutes integer CHECK (duration_minutes IS NULL OR (duration_minutes >= 0 AND duration_minutes <= 1440)),
  completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  completed_date date,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tasks_user_client_id_key UNIQUE (user_id, client_id)
);

-- 2.5 Historical Task Completions (replaces ANALYTICS.taskCompletions)
CREATE TABLE public.task_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_id uuid REFERENCES public.tasks(id) ON DELETE SET NULL,
  client_task_id text CHECK (client_task_id IS NULL OR char_length(trim(client_task_id)) > 0),
  title_snapshot text NOT NULL CHECK (char_length(trim(title_snapshot)) > 0),
  completed_date date NOT NULL,
  completed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT task_completions_user_task_id_key UNIQUE (user_id, task_id),
  CONSTRAINT task_completions_user_client_task_id_key UNIQUE (user_id, client_task_id)
);

-- 2.6 Habits (replaces unstuck_habits_v1 metadata)
CREATE TABLE public.habits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id text CHECK (client_id IS NULL OR char_length(trim(client_id)) > 0),
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  category text NOT NULL DEFAULT 'wellness',
  frequency text NOT NULL DEFAULT 'daily' CHECK (frequency IN ('daily', 'weekdays', 'weekends')),
  longest_streak integer NOT NULL DEFAULT 0 CHECK (longest_streak >= 0),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT habits_user_client_id_key UNIQUE (user_id, client_id)
);

-- 2.7 Habit Completions (normalizes habits[].completionHistory local YYYY-MM-DD dates)
CREATE TABLE public.habit_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  habit_id uuid NOT NULL REFERENCES public.habits(id) ON DELETE CASCADE,
  completed_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT habit_completions_habit_date_key UNIQUE (habit_id, completed_date)
);

-- 2.8 Focus Sessions (replaces ANALYTICS.focusSessions with stable client_id for idempotent migration)
CREATE TABLE public.focus_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id text CHECK (client_id IS NULL OR char_length(trim(client_id)) > 0),
  session_date date NOT NULL,
  minutes integer NOT NULL CHECK (minutes > 0 AND minutes <= 1440),
  mode text CHECK (mode IS NULL OR mode IN ('pomodoro', 'deepwork', 'custom')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT focus_sessions_user_client_id_key UNIQUE (user_id, client_id)
);

-- 2.9 AI Conversations (replaces waylo_ai_conversations_v1 threads)
CREATE TABLE public.ai_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id text CHECK (client_id IS NULL OR char_length(trim(client_id)) > 0),
  title text NOT NULL DEFAULT 'New Conversation',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ai_conversations_user_client_id_key UNIQUE (user_id, client_id)
);

-- 2.10 AI Messages (stores canonical plain text + structured metadata JSONB; no trusted HTML)
CREATE TABLE public.ai_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  client_msg_id text CHECK (client_msg_id IS NULL OR char_length(trim(client_msg_id)) > 0),
  sender text NOT NULL CHECK (sender IN ('user', 'bot')),
  content_text text NOT NULL DEFAULT '',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  message_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ai_messages_conv_client_msg_id_key UNIQUE (conversation_id, client_msg_id)
);

-- 2.11 Notifications (replaces waylo_notifications_v1)
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  dedup_key text NOT NULL,
  type text NOT NULL CHECK (type IN ('task_due', 'task_overdue', 'journey_complete', 'habit_reminder', 'habit_streak')),
  title text NOT NULL,
  message text NOT NULL,
  read boolean NOT NULL DEFAULT false,
  target_client_id text,
  target_section text CHECK (target_section IS NULL OR target_section IN ('tasksCard', 'journeysSection', 'habitsCard')),
  icon text,
  color_class text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT notifications_user_dedup_key_key UNIQUE (user_id, dedup_key)
);

-- 2.12 Dismissed Notifications (replaces waylo_dismissed_notifs_v1)
CREATE TABLE public.dismissed_notifications (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  dedup_key text NOT NULL,
  dismissed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, dedup_key)
);

-- ----------------------------------------------------------------------------
-- 3. Indexes
-- ----------------------------------------------------------------------------

CREATE INDEX idx_journeys_user_order
  ON public.journeys (user_id, sort_order, created_at);

CREATE INDEX idx_user_settings_active_journey
  ON public.user_settings (active_journey_id)
  WHERE active_journey_id IS NOT NULL;

CREATE INDEX idx_tasks_user_journey_order
  ON public.tasks (user_id, journey_id, sort_order, created_at);

CREATE INDEX idx_tasks_user_completed_date
  ON public.tasks (user_id, completed_date)
  WHERE completed_date IS NOT NULL;

CREATE INDEX idx_tasks_user_deadline
  ON public.tasks (user_id, deadline)
  WHERE deadline IS NOT NULL;

CREATE INDEX idx_task_completions_user_date
  ON public.task_completions (user_id, completed_date);

CREATE INDEX idx_task_completions_task_id
  ON public.task_completions (task_id)
  WHERE task_id IS NOT NULL;

CREATE INDEX idx_habits_user_order
  ON public.habits (user_id, sort_order, created_at);

CREATE INDEX idx_habit_completions_user_date
  ON public.habit_completions (user_id, completed_date);

CREATE INDEX idx_focus_sessions_user_date
  ON public.focus_sessions (user_id, session_date);

CREATE INDEX idx_ai_conversations_user_updated
  ON public.ai_conversations (user_id, updated_at DESC);

CREATE INDEX idx_ai_messages_conv_order
  ON public.ai_messages (conversation_id, created_at, message_order);

CREATE INDEX idx_ai_messages_user_id
  ON public.ai_messages (user_id);

CREATE INDEX idx_notifications_user_created
  ON public.notifications (user_id, created_at DESC);

CREATE INDEX idx_notifications_user_unread
  ON public.notifications (user_id, read)
  WHERE read = false;

-- ----------------------------------------------------------------------------
-- 4. Triggers (updated_at maintenance & DB-level cross-table same-user checks)
-- ----------------------------------------------------------------------------

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_journeys_updated_at
  BEFORE UPDATE ON public.journeys
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_user_settings_updated_at
  BEFORE UPDATE ON public.user_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_tasks_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_habits_updated_at
  BEFORE UPDATE ON public.habits
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_ai_conversations_updated_at
  BEFORE UPDATE ON public.ai_conversations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_user_settings_same_user
  BEFORE INSERT OR UPDATE ON public.user_settings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_user_ownership();

CREATE TRIGGER trg_tasks_same_user
  BEFORE INSERT OR UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_user_ownership();

CREATE TRIGGER trg_task_completions_same_user
  BEFORE INSERT OR UPDATE ON public.task_completions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_user_ownership();

CREATE TRIGGER trg_habit_completions_same_user
  BEFORE INSERT OR UPDATE ON public.habit_completions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_user_ownership();

CREATE TRIGGER trg_ai_messages_same_user
  BEFORE INSERT OR UPDATE ON public.ai_messages
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_user_ownership();

-- Prevent user_id reassignment on all user-owned tables
CREATE TRIGGER trg_profiles_immutable_user_id
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_user_id_change();

CREATE TRIGGER trg_journeys_immutable_user_id
  BEFORE UPDATE ON public.journeys
  FOR EACH ROW EXECUTE FUNCTION public.prevent_user_id_change();

CREATE TRIGGER trg_user_settings_immutable_user_id
  BEFORE UPDATE ON public.user_settings
  FOR EACH ROW EXECUTE FUNCTION public.prevent_user_id_change();

CREATE TRIGGER trg_tasks_immutable_user_id
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.prevent_user_id_change();

CREATE TRIGGER trg_task_completions_immutable_user_id
  BEFORE UPDATE ON public.task_completions
  FOR EACH ROW EXECUTE FUNCTION public.prevent_user_id_change();

CREATE TRIGGER trg_habits_immutable_user_id
  BEFORE UPDATE ON public.habits
  FOR EACH ROW EXECUTE FUNCTION public.prevent_user_id_change();

CREATE TRIGGER trg_habit_completions_immutable_user_id
  BEFORE UPDATE ON public.habit_completions
  FOR EACH ROW EXECUTE FUNCTION public.prevent_user_id_change();

CREATE TRIGGER trg_focus_sessions_immutable_user_id
  BEFORE UPDATE ON public.focus_sessions
  FOR EACH ROW EXECUTE FUNCTION public.prevent_user_id_change();

CREATE TRIGGER trg_ai_conversations_immutable_user_id
  BEFORE UPDATE ON public.ai_conversations
  FOR EACH ROW EXECUTE FUNCTION public.prevent_user_id_change();

CREATE TRIGGER trg_ai_messages_immutable_user_id
  BEFORE UPDATE ON public.ai_messages
  FOR EACH ROW EXECUTE FUNCTION public.prevent_user_id_change();

CREATE TRIGGER trg_notifications_immutable_user_id
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.prevent_user_id_change();

CREATE TRIGGER trg_dismissed_notifications_immutable_user_id
  BEFORE UPDATE ON public.dismissed_notifications
  FOR EACH ROW EXECUTE FUNCTION public.prevent_user_id_change();

-- ----------------------------------------------------------------------------
-- 5. Row Level Security (RLS) & Privileges
-- ----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journeys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habit_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.focus_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dismissed_notifications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON
  public.profiles,
  public.journeys,
  public.user_settings,
  public.tasks,
  public.task_completions,
  public.habits,
  public.habit_completions,
  public.focus_sessions,
  public.ai_conversations,
  public.ai_messages,
  public.notifications,
  public.dismissed_notifications
FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.profiles,
  public.journeys,
  public.user_settings,
  public.tasks,
  public.task_completions,
  public.habits,
  public.habit_completions,
  public.focus_sessions,
  public.ai_conversations,
  public.ai_messages,
  public.notifications,
  public.dismissed_notifications
TO authenticated;

-- profiles
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY profiles_delete_own ON public.profiles
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- journeys
CREATE POLICY journeys_select_own ON public.journeys
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY journeys_insert_own ON public.journeys
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY journeys_update_own ON public.journeys
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY journeys_delete_own ON public.journeys
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- user_settings (verifies active_journey_id belongs to same user)
CREATE POLICY user_settings_select_own ON public.user_settings
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY user_settings_insert_own ON public.user_settings
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND (
      active_journey_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.journeys j
        WHERE j.id = active_journey_id
          AND j.user_id = (SELECT auth.uid())
      )
    )
  );
CREATE POLICY user_settings_update_own ON public.user_settings
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND (
      active_journey_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.journeys j
        WHERE j.id = active_journey_id
          AND j.user_id = (SELECT auth.uid())
      )
    )
  );
CREATE POLICY user_settings_delete_own ON public.user_settings
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- tasks (verifies journey_id belongs to same user)
CREATE POLICY tasks_select_own ON public.tasks
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY tasks_insert_own ON public.tasks
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND (
      journey_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.journeys j
        WHERE j.id = journey_id
          AND j.user_id = (SELECT auth.uid())
      )
    )
  );
CREATE POLICY tasks_update_own ON public.tasks
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND (
      journey_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.journeys j
        WHERE j.id = journey_id
          AND j.user_id = (SELECT auth.uid())
      )
    )
  );
CREATE POLICY tasks_delete_own ON public.tasks
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- task_completions (verifies task_id belongs to same user when non-null)
CREATE POLICY task_completions_select_own ON public.task_completions
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY task_completions_insert_own ON public.task_completions
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND (
      task_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.tasks t
        WHERE t.id = task_id
          AND t.user_id = (SELECT auth.uid())
      )
    )
  );
CREATE POLICY task_completions_update_own ON public.task_completions
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND (
      task_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.tasks t
        WHERE t.id = task_id
          AND t.user_id = (SELECT auth.uid())
      )
    )
  );
CREATE POLICY task_completions_delete_own ON public.task_completions
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- habits
CREATE POLICY habits_select_own ON public.habits
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY habits_insert_own ON public.habits
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY habits_update_own ON public.habits
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY habits_delete_own ON public.habits
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- habit_completions (verifies habit_id belongs to same user)
CREATE POLICY habit_completions_select_own ON public.habit_completions
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY habit_completions_insert_own ON public.habit_completions
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.habits h
      WHERE h.id = habit_id
        AND h.user_id = (SELECT auth.uid())
    )
  );
CREATE POLICY habit_completions_update_own ON public.habit_completions
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.habits h
      WHERE h.id = habit_id
        AND h.user_id = (SELECT auth.uid())
    )
  );
CREATE POLICY habit_completions_delete_own ON public.habit_completions
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- focus_sessions
CREATE POLICY focus_sessions_select_own ON public.focus_sessions
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY focus_sessions_insert_own ON public.focus_sessions
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY focus_sessions_update_own ON public.focus_sessions
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY focus_sessions_delete_own ON public.focus_sessions
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- ai_conversations
CREATE POLICY ai_conversations_select_own ON public.ai_conversations
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY ai_conversations_insert_own ON public.ai_conversations
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY ai_conversations_update_own ON public.ai_conversations
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY ai_conversations_delete_own ON public.ai_conversations
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- ai_messages (verifies conversation_id belongs to same user)
CREATE POLICY ai_messages_select_own ON public.ai_messages
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY ai_messages_insert_own ON public.ai_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.ai_conversations c
      WHERE c.id = conversation_id
        AND c.user_id = (SELECT auth.uid())
    )
  );
CREATE POLICY ai_messages_update_own ON public.ai_messages
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.ai_conversations c
      WHERE c.id = conversation_id
        AND c.user_id = (SELECT auth.uid())
    )
  );
CREATE POLICY ai_messages_delete_own ON public.ai_messages
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- notifications
CREATE POLICY notifications_select_own ON public.notifications
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY notifications_insert_own ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY notifications_update_own ON public.notifications
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY notifications_delete_own ON public.notifications
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- dismissed_notifications
CREATE POLICY dismissed_notifications_select_own ON public.dismissed_notifications
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY dismissed_notifications_insert_own ON public.dismissed_notifications
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY dismissed_notifications_update_own ON public.dismissed_notifications
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY dismissed_notifications_delete_own ON public.dismissed_notifications
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 6. Private Avatars Storage Bucket & Ownership Policies
-- ----------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  false,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY avatars_select_own ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY avatars_insert_own ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY avatars_update_own ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  )
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY avatars_delete_own ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

-- ----------------------------------------------------------------------------
-- 7. Atomic Task Completion RPC (tasks + task_completions in one transaction)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_task_completion(
  p_task_id uuid,
  p_completed boolean,
  p_completed_date date DEFAULT CURRENT_DATE
)
RETURNS public.tasks
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_effective_date date := COALESCE(p_completed_date, CURRENT_DATE);
  v_task public.tasks;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.tasks
  SET
    completed = p_completed,
    completed_at = CASE WHEN p_completed THEN now() ELSE NULL END,
    completed_date = CASE WHEN p_completed THEN v_effective_date ELSE NULL END
  WHERE id = p_task_id
    AND user_id = v_uid
  RETURNING * INTO v_task;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Task not found or not accessible'
      USING ERRCODE = 'P0002';
  END IF;

  IF p_completed THEN
    INSERT INTO public.task_completions (
      user_id,
      task_id,
      client_task_id,
      title_snapshot,
      completed_date,
      completed_at
    )
    VALUES (
      v_uid,
      v_task.id,
      v_task.client_id,
      v_task.title,
      v_effective_date,
      COALESCE(v_task.completed_at, now())
    )
    ON CONFLICT (user_id, task_id) DO UPDATE
      SET client_task_id = EXCLUDED.client_task_id,
          title_snapshot = EXCLUDED.title_snapshot,
          completed_date = EXCLUDED.completed_date,
          completed_at = EXCLUDED.completed_at;
  ELSE
    DELETE FROM public.task_completions
    WHERE user_id = v_uid
      AND task_id = v_task.id;
  END IF;

  RETURN v_task;
END;
$$;

REVOKE ALL ON FUNCTION public.set_task_completion(uuid, boolean, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_task_completion(uuid, boolean, date) TO authenticated;

COMMIT;
