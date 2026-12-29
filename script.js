/**



 * UNSTUCK — Productivity & Mountain Journey Application



 * Complete Functional Dashboard Controller



 * Vanilla JavaScript (ES6+) with localStorage persistence



 */







(function () {



  'use strict';







  // ==========================================================================



  // 1. Initial State, Storage & Date Utilities



  // ==========================================================================







  const STORAGE_KEYS = {



    TASKS: 'unstuck_tasks_v1',



    JOURNEYS: 'unstuck_journeys_v1',



    ACTIVE_JOURNEY_ID: 'unstuck_active_journey_id_v1',



    QUICK_TASKS_COLLAPSED: 'unstuck_quick_tasks_collapsed',



    HABITS: 'unstuck_habits_v1',



    FOCUS_TIME: 'unstuck_focus_time_seconds_v1',



    JOURNEY_STEP: 'unstuck_journey_step_v1',



    USER_NAME: 'unstuck_user_name',



    ANALYTICS: 'unstuck_analytics_v1',



    TIMER_STATE: 'unstuck_timer_state_v1',



    AI_CHAT: 'unstuck_ai_chat_v1',



    AI_CONVERSATIONS: 'waylo_ai_conversations_v1',



    NOTIFICATIONS: 'waylo_notifications_v1',



    DISMISSED_NOTIFS: 'waylo_dismissed_notifs_v1',



    USER_AVATAR: 'waylo_user_avatar_v1',

    AI_PERSONALIZATION_ENABLED: 'waylo_ai_personalization_v1'



  };







  /**



   * Centralized Date & Time Utility



   * Guarantees all calculations use the user's local timezone (NO UTC date shifting)



   */



  const DateUtils = {



    // Formats date into local 'YYYY-MM-DD'



    parseLocalDateString(str) {

      if (!str || typeof str !== 'string') return new Date();

      const parts = str.split('-').map(Number);

      return new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);

    },



    // Formats date into local 'YYYY-MM-DD'

    getLocalDateString(d = new Date()) {



      const year = d.getFullYear();



      const month = String(d.getMonth() + 1).padStart(2, '0');



      const day = String(d.getDate()).padStart(2, '0');



      return `${year}-${month}-${day}`;



    },







    // Formats header date, e.g. "Friday, 23 October 2026"



    formatHeaderDate(d = new Date()) {



      try {



        return d.toLocaleDateString('en-US', {



          weekday: 'long',



          day: 'numeric',



          month: 'long',



          year: 'numeric'



        });



      } catch (e) {



        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];



        const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];



        return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;



      }



    },







    // Dynamic greeting based on user's local hour



    getGreetingWord(d = new Date()) {



      const hour = d.getHours();



      if (hour >= 5 && hour < 12) return 'Good morning';



      if (hour >= 12 && hour < 17) return 'Good afternoon';



      if (hour >= 17 && hour < 21) return 'Good evening';



      return 'Good night';



    },







    // Returns local midnight Monday of the Monday–Sunday week containing baseDate
    getWeekStartMonday(baseDate = new Date()) {
      const src = (baseDate instanceof Date)
        ? baseDate
        : (typeof baseDate === 'string' ? this.parseLocalDateString(baseDate) : new Date());
      const d = new Date(src.getFullYear(), src.getMonth(), src.getDate());
      const diffToMonday = (d.getDay() + 6) % 7;
      return new Date(d.getFullYear(), d.getMonth(), d.getDate() - diffToMonday);
    },

    // Returns 7 days (Monday–Sunday) for the week at offset <= 0 relative to baseDate
    getWeekDaysByOffset(weekOffset = 0, baseDate = new Date()) {
      const safeOffset = Math.min(0, Math.trunc(Number(weekOffset) || 0));
      const currentMonday = this.getWeekStartMonday(baseDate);
      const monday = new Date(
        currentMonday.getFullYear(),
        currentMonday.getMonth(),
        currentMonday.getDate() + (safeOffset * 7)
      );
      const week = [];
      const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const fullNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      const todayStr = this.getLocalDateString(baseDate);

      for (let i = 0; i < 7; i++) {
        const curr = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
        const dateString = this.getLocalDateString(curr);
        week.push({
          name: dayNames[i],
          fullName: fullNames[i],
          date: curr,
          dateString: dateString,
          isToday: dateString === todayStr,
          dayOfMonth: curr.getDate(),
          monthName: curr.toLocaleString('en-US', { month: 'short' }),
          year: curr.getFullYear()
        });
      }
      return week;
    },

    // Formats a Monday–Sunday week range badge, including year on cross-year or past-year weeks
    formatWeekRangeLabel(weekDays, referenceYear = new Date().getFullYear()) {
      if (!Array.isArray(weekDays) || weekDays.length < 7) return '';
      const start = weekDays[0];
      const end = weekDays[6];
      const startYear = start.year || (start.date ? start.date.getFullYear() : referenceYear);
      const endYear = end.year || (end.date ? end.date.getFullYear() : referenceYear);
      if (startYear !== endYear) {
        return `${start.monthName} ${start.dayOfMonth}, ${startYear} – ${end.monthName} ${end.dayOfMonth}, ${endYear}`;
      }
      if (endYear !== referenceYear) {
        return `${start.monthName} ${start.dayOfMonth} – ${end.monthName} ${end.dayOfMonth}, ${endYear}`;
      }
      return `${start.monthName} ${start.dayOfMonth} – ${end.monthName} ${end.dayOfMonth}`;
    },

    // Returns week offset (<= 0) for a local YYYY-MM-DD date relative to baseDate's Monday
    getWeekOffsetForDate(dateStr, baseDate = new Date()) {
      if (!dateStr || typeof dateStr !== 'string') return 0;
      const targetMonday = this.getWeekStartMonday(this.parseLocalDateString(dateStr));
      const currentMonday = this.getWeekStartMonday(baseDate);
      const targetUtc = Date.UTC(targetMonday.getFullYear(), targetMonday.getMonth(), targetMonday.getDate());
      const currentUtc = Date.UTC(currentMonday.getFullYear(), currentMonday.getMonth(), currentMonday.getDate());
      return Math.min(0, Math.round((targetUtc - currentUtc) / (7 * 86400000)));
    },

    // Returns 7 days for the current Monday–Sunday week



    getCurrentWeekDays(baseDate = new Date()) {



      const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());



      const dayOfWeek = d.getDay(); // 0 is Sunday, 1 is Monday ...



      const diffToMonday = (dayOfWeek + 6) % 7; // Monday = 0, Sun = 6



      const monday = new Date(d);



      monday.setDate(d.getDate() - diffToMonday);







      const week = [];



      const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];



      const todayStr = this.getLocalDateString(baseDate);







      for (let i = 0; i < 7; i++) {



        const curr = new Date(monday);



        curr.setDate(monday.getDate() + i);



        const dateString = this.getLocalDateString(curr);



        week.push({

          name: dayNames[i],

          fullName: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][i],



          date: curr,



          dateString: dateString,



          isToday: dateString === todayStr,



          dayOfMonth: curr.getDate(),



          monthName: curr.toLocaleString('en-US', { month: 'short' })



        });



      }



      return week;

    },



    // Generates 12 most recent weeks (84 calendar days) ending on current week Sunday

    getLast12Weeks(baseDate = new Date()) {

      const todayStr = this.getLocalDateString(baseDate);

      const dayOfWeek = baseDate.getDay();

      const diffToMonday = (dayOfWeek + 6) % 7; // Monday = 0, Sunday = 6

      

      const currentMonday = new Date(baseDate);

      currentMonday.setDate(baseDate.getDate() - diffToMonday);



      // Start from Monday 11 weeks prior (total 12 weeks = 84 days)

      const startMonday = new Date(currentMonday);

      startMonday.setDate(currentMonday.getDate() - (11 * 7));



      const weeks = [];

      const allDays = [];

      const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];



      for (let w = 0; w < 12; w++) {

        const weekDays = [];

        for (let d = 0; d < 7; d++) {

          const curr = new Date(startMonday);

          curr.setDate(startMonday.getDate() + (w * 7) + d);

          const dateString = this.getLocalDateString(curr);

          const isToday = dateString === todayStr;

          const isFuture = dateString > todayStr;

          const dayObj = {

            date: curr,

            dateString: dateString,

            isToday: isToday,

            isFuture: isFuture,

            dayOfMonth: curr.getDate(),

            monthName: curr.toLocaleString('en-US', { month: 'short' }),

            dayName: dayNames[d],

            weekIndex: w,

            dayOfWeekIndex: d

          };

          weekDays.push(dayObj);

          allDays.push(dayObj);

        }

        weeks.push(weekDays);

      }



      return {

        weeks,

        allDays,

        startDate: allDays[0],

        endDate: allDays[allDays.length - 1]

      };

    }

  };







  // 15 Expanded Categories with Lucide icons and distinct styling classes



  // 12 Expanded Habit Categories with Distinct Lucide Icons & Accessible WCAG AA Colors
  const HABIT_CATEGORIES_LIST = [
    { id: 'wellness', name: 'Wellness', icon: 'sparkles', className: 'cat-wellness', themeClass: 'cat-wellness-theme', color: '#7E57C2', bg: '#EDE8F5' },
    { id: 'focus', name: 'Focus', icon: 'target', className: 'cat-focus', themeClass: 'cat-focus-theme', color: '#4338CA', bg: '#E0E7FF' },
    { id: 'health', name: 'Health', icon: 'heart', className: 'cat-health', themeClass: 'cat-health-theme', color: '#0F766E', bg: '#CCFBF1' },
    { id: 'learning', name: 'Learning', icon: 'book-open', className: 'cat-learning', themeClass: 'cat-learning-theme', color: '#B45309', bg: '#FEF3C7' },
    { id: 'fitness', name: 'Fitness', icon: 'dumbbell', className: 'cat-fitness', themeClass: 'cat-fitness-theme', color: '#C2410C', bg: '#FFEDD5' },
    { id: 'productivity', name: 'Productivity', icon: 'zap', className: 'cat-productivity', themeClass: 'cat-productivity-theme', color: '#0369A1', bg: '#E0F2FE' },
    { id: 'sleep', name: 'Sleep', icon: 'moon', className: 'cat-sleep', themeClass: 'cat-sleep-theme', color: '#3730A3', bg: '#E8EAF6' },
    { id: 'finance', name: 'Finance', icon: 'wallet', className: 'cat-finance', themeClass: 'cat-finance-theme', color: '#15803D', bg: '#DCFCE7' },
    { id: 'creativity', name: 'Creativity', icon: 'palette', className: 'cat-creativity', themeClass: 'cat-creativity-theme', color: '#BE185D', bg: '#FCE7F3' },
    { id: 'social', name: 'Social', icon: 'users', className: 'cat-social', themeClass: 'cat-social-theme', color: '#7E22CE', bg: '#F3E8FF' },
    { id: 'digital-balance', name: 'Digital Balance', icon: 'smartphone', className: 'cat-digital-balance', themeClass: 'cat-digital-balance-theme', color: '#334155', bg: '#E2E8F0' },
    { id: 'personal-growth', name: 'Personal Growth', icon: 'trending-up', className: 'cat-personal-growth', themeClass: 'cat-personal-growth-theme', color: '#047857', bg: '#ECFDF5' }
  ];

  const CATEGORIES = {
    // 12 Core Habit Categories
    wellness: { name: 'Wellness', icon: 'sparkles', className: 'cat-wellness', themeClass: 'cat-wellness-theme', color: '#7E57C2', bg: '#EDE8F5' },
    focus: { name: 'Focus', icon: 'target', className: 'cat-focus', themeClass: 'cat-focus-theme', color: '#4338CA', bg: '#E0E7FF' },
    health: { name: 'Health', icon: 'heart', className: 'cat-health', themeClass: 'cat-health-theme', color: '#0F766E', bg: '#CCFBF1' },
    learning: { name: 'Learning', icon: 'book-open', className: 'cat-learning', themeClass: 'cat-learning-theme', color: '#B45309', bg: '#FEF3C7' },
    fitness: { name: 'Fitness', icon: 'dumbbell', className: 'cat-fitness', themeClass: 'cat-fitness-theme', color: '#C2410C', bg: '#FFEDD5' },
    productivity: { name: 'Productivity', icon: 'zap', className: 'cat-productivity', themeClass: 'cat-productivity-theme', color: '#0369A1', bg: '#E0F2FE' },
    sleep: { name: 'Sleep', icon: 'moon', className: 'cat-sleep', themeClass: 'cat-sleep-theme', color: '#3730A3', bg: '#E8EAF6' },
    finance: { name: 'Finance', icon: 'wallet', className: 'cat-finance', themeClass: 'cat-finance-theme', color: '#15803D', bg: '#DCFCE7' },
    creativity: { name: 'Creativity', icon: 'palette', className: 'cat-creativity', themeClass: 'cat-creativity-theme', color: '#BE185D', bg: '#FCE7F3' },
    social: { name: 'Social', icon: 'users', className: 'cat-social', themeClass: 'cat-social-theme', color: '#7E22CE', bg: '#F3E8FF' },
    'digital-balance': { name: 'Digital Balance', icon: 'smartphone', className: 'cat-digital-balance', themeClass: 'cat-digital-balance-theme', color: '#334155', bg: '#E2E8F0' },
    'personal-growth': { name: 'Personal Growth', icon: 'trending-up', className: 'cat-personal-growth', themeClass: 'cat-personal-growth-theme', color: '#047857', bg: '#ECFDF5' },

    // Aliases and Legacy Categories
    creative: { name: 'Creativity', icon: 'palette', className: 'cat-creativity', themeClass: 'cat-creativity-theme', color: '#BE185D', bg: '#FCE7F3' },
    'digital_balance': { name: 'Digital Balance', icon: 'smartphone', className: 'cat-digital-balance', themeClass: 'cat-digital-balance-theme', color: '#334155', bg: '#E2E8F0' },
    'personal_growth': { name: 'Personal Growth', icon: 'trending-up', className: 'cat-personal-growth', themeClass: 'cat-personal-growth-theme', color: '#047857', bg: '#ECFDF5' },
    study: { name: 'Study', icon: 'graduation-cap', className: 'cat-study', themeClass: 'cat-learning-theme', color: '#B45309', bg: '#FEF3C7' },
    work: { name: 'Work', icon: 'briefcase', className: 'cat-work', themeClass: 'cat-productivity-theme', color: '#0369A1', bg: '#E0F2FE' },
    coding: { name: 'Coding', icon: 'code', className: 'cat-coding', themeClass: 'cat-productivity-theme', color: '#0369A1', bg: '#E0F2FE' },
    reading: { name: 'Reading', icon: 'book-open', className: 'cat-reading', themeClass: 'cat-learning-theme', color: '#B45309', bg: '#FEF3C7' },
    planning: { name: 'Planning', icon: 'compass', className: 'cat-planning', themeClass: 'cat-productivity-theme', color: '#0369A1', bg: '#E0F2FE' },
    'self-care': { name: 'Self-Care', icon: 'sparkles', className: 'cat-self-care', themeClass: 'cat-wellness-theme', color: '#7E57C2', bg: '#EDE8F5' },
    personal: { name: 'Personal', icon: 'user', className: 'cat-personal', themeClass: 'cat-personal-growth-theme', color: '#047857', bg: '#ECFDF5' },
    household: { name: 'Household', icon: 'home', className: 'cat-household', themeClass: 'cat-wellness-theme', color: '#7E57C2', bg: '#EDE8F5' },
    other: { name: 'Other', icon: 'tag', className: 'cat-other', themeClass: 'cat-wellness-theme', color: '#66758A', bg: '#F1F5F9' }
  };







  // Migration helper: migrates legacy category 'code' to 'coding'



  function normalizeCategory(cat) {
    if (!cat) return 'wellness';
    const raw = String(cat).toLowerCase().trim();
    const cleaned = raw.replace(/[_\s]+/g, '-');
    if (cleaned === 'code' || cleaned === 'coding' || cleaned === 'work') return 'productivity';
    if (cleaned === 'study' || cleaned === 'reading') return 'learning';
    if (cleaned === 'exercise' || cleaned === 'workout' || cleaned === 'gym') return 'fitness';
    if (cleaned === 'creative') return 'creativity';
    if (cleaned === 'self-care' || cleaned === 'mindfulness' || cleaned === 'meditation') return 'wellness';
    if (cleaned === 'rest' || cleaned === 'bedtime') return 'sleep';
    if (CATEGORIES[cleaned]) return cleaned;
    if (CATEGORIES[raw]) return raw;
    return 'wellness';
  }







  // Seed tasks



  const DEFAULT_TASKS = [



    { id: 'task-1', title: 'Gym workout', category: 'fitness', time: '8:00 AM', priority: 'medium', completed: true, completedAt: '2026-10-23T08:30:00' },



    { id: 'task-2', title: 'Edit podcast teaser', category: 'work', time: '10:30 AM', priority: 'high', completed: true, completedAt: '2026-10-23T11:00:00' },



    { id: 'task-3', title: 'DSA algorithm practice', category: 'coding', time: '1:00 PM', priority: 'high', completed: false },



    { id: 'task-4', title: 'Read 20 pages', category: 'reading', time: '6:00 PM', priority: 'low', completed: false },



    { id: 'task-5', title: 'Plan tomorrow', category: 'planning', time: '9:00 PM', priority: 'medium', completed: false }



  ];







  // Seed habits with persistent local-date history



  const todayDateString = DateUtils.getLocalDateString();



  const DEFAULT_HABITS = [



    { id: 'habit-1', name: 'Workout', category: 'fitness', frequency: 'daily', completionHistory: [todayDateString] },



    { id: 'habit-2', name: 'Read 15 mins', category: 'reading', frequency: 'daily', completionHistory: [] },



    { id: 'habit-3', name: 'No Junk Food', category: 'health', frequency: 'daily', completionHistory: [todayDateString] },



    { id: 'habit-4', name: 'Sleep 8+ hours', category: 'self-care', frequency: 'daily', completionHistory: [] },



    { id: 'habit-5', name: 'Drink 2L Water', category: 'health', frequency: 'daily', completionHistory: [todayDateString] }



  ];







  // Curated 32 Daily Motivational Quotes (verified authors & Unstuck credits)



  const QUOTES = [



    { text: 'Discipline today builds the freedom you want tomorrow.', author: 'Marcus Aurelius' },



    { text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.', author: 'Will Durant' },



    { text: 'Small disciplines repeated with consistency every day lead to great achievements.', author: 'John C. Maxwell' },



    { text: 'Action is the foundational key to all success.', author: 'Pablo Picasso' },



    { text: 'You do not rise to the level of your goals. You fall to the level of your systems.', author: 'James Clear' },



    { text: 'The secret of getting ahead is getting started.', author: 'Mark Twain' },



    { text: 'Focus is a muscle. The more you protect your attention, the stronger it becomes.', author: 'Cal Newport' },



    { text: 'It does not matter how slowly you go as long as you do not stop.', author: 'Confucius' },



    { text: 'Success is the sum of small efforts, repeated day in and day out.', author: 'Robert Collier' },



    { text: 'Start where you are. Use what you have. Do what you can.', author: 'Arthur Ashe' },



    { text: 'A year from now you may wish you had started today.', author: 'Karen Lamb' },



    { text: 'Simplicity boils down to two steps: Identify the essential. Eliminate the rest.', author: 'Leo Babauta' },



    { text: 'Energy flows where attention goes.', author: 'Tony Robbins' },



    { text: 'Amateurs sit and wait for inspiration, the rest of us just get up and go to work.', author: 'Stephen King' },



    { text: 'The best time to plant a tree was 20 years ago. The second best time is now.', author: 'Chinese Proverb' },



    { text: 'Do what you can, with what you have, where you are.', author: 'Theodore Roosevelt' },



    { text: 'Motivation gets you started. Habit is what keeps you going.', author: 'Jim Ryun' },



    { text: 'Great things are done by a series of small things brought together.', author: 'Vincent van Gogh' },



    { text: 'Patience and persistence have a magical effect before which difficulties disappear.', author: 'John Quincy Adams' },



    { text: "You don't have to be extreme, just consistent.", author: 'Unstuck' },



    { text: 'Peace of mind arrives the moment you turn intentions into quiet action.', author: 'Unstuck' },



    { text: 'Every task completed is a step higher on the mountain.', author: 'Unstuck' },



    { text: 'Courage is not the absence of fear, but the triumph over it.', author: 'Nelson Mandela' },



    { text: 'The obstacle in the path becomes the path.', author: 'Ryan Holiday' },



    { text: 'Rest when you are weary. Refresh and renew yourself, then get back to work.', author: 'Ralph Marston' },



    { text: 'Clarity comes from engagement, not thought.', author: 'Marie Forleo' },



    { text: 'One small positive thought in the morning can change your whole day.', author: 'Dalai Lama' },



    { text: "Don't count the days, make the days count.", author: 'Muhammad Ali' },



    { text: 'Focus on being productive instead of busy.', author: 'Tim Ferriss' },



    { text: 'The secret of your future is hidden in your daily routine.', author: 'Mike Murdock' },



    { text: 'Little by little, one travels far.', author: 'J.R.R. Tolkien' },



    { text: 'Focus on the step in front of you, not the whole mountain.', author: 'Unstuck' }



  ];







  // Six Journey Milestones (Clarity, Plan, Build, Improve, Stay Consistent, Summit)



  const MILESTONES_DATA = [



    { id: 1, name: 'Clarity', subtitle: 'Step 1 • Basecamp', desc: 'Define your priorities and eliminate what does not serve your focus.', threshold: 0.18, status: 'Completed' },



    { id: 2, name: 'Plan', subtitle: 'Step 2 • The Trailhead', desc: 'Structure your day into clear, bite-sized tasks.', threshold: 0.36, status: 'Completed' },



    { id: 3, name: 'Build', subtitle: 'Step 3 • Mid-Mountain', desc: 'Execute deep work sessions with steady momentum.', threshold: 0.54, status: 'Active Focus' },



    { id: 4, name: 'Improve', subtitle: 'Step 4 • High Plateau', desc: 'Refine your systems and celebrate incremental wins.', threshold: 0.68, status: 'Upcoming' },



    { id: 5, name: 'Stay Consistent', subtitle: 'Step 5 • The Ridge', desc: 'Protect daily habits and maintain your streak.', threshold: 0.84, status: 'Upcoming' },



    { id: 6, name: 'Summit', subtitle: 'Step 6 • The Summit', desc: 'Goal achieved: quiet confidence and peak productivity.', threshold: 1.0, status: 'Summit Goal' }



  ];







  // Seed analytics if empty



  const DEFAULT_ANALYTICS = {



    focusSessions: [



      { date: todayDateString, minutes: 25 },



      { date: '2026-10-22', minutes: 50 },



      { date: '2026-10-21', minutes: 35 }



    ],



    taskCompletions: [



      { id: 'task-1', title: 'Gym workout', date: todayDateString, timestamp: Date.now() - 14400000 },



      { id: 'task-2', title: 'Edit podcast teaser', date: todayDateString, timestamp: Date.now() - 7200000 }



    ]



  };







  function resolveScopedStorageKey(key) {

    const uid = (typeof window !== 'undefined' && window.__wayloActiveUserId)

      ? String(window.__wayloActiveUserId).trim()

      : '';

    if (!uid || !key) return null;

    return `waylo_u_${uid}_${key}`;

  }

  function loadData(key, fallback) {

    const scopedKey = resolveScopedStorageKey(key);

    if (!scopedKey) return fallback;

    try {

      const data = localStorage.getItem(scopedKey);

      if (!data) return fallback;

      const parsed = JSON.parse(data);

      return parsed !== null && parsed !== undefined ? parsed : fallback;

    } catch (e) {

      console.warn('LocalStorage read error for key', key, e);

      return fallback;

    }

  }

  function saveData(key, value) {

    const scopedKey = resolveScopedStorageKey(key);

    if (!scopedKey) return;

    try {

      localStorage.setItem(scopedKey, JSON.stringify(value));

    } catch (e) {

      console.warn('LocalStorage save error for key', key, e);

    }

  }

  function removeData(key) {

    const scopedKey = resolveScopedStorageKey(key);

    if (!scopedKey) return;

    try {

      localStorage.removeItem(scopedKey);

    } catch (e) {}

  }







  // Default Seed Journeys

  const DEFAULT_JOURNEYS = [

    {

      id: 'journey-1',

      title: 'Peak Expedition',

      isCollapsed: true,

      createdAt: '2026-10-23T08:00:00'

    }

  ];



  // Default Seed Steps & Deferred Per-User Workspace Containers

  const DEFAULT_JOURNEY_SEED_STEPS = [

    { id: 'step-1', title: 'Basecamp preparations', category: 'planning', time: '8:00 AM', priority: 'high', completed: true, completedAt: '2026-10-28T08:30:00', journeyId: 'journey-1' },

    { id: 'step-2', title: 'Ascend the misty crag', category: 'work', time: '11:00 AM', priority: 'medium', completed: true, completedAt: '2026-10-28T11:00:00', journeyId: 'journey-1' },

    { id: 'step-3', title: 'Summit sky castle', category: 'coding', time: '2:00 PM', priority: 'high', completed: false, journeyId: 'journey-1' }

  ];

  let tasks = [];

  let journeys = [];

  let activeJourneyId = null;

  let habits = [];

  let analytics = { focusSessions: [], taskCompletions: [] };







  function stripHtmlToText(html) {

    if (!html) return '';

    const raw = String(html);

    if (typeof DOMParser !== 'undefined') {

      try {

        const doc = new DOMParser().parseFromString(raw, 'text/html');

        if (doc && doc.body) {

          doc.body.querySelectorAll('script, style, noscript').forEach(el => el.remove());

          return (doc.body.textContent || '').trim();

        }

        return '';

      } catch (_err) {

        // Fall back to safe tag stripping without DOM HTML execution

      }

    }

    return raw.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

  }



  function generateAutoTitle(rawText) {

    if (!rawText) return 'New Conversation';

    let clean = rawText.trim();

    // Strip emojis and command prefixes

    clean = clean.replace(/^[🎯🌿🧭✨\s]+/, '');

    clean = clean.replace(/^(break\s+down\s+(my\s+|a\s+|this\s+)?goal:?|suggest\s+(daily\s+)?habits(\s+to|\s+for)?:?|plan\s+a\s+journey:?|build\s+a\s+habit:?)/i, '');

    clean = clean.replace(/^(help\s+me|i\s+want\s+to|i\s+need\s+to|i\s+have\s+an?|i\s+have\s+my|can\s+you|how\s+do\s+i|how\s+to)\s+/i, '');

    clean = clean.replace(/[?.,!]+$/, '').trim();



    if (!clean) return 'New Conversation';



    const words = clean.split(/\s+/);

    if (words.length > 6) {

      clean = words.slice(0, 6).join(' ');

    }

    if (clean.length > 36) {

      clean = clean.slice(0, 36).trim();

    }

    // Title Case

    return clean.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1));

  }



  function formatChatDate(timestamp) {

    if (!timestamp) return '';

    const now = new Date();

    const date = new Date(timestamp);

    const diffMs = now - date;

    const diffMins = Math.floor(diffMs / 60000);

    const diffHours = Math.floor(diffMs / 3600000);

    const diffDays = Math.floor(diffMs / 86400000);



    if (diffMins < 1) return 'Just now';

    if (diffMins < 60) return `${diffMins}m ago`;

    if (diffHours < 24 && date.getDate() === now.getDate()) return `${diffHours}h ago`;

    if (diffDays === 1 || (diffDays < 2 && date.getDate() === now.getDate() - 1)) return 'Yesterday';



    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    return `${months[date.getMonth()]} ${date.getDate()}`;

  }



  function createNewConversationObj(title = 'New Conversation', options = {}) {
    const id = generateUuid();
    return {
      id,
      clientId: id,
      title: title,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      persistedInCloud: Boolean(options && options.persistedInCloud),
      pendingSync: Boolean(options && options.pendingSync),
      syncFailed: Boolean(options && options.syncFailed),
      _resetEpoch: 0,
      messages: []
    };
  }

  function loadConversations() {
    // Cloud ai_conversations + ai_messages are authoritative after login.
    // Legacy localStorage keys are preserved untouched as backups and never migrated automatically.
    return [createNewConversationObj('New Conversation', { persistedInCloud: false })];
  }

  function saveConversations() {
    // No-op for localStorage so legacy backups in STORAGE_KEYS.AI_CONVERSATIONS / AI_CHAT remain untouched.
  }

  function saveChatHistory() {
    saveConversations();
  }

  function getActiveConversation() {
    if (!state || !Array.isArray(state.conversations) || state.conversations.length === 0) {
      return null;
    }
    const found = state.conversations.find(c => c.id === state.activeConversationId);
    return found || state.conversations[0];
  }

  function setActiveConversation(convId) {
    if (!state || !Array.isArray(state.conversations)) return;
    const conv = state.conversations.find(c => c.id === convId);
    if (!conv) return;

    state.activeConversationId = conv.id;
    state.chatMessages = conv.messages || [];

    // Re-hydrate any interactive plans in this conversation
    hydratePlanRegistriesForConversation(conv);

    renderAiChatbox();
    renderMyChatsList();
    renderCurrentChatTitle();

    if (dom.aiChatInput) dom.aiChatInput.focus();
    if (dom.cardAiChatInput) dom.cardAiChatInput.focus();
  }

  function startNewConversation() {
    if (!state || !Array.isArray(state.conversations)) return null;
    if (!ensureCloudReadyForMutation()) return null;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const prevActiveId = state.activeConversationId;
    const newConv = createNewConversationObj('New Conversation', { persistedInCloud: false, pendingSync: true });
    state.conversations.unshift(newConv);
    setActiveConversation(newConv.id);

    const revertCreate = () => {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      const liveConv = state.conversations.find(c => c.id === newConv.id);
      if (liveConv && Array.isArray(liveConv.messages) && liveConv.messages.length > 0) {
        liveConv.pendingSync = false;
        liveConv.syncFailed = true;
        return;
      }
      state.conversations = state.conversations.filter(c => c.id !== newConv.id);
      if (state.conversations.length === 0) {
        const draft = createNewConversationObj('New Conversation', { persistedInCloud: false });
        state.conversations.push(draft);
        state.activeConversationId = draft.id;
        state.chatMessages = draft.messages;
      } else if (state.activeConversationId === newConv.id) {
        const fallback = (prevActiveId && state.conversations.find(c => c.id === prevActiveId)) || state.conversations[0];
        state.activeConversationId = fallback.id;
        state.chatMessages = fallback.messages || [];
        hydratePlanRegistriesForConversation(fallback);
      }
      renderMyChatsList();
      renderAiChatbox();
      renderCurrentChatTitle();
    };

    enqueueCloudWrite(sessionEpoch, userId, async () => {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok) {
        if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
          revertCreate();
          handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not create conversation in database. Changes reverted.');
        }
        return { ok: false };
      }

      const res = await ensureAiConversationInDb(dbCtx, newConv, userId);
      if (!res.ok && res.reason !== 'conversation_deleted' && isSameUserSession(sessionEpoch, userId)) {
        revertCreate();
        showToast('Could not create conversation in database. Changes reverted.', 'error');
        return { ok: false };
      }
      return { ok: Boolean(res && res.ok) };
    });

    return newConv;
  }

  function renameConversation(convId) {
    if (!state || !Array.isArray(state.conversations)) return;
    const conv = state.conversations.find(c => c.id === convId);
    if (!conv) return;
    if (!ensureCloudReadyForMutation()) return;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;

    const entered = window.prompt('Rename conversation:', conv.title);
    if (entered === null) return;
    if (!isSameUserSession(sessionEpoch, userId) || !ensureCloudReadyForMutation()) return;

    const liveConv = state.conversations.find(c => c.id === convId);
    if (!liveConv) return;

    const clean = entered.trim();
    if (!clean) return;

    const prevTitle = liveConv.title;
    const prevUpdatedAt = liveConv.updatedAt;
    const myRenameSeq = ++cloudMutationSeq;
    aiConversationRenameVersions.set(convId, myRenameSeq);

    liveConv.title = clean;
    liveConv.updatedAt = Date.now();
    state.conversations.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    renderMyChatsList();
    renderCurrentChatTitle();

    const applyRevert = () => {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      if (aiConversationRenameVersions.get(convId) !== myRenameSeq) return;
      const target = state.conversations.find(c => c.id === convId);
      if (target) {
        target.title = prevTitle;
        target.updatedAt = prevUpdatedAt;
        state.conversations.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      }
      renderMyChatsList();
      renderCurrentChatTitle();
    };

    enqueueCloudWrite(sessionEpoch, userId, async () => {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok) {
        if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
          applyRevert();
          handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not rename conversation in database. Changes reverted.');
        }
        return { ok: false };
      }

      if (!liveConv.persistedInCloud && !persistedAiConversationIds.has(convId)) {
        const upsertRes = await ensureAiConversationInDb(dbCtx, liveConv, userId);
        if (!upsertRes.ok && isSameUserSession(sessionEpoch, userId)) {
          applyRevert();
          showToast('Could not rename conversation in database. Changes reverted.', 'error');
          return { ok: false };
        }
        return { ok: true };
      }

      const { data, error } = await dbCtx.client
        .from('ai_conversations')
        .update({ title: clean })
        .eq('id', convId)
        .eq('user_id', userId)
        .select('id, title, updated_at')
        .maybeSingle();

      if ((error || !data) && isSameUserSession(sessionEpoch, userId)) {
        console.warn('Conversation rename failed:', error ? error.message : 'Zero rows updated');
        applyRevert();
        showToast('Could not rename conversation in database. Changes reverted.', 'error');
        return { ok: false };
      }
      if (data && data.updated_at && isSameUserSession(sessionEpoch, userId) && aiConversationRenameVersions.get(convId) === myRenameSeq) {
        const ts = new Date(data.updated_at).getTime();
        if (Number.isFinite(ts)) liveConv.updatedAt = ts;
      }
      return { ok: true };
    });
  }

  function deleteConversation(convId) {
    if (!state || !Array.isArray(state.conversations)) return;
    const conv = state.conversations.find(c => c.id === convId);
    if (!conv) return;
    if (!ensureCloudReadyForMutation()) return;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;

    if (!window.confirm(`Delete conversation "${conv.title}"?`)) return;
    if (!isSameUserSession(sessionEpoch, userId) || !ensureCloudReadyForMutation()) return;

    const idx = state.conversations.findIndex(c => c.id === convId);
    if (idx === -1) return;
    const convSnapshot = state.conversations[idx];
    const wasPersisted = Boolean(convSnapshot.persistedInCloud || persistedAiConversationIds.has(convId));
    const prevActiveId = state.activeConversationId;
    const myDeleteSeq = ++cloudMutationSeq;
    aiConversationDeleteVersions.set(convId, myDeleteSeq);

    state.conversations = state.conversations.filter(c => c.id !== convId);
    purgeConversationFromPendingQueue(userId, convId, { markDeleted: true });
    let placeholderDraft = null;

    if (state.conversations.length === 0) {
      placeholderDraft = createNewConversationObj('New Conversation', { persistedInCloud: false });
      state.conversations.push(placeholderDraft);
      state.activeConversationId = placeholderDraft.id;
      state.chatMessages = placeholderDraft.messages;
      state.aiGeneratedPlans = {};
      state.aiGeneratedHabitPlans = {};
    } else if (state.activeConversationId === convId) {
      state.activeConversationId = state.conversations[0].id;
      if (!Array.isArray(state.conversations[0].messages)) state.conversations[0].messages = [];
      state.chatMessages = state.conversations[0].messages;
      state.aiGeneratedPlans = {};
      state.aiGeneratedHabitPlans = {};
      hydratePlanRegistriesForConversation(state.conversations[0]);
    }

    renderMyChatsList();
    renderAiChatbox();
    renderCurrentChatTitle();

    if (!wasPersisted) {
      const qAfter = loadPendingWriteQueue(userId);
      const anyLeft = qAfter.aiConversations.length > 0 || qAfter.aiMessages.length > 0;
      if (!anyLeft && qAfter.deletedConvIds.length > 0) {
        qAfter.deletedConvIds = [];
        savePendingWriteQueue(userId, qAfter);
      }
      return;
    }

    const applyRevert = () => {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      if (aiConversationDeleteVersions.get(convId) !== myDeleteSeq) return;
      purgeConversationFromPendingQueue(userId, convId, { unmarkDeleted: true });
      if (!state.conversations.some(c => c.id === convId)) {
        if (placeholderDraft && state.conversations.length === 1 && state.conversations[0].id === placeholderDraft.id && placeholderDraft.messages.length === 0) {
          state.conversations = [];
        }
        const insertIdx = Math.min(idx, state.conversations.length);
        state.conversations.splice(insertIdx, 0, convSnapshot);
      }
      if (prevActiveId === convId || (placeholderDraft && state.activeConversationId === placeholderDraft.id)) {
        state.activeConversationId = convSnapshot.id;
        state.chatMessages = convSnapshot.messages || [];
        hydratePlanRegistriesForConversation(convSnapshot);
      }
      renderMyChatsList();
      renderAiChatbox();
      renderCurrentChatTitle();
    };

    enqueueCloudWrite(sessionEpoch, userId, async () => {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok) {
        if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
          applyRevert();
          handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not delete conversation from database. Changes reverted.');
        }
        return { ok: false };
      }

      const { data, error } = await dbCtx.client
        .from('ai_conversations')
        .delete()
        .eq('id', convId)
        .eq('user_id', userId)
        .select('id')
        .maybeSingle();

      if ((error || !data) && isSameUserSession(sessionEpoch, userId)) {
        console.warn('Conversation delete failed:', error ? error.message : 'Zero rows deleted');
        applyRevert();
        showToast('Could not delete conversation from database. Changes reverted.', 'error');
        return { ok: false };
      }

      persistedAiConversationIds.delete(convId);
      for (const key of Array.from(persistedAiMessageKeys)) {
        if (key.startsWith(`${convId}:`)) {
          persistedAiMessageKeys.delete(key);
        }
      }
      const qAfterDel = loadPendingWriteQueue(userId);
      if (qAfterDel.aiConversations.length === 0 && qAfterDel.aiMessages.length === 0) {
        purgeConversationFromPendingQueue(userId, convId, { unmarkDeleted: true });
        deletedAiConversationIds.add(convId); // Keep in-memory guard for this session against late AI replies
      }
      return { ok: true };
    });
  }

  function clearActiveConversation() {
    const active = getActiveConversation();
    if (!active) return;
    if (!active.messages || active.messages.length === 0) return;
    if (!ensureCloudReadyForMutation()) return;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;

    if (!window.confirm('Clear all messages in this conversation?')) return;
    if (!isSameUserSession(sessionEpoch, userId) || !ensureCloudReadyForMutation()) return;

    const prevMessages = active.messages.slice();
    const prevUpdatedAt = active.updatedAt;
    const prevResetEpoch = active._resetEpoch || 0;
    const nextResetEpoch = prevResetEpoch + 1;

    active._resetEpoch = nextResetEpoch;
    active.messages = [];
    active.updatedAt = Date.now();
    purgeConversationFromPendingQueue(userId, active.id, { clearMessagesOnly: true });
    if (state.activeConversationId === active.id) {
      state.chatMessages = [];
      state.aiGeneratedPlans = {};
      state.aiGeneratedHabitPlans = {};
    }

    renderAiChatbox();
    renderMyChatsList();

    if (!active.persistedInCloud && !persistedAiConversationIds.has(active.id)) {
      return;
    }

    const applyRevert = () => {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      if ((active._resetEpoch || 0) !== nextResetEpoch) return;
      active.messages = prevMessages;
      active.updatedAt = prevUpdatedAt;
      if (state.activeConversationId === active.id) {
        state.chatMessages = active.messages;
        hydratePlanRegistriesForConversation(active);
      }
      renderAiChatbox();
      renderMyChatsList();
    };

    enqueueCloudWrite(sessionEpoch, userId, async () => {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok) {
        if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
          applyRevert();
          handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not clear conversation messages in database. Changes reverted.');
        }
        return { ok: false };
      }

      const { error } = await dbCtx.client
        .from('ai_messages')
        .delete()
        .eq('conversation_id', active.id)
        .eq('user_id', userId);

      if (error && isSameUserSession(sessionEpoch, userId)) {
        console.warn('Clear conversation messages failed:', error.message || error);
        applyRevert();
        showToast('Could not clear conversation messages in database. Changes reverted.', 'error');
        return { ok: false };
      }

      for (const key of Array.from(persistedAiMessageKeys)) {
        if (key.startsWith(`${active.id}:`)) {
          persistedAiMessageKeys.delete(key);
        }
      }
      return { ok: true };
    });
  }



  function renderCurrentChatTitle() {

    if (!dom.aiCurrentChatTitleBadge) return;

    const active = getActiveConversation();

    if (active && active.title) {

      dom.aiCurrentChatTitleBadge.textContent = active.title;

      dom.aiCurrentChatTitleBadge.title = active.title;

      dom.aiCurrentChatTitleBadge.style.display = 'inline-block';

    } else {

      dom.aiCurrentChatTitleBadge.style.display = 'none';

    }

  }



  function renderMyChatsList() {

    if (!dom.aiChatsList) return;

    dom.aiChatsList.innerHTML = '';



    const query = (state.aiSearchQuery || '').trim().toLowerCase();

    let list = (state.conversations || []).slice();



    if (query) {

      list = list.filter(c => {

        const titleMatch = (c.title || '').toLowerCase().includes(query);

        if (titleMatch) return true;

        return (c.messages || []).some(m => (m.text || '').toLowerCase().includes(query));

      });

    }



    if (dom.aiChatsCountBadge) {

      dom.aiChatsCountBadge.textContent = state.conversations ? state.conversations.length : 0;

    }



    if (list.length === 0) {

      const empty = document.createElement('div');

      empty.className = 'ai-chats-empty-state';

      empty.textContent = query ? 'No matching chats found' : 'No chats yet';

      dom.aiChatsList.appendChild(empty);

      return;

    }



    list.forEach(conv => {

      const item = document.createElement('div');

      const isActive = conv.id === state.activeConversationId;

      item.className = `ai-chat-item ${isActive ? 'active' : ''}`;

      item.setAttribute('data-conv-id', conv.id);

      item.setAttribute('role', 'button');

      item.setAttribute('tabindex', '0');



      const dateStr = formatChatDate(conv.updatedAt || conv.createdAt);



      item.innerHTML = `

        <div class="ai-chat-item-main">

          <span class="ai-chat-item-title">${escapeHtml(conv.title || 'New Conversation')}</span>

          <span class="ai-chat-item-date">${escapeHtml(dateStr)}</span>

        </div>

        <div class="ai-chat-item-actions">

          <button type="button" class="ai-chat-item-action-btn rename-btn" data-action="rename" title="Rename chat" aria-label="Rename chat">

            <i data-lucide="edit-2"></i>

          </button>

          <button type="button" class="ai-chat-item-action-btn delete-btn" data-action="delete" title="Delete chat" aria-label="Delete chat">

            <i data-lucide="trash-2"></i>

          </button>

        </div>

      `;



      item.addEventListener('click', (e) => {

        if (e.target.closest('[data-action]')) return;

        setActiveConversation(conv.id);

      });



      item.addEventListener('keydown', (e) => {

        if (e.key === 'Enter' || e.key === ' ') {

          if (!e.target.closest('[data-action]')) {

            e.preventDefault();

            setActiveConversation(conv.id);

          }

        }

      });



      const renameBtn = item.querySelector('.rename-btn');

      if (renameBtn) {

        renameBtn.addEventListener('click', (e) => {

          e.stopPropagation();

          renameConversation(conv.id);

        });

      }



      const deleteBtn = item.querySelector('.delete-btn');

      if (deleteBtn) {

        deleteBtn.addEventListener('click', (e) => {

          e.stopPropagation();

          deleteConversation(conv.id);

        });

      }



      dom.aiChatsList.appendChild(item);

    });



    refreshIcons();

  }



  function getAiChatHistoryForApi(convId = null, options = {}) {

    const activeId = convId || state.activeConversationId;

    const conv = state && Array.isArray(state.conversations) ? state.conversations.find(c => c.id === activeId) : null;

    const messages = conv ? conv.messages : (state.chatMessages || []);

    const beforeMsgId = options && options.beforeMsgId ? options.beforeMsgId : null;

    const history = [];

    for (const msg of messages) {

      if (!msg) continue;

      if (beforeMsgId && msg.msgId === beforeMsgId) {
        break;
      }

      if (msg.isTyping || (msg.html && msg.html.includes('ai-typing-indicator'))) {
        continue;
      }

      const isErr = !!(msg.isError || (msg.html && msg.html.includes('ai-error-text')));
      if (isErr) {
        // Defensively drop an unanswered trailing user prompt immediately preceding a legacy error row
        if (history.length > 0 && history[history.length - 1].role === 'user') {
          history.pop();
        }
        continue;
      }

      if (msg.failed === true) {
        continue;
      }

      let role = 'user';

      if (msg.sender === 'bot' || msg.sender === 'assistant' || msg.sender === 'model') {

        role = 'assistant';

      } else if (msg.sender === 'user') {

        role = 'user';

      } else {

        continue;

      }

      let content = msg.text;

      if (!content && msg.html) {

        content = stripHtmlToText(msg.html);

      }

      content = (content || '').trim();

      if (!content) continue;

      if (history.length > 0 && history[history.length - 1].role === role) {
        if (history[history.length - 1].content === content) {
          continue;
        }
      }

      history.push({ role, content });

    }

    return history.slice(-16);

  }



  // Global State



  const state = {

    userName: null,

    userAvatar: null,

    userAvatarPath: null,

    userAvatarSignedAt: 0,

    notifications: [],



    dismissedNotifs: [],



    avatarCrop: {

      img: null,

      dataUrl: null,

      naturalWidth: 0,

      naturalHeight: 0,

      baseScale: 1,

      zoom: 1,

      offsetX: 0,

      offsetY: 0,

      isDragging: false,

      startX: 0,

      startY: 0

    },



    tasks: tasks,



    journeys: journeys,



    activeJourneyId: activeJourneyId,



    quickTasksCollapsed: false,



    habits: habits,



    analytics: analytics,



    lastKnownDateString: todayDateString,



    explorer: {



      currentRatio: 0,



      isJumping: false,



      jumpAnimationId: null



    },



    timer: {



      mode: 'pomodoro', // 'pomodoro' | 'deepwork' | 'custom'

      phase: 'focus', // 'focus' | 'break'



      duration: 1500,



      remaining: 1500,



      customMinutes: 45,

      isCustomBarOpen: false,

      isRunning: false,



      intervalId: null,



      targetEndTime: null



    },



    ambientSound: {

      isPlaying: false,

      currentTrack: 'rain',

      volume: 0.5,

      audioElement: null

    },



    conversations: [],

    activeConversationId: null,

    chatMessages: [],

    aiSearchQuery: '',

    aiPersonalizationEnabled: false,

    isAiSidebarCollapsed: false,



    aiGeneratedPlans: {},

    aiGeneratedHabitPlans: {},



    isAiLoading: false,
    aiRetryingRequestId: null,



    selectedWeeklyDay: todayDateString,

    selectedWeekOffset: 0,

    completedJourneysCollapsed: true



  };

  // Conversations hydrate per authenticated user inside hydrateWorkspaceFromScopedStorage()









  // ==========================================================================



  // 2. DOM Elements & Selectors



  // ==========================================================================







  const dom = {



    // Header & Greeting



    currentDateDisplay: document.getElementById('currentDateDisplay'),



    greetingText: document.getElementById('greetingText'),



    userNameBtn: document.getElementById('userNameBtn'),



    journeyStatusSubtext: document.getElementById('journeyStatusSubtext'),



    userProfileBtn: document.getElementById('userProfileBtn'),



    mobileProfileBtn: document.getElementById('mobileProfileBtn'),



    // Notifications

    notificationsWrapper: document.getElementById('notificationsWrapper'),

    notifBtn: document.getElementById('notifBtn'),

    notifBadge: document.getElementById('notifBadge'),

    notifDropdown: document.getElementById('notifDropdown'),

    notifListContainer: document.getElementById('notifListContainer'),

    notifList: document.getElementById('notifList'),

    notifUnreadCountPill: document.getElementById('notifUnreadCountPill'),

    markAllReadBtn: document.getElementById('markAllReadBtn'),

    clearReadNotifsBtn: document.getElementById('clearReadNotifsBtn'),

    notifEmptyState: document.getElementById('notifEmptyState'),



    // User Profile & Avatar Customization

    userProfileWrapper: document.getElementById('userProfileWrapper'),

    userAvatarInitials: document.getElementById('userAvatarInitials'),

    userAvatarImg: document.getElementById('userAvatarImg'),

    profileDropdown: document.getElementById('profileDropdown'),

    profilePreviewInitials: document.getElementById('profilePreviewInitials'),

    profilePreviewImg: document.getElementById('profilePreviewImg'),

    profileDropdownDisplayName: document.getElementById('profileDropdownDisplayName'),

    menuChangePictureBtn: document.getElementById('menuChangePictureBtn'),

    menuEditNameBtn: document.getElementById('menuEditNameBtn'),

    menuRemovePictureBtn: document.getElementById('menuRemovePictureBtn'),

    menuImportLegacyBtn: document.getElementById('menuImportLegacyBtn'),

    // Legacy Data Import Modal
    legacyImportModal: document.getElementById('legacyImportModal'),
    closeLegacyImportModalBtn: document.getElementById('closeLegacyImportModalBtn'),
    cancelLegacyImportBtn: document.getElementById('cancelLegacyImportBtn'),
    retryLegacyImportBtn: document.getElementById('retryLegacyImportBtn'),
    confirmLegacyImportBtn: document.getElementById('confirmLegacyImportBtn'),
    legacyImportCategoriesList: document.getElementById('legacyImportCategoriesList'),
    legacyImportStatusBanner: document.getElementById('legacyImportStatusBanner'),



    // Avatar Crop Modal

    avatarFileInput: document.getElementById('avatarFileInput'),

    avatarCropModal: document.getElementById('avatarCropModal'),

    closeAvatarCropModalBtn: document.getElementById('closeAvatarCropModalBtn'),

    cancelAvatarCropBtn: document.getElementById('cancelAvatarCropBtn'),

    saveAvatarCropBtn: document.getElementById('saveAvatarCropBtn'),

    avatarCropStageContainer: document.getElementById('avatarCropStageContainer') || document.querySelector('.avatar-crop-stage-container'),

    avatarCropViewport: document.getElementById('avatarCropViewport'),

    avatarCropImage: document.getElementById('avatarCropImage'),

    avatarZoomSlider: document.getElementById('avatarZoomSlider'),







    // Floating Islands Game Scene & Explorer



    mountainHeroCard: document.getElementById('mountainHeroCard'),



    floatingIslandsContainer: document.getElementById('floatingIslandsContainer'),



    islandsGameWorld: document.getElementById('islandsGameWorld'),



    islandsPlatformsContainer: document.getElementById('islandsPlatformsContainer'),



    explorerCharacter: document.getElementById('explorerCharacter'),



    explorerSpeechBubble: document.getElementById('explorerSpeechBubble'),



    explorerParticles: document.getElementById('explorerParticles'),



    popoverStepNum: document.getElementById('popoverStepNum'),



    popoverStatusBadge: document.getElementById('popoverStatusBadge'),



    popoverTitle: document.getElementById('popoverTitle'),



    popoverDesc: document.getElementById('popoverDesc'),



    popoverTip: document.getElementById('popoverTip'),



    popoverCloseBtn: document.getElementById('popoverCloseBtn'),







    // Tasks & Journeys Panel

    taskHeaderCount: document.getElementById('taskHeaderCount'),

    taskList: document.getElementById('taskList'),

    taskPanelContent: document.getElementById('taskPanelContent'),

    journeysList: document.getElementById('journeysList'),

    quickTasksCount: document.getElementById('quickTasksCount'),

    quickTasksBody: document.getElementById('quickTasksBody'),

    quickTasksHeader: document.getElementById('quickTasksHeader'),

    toggleQuickTasksCollapseBtn: document.getElementById('toggleQuickTasksCollapseBtn'),

    quickTasksChevron: document.getElementById('quickTasksChevron'),

    openCreateJourneyBtn: document.getElementById('openCreateJourneyBtn'),

    subCreateJourneyBtn: document.getElementById('subCreateJourneyBtn'),

    createJourneyModal: document.getElementById('createJourneyModal'),

    closeCreateJourneyModal: document.getElementById('closeCreateJourneyModal'),

    createJourneyForm: document.getElementById('createJourneyForm'),

    newJourneyTitleInput: document.getElementById('newJourneyTitleInput'),

    newJourneyFirstStepInput: document.getElementById('newJourneyFirstStepInput'),

    renameJourneyModal: document.getElementById('renameJourneyModal'),

    closeRenameJourneyModal: document.getElementById('closeRenameJourneyModal'),

    cancelRenameJourneyBtn: document.getElementById('cancelRenameJourneyBtn'),

    renameJourneyForm: document.getElementById('renameJourneyForm'),

    renameJourneyId: document.getElementById('renameJourneyId'),

    renameJourneyInput: document.getElementById('renameJourneyInput'),

    openAddTaskModalBtn: document.getElementById('openAddTaskModalBtn'),

    quickTaskInlineForm: document.getElementById('quickTaskInlineForm'),

    quickTaskInput: document.getElementById('quickTaskInput'),

    quickTaskCategory: document.getElementById('quickTaskCategory'),

    quickTaskPriority: document.getElementById('quickTaskPriority'),

    quickTaskTime: document.getElementById('quickTaskTime'),

    openAiChatBtn: document.getElementById('openAiChatBtn'),







    // Focus Timer Card



    modePills: document.querySelectorAll('.mode-pill'),



    timerDisplay: document.getElementById('timerDisplay'),



    timerSublabel: document.getElementById('timerSublabel'),

    timerBreakLabel: document.getElementById('timerBreakLabel'),



    timerRingProgress: document.getElementById('timerRingProgress'),



    timerStartBtn: document.getElementById('timerStartBtn'),



    timerResetBtn: document.getElementById('timerResetBtn'),



    customTimerBar: document.getElementById('customTimerBar'),



    customMinutesInput: document.getElementById('customMinutesInput'),



    applyCustomTimerBtn: document.getElementById('applyCustomTimerBtn'),



    ambientMusicBtn: document.getElementById('ambientMusicBtn'),



    musicActiveDot: document.getElementById('musicActiveDot'),



    ambientSoundModalBackdrop: document.getElementById('ambientSoundModalBackdrop'),

    ambientSoundPopover: document.getElementById('ambientSoundPopover'),



    closeAmbientPopoverBtn: document.getElementById('closeAmbientPopoverBtn'),



    ambientSoundBtns: document.querySelectorAll('.ambient-sound-btn'),



    ambientVolumeSlider: document.getElementById('ambientVolumeSlider'),



    ambientVolumePercent: document.getElementById('ambientVolumePercent'),



    ambientPlayPauseBtn: document.getElementById('ambientPlayPauseBtn'),



    ambientPlayIcon: document.getElementById('ambientPlayIcon'),



    ambientPlayLabel: document.getElementById('ambientPlayLabel'),



    ambientStopBtn: document.getElementById('ambientStopBtn'),

    ambientCatBtns: document.querySelectorAll('.ambient-cat-tab'),

    ambientTrackTitle: document.getElementById('ambientTrackTitle'),

    ambientStatusDot: document.getElementById('ambientStatusDot'),

    ambientErrorMsg: document.getElementById('ambientErrorMsg'),

    ambientBreatheBtn: document.getElementById('breatheBtn') || document.getElementById('ambientBreatheBtn'),

    breatheBtn: document.getElementById('breatheBtn') || document.getElementById('ambientBreatheBtn'),

    focusStatsBtn: document.getElementById('focusStatsBtn'),







    // Motivational Quote Card



    quoteCard: document.getElementById('quoteCard'),



    quoteText: document.getElementById('quoteText'),



    quoteAuthor: document.getElementById('quoteAuthor'),



    quoteRefreshBtn: document.getElementById('quoteRefreshBtn'),



    quoteDayTag: document.getElementById('quoteDayTag'),







    // This Week Analytics Card



    weeklyCardTitle: document.getElementById('weeklyCardTitle'),

    weeklyPrevBtn: document.getElementById('weeklyPrevBtn'),

    weeklyRangeBadge: document.getElementById('weeklyRangeBadge'),

    weeklyNextBtn: document.getElementById('weeklyNextBtn'),

    weeklyThisWeekBtn: document.getElementById('weeklyThisWeekBtn'),

    weeklyWeekTotals: document.getElementById('weeklyWeekTotals'),



    weeklyBarChart: document.getElementById('weeklyBarChart'),



    weeklyDayDetailPill: document.getElementById('weeklyDayDetailPill'),



    weeklyDetailText: document.getElementById('weeklyDetailText'),



    statTasksDone: document.getElementById('statTasksDone'),



    statFocusTime: document.getElementById('statFocusTime'),



    statHabitsMet: document.getElementById('statHabitsMet'),

    weeklyDayDetailCard: document.getElementById('weeklyDayDetailCard'),

    weeklyDetailDate: document.getElementById('weeklyDetailDate'),

    weeklyDetailTodayPill: document.getElementById('weeklyDetailTodayPill'),

    weeklyDetailTasksCount: document.getElementById('weeklyDetailTasksCount'),

    weeklyDetailFocusCount: document.getElementById('weeklyDetailFocusCount'),

    weeklyDetailHabitsCount: document.getElementById('weeklyDetailHabitsCount'),

    weeklyDetailTaskChips: document.getElementById('weeklyDetailTaskChips'),

    viewDailyActivityBtn: document.getElementById('viewDailyActivityBtn'),

    dailyActivityModal: document.getElementById('dailyActivityModal'),

    closeDailyActivityModalBtn: document.getElementById('closeDailyActivityModal'),

    closeDailyActivityBtn: document.getElementById('closeDailyActivityBtn'),

    dailyActivityDateText: document.getElementById('dailyActivityDateText'),

    dailyActivityTodayBadge: document.getElementById('dailyActivityTodayBadge'),

    dailyActivityTaskCount: document.getElementById('dailyActivityTaskCount'),

    dailyActivityFocusTime: document.getElementById('dailyActivityFocusTime'),

    dailyActivityHabitCount: document.getElementById('dailyActivityHabitCount'),

    dailyActivityBody: document.getElementById('dailyActivityBody'),

    tabMetricTasks: document.getElementById('tabMetricTasks'),

    tabMetricFocus: document.getElementById('tabMetricFocus'),

    tabMetricHabits: document.getElementById('tabMetricHabits'),



    // Habits Card



    habitsCountLabel: document.getElementById('habitsCountLabel'),

    habitsProgressBar: document.getElementById('habitsProgressBar'),

    habitsProgressPercent: document.getElementById('habitsProgressPercent'),



    habitsList: document.getElementById('habitsList'),



    openAddHabitBtn: document.getElementById('openAddHabitBtn'),



    aiSuggestHabitsBtn: document.getElementById('aiSuggestHabitsBtn'),



    quickHabitInlineForm: document.getElementById('quickHabitInlineForm'),



    quickHabitInput: document.getElementById('quickHabitInput'),



    quickHabitCategory: document.getElementById('quickHabitCategory'),



    quickHabitFrequency: document.getElementById('quickHabitFrequency'),







    // Unstuck AI Chatbox Card



    cardAiChatMessages: document.getElementById('cardAiChatMessages'),



    cardAiChips: document.getElementById('cardAiChips'),



    cardAiChatForm: document.getElementById('cardAiChatForm'),



    cardAiChatInput: document.getElementById('cardAiChatInput'),



    cardAiSendBtn: document.getElementById('cardAiSendBtn'),



    newCardAiChatBtn: document.getElementById('newCardAiChatBtn'),

    historyCardAiChatBtn: document.getElementById('historyCardAiChatBtn'),



    clearCardAiChatBtn: document.getElementById('clearCardAiChatBtn'),



    expandCardAiChatBtn: document.getElementById('expandCardAiChatBtn'),



    toggleAiSidebarBtn: document.getElementById('toggleAiSidebarBtn'),



    aiCurrentChatTitleBadge: document.getElementById('aiCurrentChatTitleBadge'),



    aiChatsSidebar: document.getElementById('aiChatsSidebar'),



    aiChatsCountBadge: document.getElementById('aiChatsCountBadge'),



    aiNewChatBtn: document.getElementById('aiNewChatBtn'),



    aiChatsSearchInput: document.getElementById('aiChatsSearchInput'),



    aiChatsSearchClearBtn: document.getElementById('aiChatsSearchClearBtn'),



    aiChatsList: document.getElementById('aiChatsList'),







    // Modals



    welcomeModal: document.getElementById('welcomeModal'),



    welcomeNameForm: document.getElementById('welcomeNameForm'),



    welcomeNameInput: document.getElementById('welcomeNameInput'),



    editProfileModal: document.getElementById('editProfileModal'),



    editProfileForm: document.getElementById('editProfileForm'),



    editProfileNameInput: document.getElementById('editProfileNameInput'),



    closeEditProfileModal: document.getElementById('closeEditProfileModal'),



    cancelEditProfileBtn: document.getElementById('cancelEditProfileBtn'),







    addTaskModal: document.getElementById('addTaskModal'),
    addTaskForm: document.getElementById('addTaskForm'),
    addTaskInput: document.getElementById('addTaskInput'),
    addTaskCategory: document.getElementById('addTaskCategory'),
    addTaskPriority: document.getElementById('addTaskPriority'),
    addTaskTime: document.getElementById('addTaskTime'),
    addTaskDeadline: document.getElementById('addTaskDeadline'),
    closeAddTaskModal: document.getElementById('closeAddTaskModal'),
    cancelAddTaskBtn: document.getElementById('cancelAddTaskBtn'),
    confirmAddTaskBtn: document.getElementById('confirmAddTaskBtn'),

    createJourneyStepsList: document.getElementById('createJourneyStepsList'),
    createJourneyStepCount: document.getElementById('createJourneyStepCount'),
    createJourneyAddStepBtn: document.getElementById('createJourneyAddStepBtn'),
    cancelCreateJourneyBtn: document.getElementById('cancelCreateJourneyBtn'),
    confirmCreateJourneySaveBtn: document.getElementById('confirmCreateJourneySaveBtn'),

    confirmRenameJourneyBtn: document.getElementById('confirmRenameJourneyBtn'),

    editTaskModal: document.getElementById('editTaskModal'),



    editTaskForm: document.getElementById('editTaskForm'),



    editTaskId: document.getElementById('editTaskId'),



    editTaskInput: document.getElementById('editTaskInput'),



    editTaskCategory: document.getElementById('editTaskCategory'),



    editTaskPriority: document.getElementById('editTaskPriority'),



    editTaskTime: document.getElementById('editTaskTime'),
    editTaskDeadline: document.getElementById('editTaskDeadline'),



    closeEditTaskModal: document.getElementById('closeEditTaskModal'),



    cancelEditTaskBtn: document.getElementById('cancelEditTaskBtn'),







    habitModal: document.getElementById('habitModal'),



    habitModalForm: document.getElementById('habitModalForm'),



    modalHabitId: document.getElementById('modalHabitId'),



    modalHabitName: document.getElementById('modalHabitName'),



    modalHabitCategory: document.getElementById('modalHabitCategory'),



    modalHabitFrequency: document.getElementById('modalHabitFrequency'),



    closeHabitModal: document.getElementById('closeHabitModal'),



    cancelHabitModalBtn: document.getElementById('cancelHabitModalBtn'),







    aiChatModal: document.getElementById('aiChatModal'),



    closeAiChatModal: document.getElementById('closeAiChatModal'),



    minimizeAiChatModal: document.getElementById('minimizeAiChatModal'),



    clearAiChatModalBtn: document.getElementById('clearAiChatModalBtn'),



    modalAiChips: document.getElementById('modalAiChips'),



    aiChatMessages: document.getElementById('aiChatMessages'),



    aiChatForm: document.getElementById('aiChatForm'),



    aiChatInput: document.getElementById('aiChatInput'),



    modalAiSendBtn: document.querySelector('#aiChatModal .ai-send-btn'),



    aiJourneyPreviewModal: document.getElementById('aiJourneyPreviewModal'),

    closeAiJourneyPreviewModal: document.getElementById('closeAiJourneyPreviewModal'),

    cancelAiJourneyPreviewBtn: document.getElementById('cancelAiJourneyPreviewBtn'),

    confirmAiJourneySaveBtn: document.getElementById('confirmAiJourneySaveBtn'),

    aiJourneyPreviewForm: document.getElementById('aiJourneyPreviewForm'),

    aiJourneyPreviewTitle: document.getElementById('aiJourneyPreviewTitle'),

    aiJourneyPreviewStepCount: document.getElementById('aiJourneyPreviewStepCount'),

    aiJourneyPreviewStepsList: document.getElementById('aiJourneyPreviewStepsList'),

    aiJourneyPreviewAddStepBtn: document.getElementById('aiJourneyPreviewAddStepBtn'),



    aiHabitPreviewModal: document.getElementById('aiHabitPreviewModal'),

    closeAiHabitPreviewModal: document.getElementById('closeAiHabitPreviewModal'),

    cancelAiHabitPreviewBtn: document.getElementById('cancelAiHabitPreviewBtn'),

    confirmAiHabitSaveBtn: document.getElementById('confirmAiHabitSaveBtn'),

    aiHabitPreviewForm: document.getElementById('aiHabitPreviewForm'),

    aiHabitPreviewCount: document.getElementById('aiHabitPreviewCount'),

    aiHabitPreviewList: document.getElementById('aiHabitPreviewList'),

    aiHabitPreviewAddBtn: document.getElementById('aiHabitPreviewAddBtn'),







    breatheModal: document.getElementById('breatheModal'),

    closeBreatheModal: document.getElementById('closeBreatheModal'),

    breatheVisual: document.getElementById('breatheVisual'),

    breatheInstruction: document.getElementById('breatheInstruction'),

    breatheToggleBtn: document.getElementById('breatheToggleBtn'),

    breatheCloseBtn: document.getElementById('breatheCloseBtn'),







    milestoneModal: document.getElementById('milestoneModal'),



    closeMilestoneModal: document.getElementById('closeMilestoneModal'),



    milestoneTitle: document.getElementById('milestoneTitle'),



    milestoneDescription: document.getElementById('milestoneDescription'),



    milestoneStatusText: document.getElementById('milestoneStatusText'),



    milestoneActionBtn: document.getElementById('milestoneActionBtn'),







    searchModal: document.getElementById('searchModal'),



    searchTriggerBtn: document.getElementById('searchTriggerBtn'),



    searchModalInput: document.getElementById('searchModalInput'),



    searchResultsList: document.getElementById('searchResultsList'),
    searchClearBtn: document.getElementById('searchClearBtn'),
    searchEscHint: document.getElementById('searchEscHint'),







    toastContainer: document.getElementById('toastContainer')



  };







  // ==========================================================================



  // 3. UI Helpers: Lucide Icons, Toasts & Date Synchronization



  // ==========================================================================







  function refreshIcons() {



    if (window.lucide && typeof window.lucide.createIcons === 'function') {



      window.lucide.createIcons();



    }



  }







  function showToast(message, type = 'error') {
    if (!dom.toastContainer || !message) return;

    // Centralized policy: Routine successes and informational messages update the UI silently
    if (type === 'success' || type === 'info') {
      return;
    }

    const toast = document.createElement('div');
    const isError = type === 'error';
    toast.className = `toast toast-item toast-${type}`;
    toast.setAttribute('role', isError ? 'alert' : 'status');
    toast.setAttribute('aria-live', isError ? 'assertive' : 'polite');

    const iconName = isError ? 'alert-circle' : 'alert-triangle';

    toast.innerHTML = `
      <span class="toast-icon-wrap" aria-hidden="true">
        <i data-lucide="${iconName}" class="toast-icon"></i>
      </span>
      <span class="toast-text">${escapeHtml(message)}</span>
      <button type="button" class="toast-dismiss-btn" aria-label="Dismiss notification">
        <i data-lucide="x" class="toast-dismiss-icon"></i>
      </button>
    `;

    const dismissBtn = toast.querySelector('.toast-dismiss-btn');
    let removeTimeout = null;

    const removeToast = () => {
      if (removeTimeout) clearTimeout(removeTimeout);
      toast.classList.add('toast-out');
      toast.classList.add('fade-out');
      setTimeout(() => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 250);
    };

    if (dismissBtn) {
      dismissBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        removeToast();
      });
    }

    dom.toastContainer.appendChild(toast);
    refreshIcons();

    // Auto-dismiss after 4.5 seconds
    removeTimeout = setTimeout(removeToast, 4500);
  }







  function escapeHtml(str) {



    if (!str) return '';



    return String(str)



      .replace(/&/g, '&amp;')



      .replace(/</g, '&lt;')



      .replace(/>/g, '&gt;')



      .replace(/"/g, '&quot;')



      .replace(/'/g, '&#039;');



  }







  // Real-time synchronization of Date, Greeting & Habit Resets



  function syncDateTimeAndGreeting() {



    const now = new Date();



    const currentDateString = DateUtils.getLocalDateString(now);







    // Update Header Date



    if (dom.currentDateDisplay) {



      dom.currentDateDisplay.textContent = DateUtils.formatHeaderDate(now);



    }







    // Update Dynamic Greeting



    const greetingWord = DateUtils.getGreetingWord(now);



    const displayName = state.userName || 'Explorer';



    if (dom.greetingText) {



      dom.greetingText.innerHTML = `${greetingWord}, <button class="name-display-btn" id="userNameBtn" title="Click to edit name">${escapeHtml(displayName)}</button>`;



      const newBtn = document.getElementById('userNameBtn');



      if (newBtn) {



        newBtn.addEventListener('click', openEditProfileModal);



      }



    }







    // Check if local day changed (midnight rollover)



    if (currentDateString !== state.lastKnownDateString) {



      state.lastKnownDateString = currentDateString;



      // Re-evaluate daily quote



      renderDailyQuote();



      // Re-render weekly analytics



      renderWeeklyAnalytics();



      // Re-render habits (today's checkboxes reset visually while preserving history)

      renderHabits();

    }



  }







  // ==========================================================================



  // 4. Personalized Greeting & Name Modal Controller



  // ==========================================================================







  function checkFirstVisitWelcome() {



    if (!state.userName && dom.welcomeModal) {



      dom.welcomeModal.classList.add('show');



      dom.welcomeModal.setAttribute('aria-hidden', 'false');



      if (dom.welcomeNameInput) {



        dom.welcomeNameInput.focus();



      }



    }



  }







  function openEditProfileModal() {



    if (!dom.editProfileModal) return;



    if (dom.editProfileNameInput) {



      dom.editProfileNameInput.value = state.userName || '';



    }



    dom.editProfileModal.classList.add('show');



    dom.editProfileModal.setAttribute('aria-hidden', 'false');

    syncPersonalizedAiToggles();



    if (dom.editProfileNameInput) {



      dom.editProfileNameInput.focus();



    }



  }







  function closeEditProfileModal() {



    if (dom.editProfileModal) {



      dom.editProfileModal.classList.remove('show');



      dom.editProfileModal.setAttribute('aria-hidden', 'true');



    }



  }







  function getInitials(name) {

    if (!name) return 'EX';

    const parts = name.trim().split(/\s+/);

    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();

    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();

  }



  function updateUserAvatar() {

    const name = state.userName || 'Explorer';

    const initials = getInitials(name);

    if (dom.userAvatarInitials) dom.userAvatarInitials.textContent = initials;

    if (dom.profilePreviewInitials) dom.profilePreviewInitials.textContent = initials;

    if (dom.profileDropdownDisplayName) dom.profileDropdownDisplayName.textContent = name;



    const userAvatarEl = document.getElementById('userAvatarInitials');

    if (userAvatarEl) userAvatarEl.textContent = initials;



    if (state.userAvatar) {

      if (dom.userAvatarImg) {

        dom.userAvatarImg.src = state.userAvatar;

        dom.userAvatarImg.style.display = 'block';

      }

      if (dom.userAvatarInitials) dom.userAvatarInitials.style.display = 'none';



      if (dom.profilePreviewImg) {

        dom.profilePreviewImg.src = state.userAvatar;

        dom.profilePreviewImg.style.display = 'block';

      }

      if (dom.profilePreviewInitials) dom.profilePreviewInitials.style.display = 'none';

      if (dom.menuRemovePictureBtn) dom.menuRemovePictureBtn.style.display = 'flex';

    } else {

      if (dom.userAvatarImg) dom.userAvatarImg.style.display = 'none';

      if (dom.userAvatarInitials) dom.userAvatarInitials.style.display = 'flex';



      if (dom.profilePreviewImg) dom.profilePreviewImg.style.display = 'none';

      if (dom.profilePreviewInitials) dom.profilePreviewInitials.style.display = 'flex';

      if (dom.menuRemovePictureBtn) dom.menuRemovePictureBtn.style.display = 'none';

    }

  }



  function saveProfileName(name) {
    const clean = (name || '').trim().slice(0, 120);
    if (!clean) return false;
    if (!ensureCloudReadyForMutation()) return false;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const prevName = state.userName;
    const mySeq = ++cloudMutationSeq;
    profileNameVersion = mySeq;

    state.userName = clean;
    syncDateTimeAndGreeting();
    updateUserAvatar();

    const applyRevert = () => {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      if (profileNameVersion !== mySeq) return;
      state.userName = prevName;
      syncDateTimeAndGreeting();
      updateUserAvatar();
    };

    enqueueCloudWrite(sessionEpoch, userId, async () => {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok) {
        if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
          applyRevert();
          handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not save display name in database. Changes reverted.');
        }
        return { ok: false };
      }

      const { data, error } = await persistProfilePatch(
        dbCtx.client,
        userId,
        { display_name: clean },
        'user_id, display_name'
      );

      if ((error || !data) && isSameUserSession(sessionEpoch, userId)) {
        console.warn('Profile display_name save failed:', error ? error.message : 'Zero rows updated');
        applyRevert();
        showToast('Could not save display name in database. Changes reverted.', 'error');
        return { ok: false };
      }
      if (data && data.display_name && isSameUserSession(sessionEpoch, userId) && profileNameVersion === mySeq) {
        state.userName = String(data.display_name).trim().slice(0, 120);
        syncDateTimeAndGreeting();
        updateUserAvatar();
      }
      return { ok: true };
    });

    return true;
  }



  // ==========================================================================

  // 4b. Notification Center & Profile Avatar Controller

  // ==========================================================================



  function parseTaskTimeToday(timeStr) {

    if (!timeStr || typeof timeStr !== 'string') return null;

    const clean = timeStr.trim();

    if (clean.toLowerCase() === 'anytime') return null;

    const match = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);

    if (!match) return null;

    let hours = parseInt(match[1], 10);

    const minutes = parseInt(match[2], 10);

    const meridiem = match[3] ? match[3].toUpperCase() : null;

    if (meridiem === 'PM' && hours < 12) hours += 12;

    if (meridiem === 'AM' && hours === 12) hours = 0;

    const d = new Date();

    d.setHours(hours, minutes, 0, 0);

    return d;

  }



  function formatTimeAgo(timestamp) {

    if (!timestamp) return 'Just now';

    const diffMs = Date.now() - timestamp;

    const diffSec = Math.floor(diffMs / 1000);

    const diffMin = Math.floor(diffSec / 60);

    const diffHr = Math.floor(diffMin / 60);

    const diffDay = Math.floor(diffHr / 24);



    if (diffSec < 45) return 'Just now';

    if (diffMin < 60) return `${diffMin}m ago`;

    if (diffHr < 24) return `${diffHr}h ago`;

    if (diffDay === 1) return 'Yesterday';

    return `${diffDay}d ago`;

  }



  function evaluateNotifications() {
    if (!window.__wayloActiveUserId || !cloudTasksReady || cloudLoadState !== 'ready') return;

    if (!Array.isArray(state.notifications)) state.notifications = [];
    if (!Array.isArray(state.dismissedNotifs)) state.dismissedNotifs = [];

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;

    const todayStr = DateUtils.getLocalDateString();

    const now = new Date();

    const candidates = [];



    // 1. Task Reminders: Approaching Deadline & Overdue

    if (Array.isArray(state.tasks)) {

      state.tasks.forEach(t => {

        if (t.completed) return;

        const taskTime = parseTaskTimeToday(t.time);

        if (taskTime) {

          if (now > taskTime) {

            candidates.push({

              id: `task-overdue-${t.id}-${todayStr}`,

              type: 'task_overdue',

              title: `${t.title} is overdue`,

              message: `Scheduled for ${t.time} today. Tap to view.`,

              timestamp: taskTime.getTime(),

              read: false,

              targetId: t.id,

              targetSection: 'tasksCard',

              icon: 'alert-circle',

              colorClass: 'alert'

            });

          } else if (taskTime - now <= 2 * 60 * 60 * 1000) {

            candidates.push({

              id: `task-due-${t.id}-${todayStr}`,

              type: 'task_due',

              title: `${t.title} coming up soon`,

              message: `Due at ${t.time} today. Tap to prepare.`,

              timestamp: Date.now(),

              read: false,

              targetId: t.id,

              targetSection: 'tasksCard',

              icon: 'clock',

              colorClass: 'clock'

            });

          }

        }

        if (t.deadline) {
          const dlParts = t.deadline.split('-');
          if (dlParts.length === 3) {
            const dlYear = parseInt(dlParts[0], 10);
            const dlMonth = parseInt(dlParts[1], 10) - 1;
            const dlDay = parseInt(dlParts[2], 10);
            if (!isNaN(dlYear) && !isNaN(dlMonth) && !isNaN(dlDay)) {
              const dlDate = new Date(dlYear, dlMonth, dlDay);
              const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
              const diffDays = Math.round((dlDate - todayMidnight) / (1000 * 60 * 60 * 24));

              if (diffDays < 0) {
                const absDays = Math.abs(diffDays);
                candidates.push({
                  id: `task-deadline-overdue-${t.id}-${todayStr}`,
                  type: 'task_overdue',
                  title: `${t.title} is overdue`,
                  message: `Overdue by ${absDays} day${absDays > 1 ? 's' : ''}. Tap to view.`,
                  timestamp: Date.now(),
                  read: false,
                  targetId: t.id,
                  targetSection: 'tasksCard',
                  icon: 'alert-circle',
                  colorClass: 'alert'
                });
              } else if (diffDays === 0) {
                candidates.push({
                  id: `task-deadline-today-${t.id}-${todayStr}`,
                  type: 'task_due',
                  title: `${t.title} is due today`,
                  message: `Deadline is today. Tap to view.`,
                  timestamp: Date.now(),
                  read: false,
                  targetId: t.id,
                  targetSection: 'tasksCard',
                  icon: 'calendar',
                  colorClass: 'clock'
                });
              }
            }
          }
        }

        if (t.priority === 'high') {

          candidates.push({

            id: `task-high-${t.id}-${todayStr}`,

            type: 'task_due',

            title: `High Priority: ${t.title}`,

            message: `High priority task pending for today.`,

            timestamp: Date.now(),

            read: false,

            targetId: t.id,

            targetSection: 'tasksCard',

            icon: 'clock',

            colorClass: 'clock'

          });

        }

      });

    }



    // 2. Journey Milestones (Completed Journeys)
    if (Array.isArray(state.journeys) && Array.isArray(state.tasks)) {
      state.journeys.forEach(j => {
        const steps = getJourneyStepsOrdered(j.id);

        if (steps.length > 0 && steps.every(t => t.completed)) {

          candidates.push({

            id: `journey-complete-${j.id}`,

            type: 'journey_complete',

            title: `Summit Reached! 🏔️`,

            message: `You completed all steps for "${j.title || 'Mountain Expedition'}"!`,

            timestamp: Date.now(),

            read: false,

            targetId: j.id,

            targetSection: 'journeysSection',

            icon: 'mountain',

            colorClass: 'mountain'

          });

        }

      });

    }



    // 3. Daily Habit Reminders

    if (Array.isArray(state.habits)) {

      state.habits.forEach(h => {

        const isScheduled = isHabitScheduledOnDate(h, now);

        const isCompleted = Array.isArray(h.completionHistory) && h.completionHistory.includes(todayStr);

        if (isScheduled && !isCompleted) {

          candidates.push({

            id: `habit-reminder-${h.id}-${todayStr}`,

            type: 'habit_reminder',

            title: `Daily Habit: ${h.name}`,

            message: `Keep your streak alive by completing this today.`,

            timestamp: Date.now(),

            read: false,

            targetId: h.id,

            targetSection: 'habitsCard',

            icon: 'calendar',

            colorClass: 'habit'

          });

        }

      });

    }



    // 4. Habit Streak Milestones

    if (Array.isArray(state.habits)) {

      state.habits.forEach(h => {

        const streak = getEffectiveHabitStreak(h, now);

        if (streak >= 3) {

          if ([3, 7, 14, 21, 30].includes(streak) || streak % 7 === 0) {

            candidates.push({

              id: `habit-streak-${h.id}-${streak}`,

              type: 'habit_streak',

              title: `${streak}-Day Streak Achieved! 🔥`,

              message: `You've maintained "${h.name}" for ${streak} days!`,

              timestamp: Date.now(),

              read: false,

              targetId: h.id,

              targetSection: 'habitsCard',

              icon: 'flame',

              colorClass: 'streak'

            });

          }

        }

      });

    }



    // Deduplicate against existing notifications, dismissed list, and in-flight inserts
    const existingIds = new Set(state.notifications.map(n => n.id));
    const dismissedIds = new Set(state.dismissedNotifs);
    const newItems = [];

    candidates.forEach(cand => {
      if (!existingIds.has(cand.id) && !dismissedIds.has(cand.id) && !inFlightNotifInsertKeys.has(cand.id)) {
        newItems.push(cand);
        existingIds.add(cand.id);
      }
    });

    if (newItems.length > 0) {
      state.notifications = [...newItems, ...state.notifications].slice(0, 30);
      const insertedKeys = newItems.map(n => n.id);
      insertedKeys.forEach(k => inFlightNotifInsertKeys.add(k));

      enqueueCloudWrite(sessionEpoch, userId, async () => {
        try {
          if (!isSameUserSession(sessionEpoch, userId)) {
            return { ok: false, reason: 'session_changed' };
          }
          const dismissedNow = new Set(state.dismissedNotifs || []);
          const itemsToPersist = newItems.filter(item => !dismissedNow.has(item.id));
          if (itemsToPersist.length === 0) {
            return { ok: true, skipped: true };
          }

          const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
          if (!dbCtx.ok) {
            if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
              const failedSet = new Set(itemsToPersist.map(i => i.id));
              state.notifications = (state.notifications || []).filter(n => !failedSet.has(n.id));
              renderNotifications();
              updateNotifBadge();
              handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not save notifications because the database is unavailable.');
            }
            return { ok: false };
          }

          const payloads = itemsToPersist
            .map(item => buildDbNotificationPayload(item, userId))
            .filter(Boolean);
          if (payloads.length === 0) return { ok: true };

          const { data, error } = await dbCtx.client
            .from('notifications')
            .upsert(payloads, { onConflict: 'user_id,dedup_key', ignoreDuplicates: true })
            .select('id, dedup_key, read, created_at');

          if (!isSameUserSession(sessionEpoch, userId)) {
            return { ok: false, reason: 'session_changed' };
          }

          if (error) {
            console.warn('Notification insert failed:', error.message || error);
            const failedSet = new Set(itemsToPersist.map(i => i.id));
            state.notifications = (state.notifications || []).filter(n => !failedSet.has(n.id));
            renderNotifications();
            updateNotifBadge();
            showToast('Could not save notifications to the database.', 'error');
            return { ok: false };
          }

          const returnedByKey = new Map();
          if (Array.isArray(data)) {
            data.forEach(r => {
              if (r && r.dedup_key) returnedByKey.set(r.dedup_key, r);
            });
          }
          itemsToPersist.forEach(item => {
            persistedNotifKeys.add(item.id);
            const row = returnedByKey.get(item.id);
            const live = (state.notifications || []).find(n => n.id === item.id);
            if (row && live) {
              live.dbId = row.id || live.dbId;
              if (typeof row.read === 'boolean') live.read = row.read;
              if (row.created_at) {
                const ts = new Date(row.created_at).getTime();
                if (Number.isFinite(ts)) live.timestamp = ts;
              }
            }
          });
          renderNotifications();
          updateNotifBadge();
          return { ok: true };
        } finally {
          if (isSameUserSession(sessionEpoch, userId)) {
            insertedKeys.forEach(k => inFlightNotifInsertKeys.delete(k));
          }
        }
      });
    }

    renderNotifications();
    updateNotifBadge();
  }

  window.evaluateNotifications = evaluateNotifications;



  function renderNotifications() {

    if (!dom.notifList) return;

    const notifs = state.notifications || [];



    if (notifs.length === 0) {

      dom.notifList.innerHTML = '';

      if (dom.notifEmptyState) dom.notifEmptyState.style.display = 'flex';

      updateNotifActionButtons();

      return;

    }



    if (dom.notifEmptyState) dom.notifEmptyState.style.display = 'none';

    const unreadNotifs = notifs.filter(n => n && !n.read);
    const readNotifs = notifs.filter(n => n && n.read);

    const renderNotifRow = (n) => {
      const timeStr = formatTimeAgo(n.timestamp);
      const safeId = escapeHtml(n.id);
      const safeColor = escapeHtml(n.colorClass || 'clock');
      const safeIcon = escapeHtml(n.icon || 'bell');
      return `
        <li class="notif-item ${n.read ? 'read' : 'unread'}" data-notif-id="${safeId}" role="listitem">
          <div class="notif-icon-bubble ${safeColor}">
            <i data-lucide="${safeIcon}"></i>
          </div>
          <div class="notif-text">
            <strong>${escapeHtml(n.title)}</strong>
            <span>${escapeHtml(n.message)}</span>
            <div class="notif-meta-row">
              <span class="notif-time-ago">${escapeHtml(timeStr)}</span>
              ${!n.read ? '<span class="notif-unread-dot" title="Unread notification"></span>' : ''}
            </div>
          </div>
          <button type="button" class="notif-dismiss-btn" data-dismiss-id="${safeId}" title="Dismiss" aria-label="Dismiss notification">&times;</button>
        </li>
      `;
    };

    const parts = [];
    if (unreadNotifs.length > 0) {
      parts.push('<li class="notif-section-label notif-section-label-unread" role="presentation" data-notif-section="unread"><span>Unread</span></li>');
      parts.push(unreadNotifs.map(renderNotifRow).join(''));
    }
    if (readNotifs.length > 0) {
      parts.push('<li class="notif-section-label notif-section-label-read" role="presentation" data-notif-section="read"><span>Read</span></li>');
      parts.push(readNotifs.map(renderNotifRow).join(''));
    }

    dom.notifList.innerHTML = parts.join('');

    refreshIcons();
    updateNotifActionButtons();

  }

  function updateNotifActionButtons() {
    const notifs = state.notifications || [];
    const unreadCount = notifs.filter(n => n && !n.read).length;
    const readCount = notifs.filter(n => n && n.read).length;

    if (dom.markAllReadBtn) {
      const disableMarkAll = unreadCount === 0;
      dom.markAllReadBtn.disabled = disableMarkAll;
      dom.markAllReadBtn.setAttribute('aria-disabled', disableMarkAll ? 'true' : 'false');
    }

    if (dom.clearReadNotifsBtn) {
      const disableClearRead = readCount === 0;
      dom.clearReadNotifsBtn.disabled = disableClearRead;
      dom.clearReadNotifsBtn.setAttribute('aria-disabled', disableClearRead ? 'true' : 'false');
    }
  }

  function updateNotifBadge() {

    const notifs = state.notifications || [];

    const unreadCount = notifs.filter(n => n && !n.read).length;

    if (dom.notifBadge) {

      if (unreadCount > 0) {

        dom.notifBadge.style.display = 'flex';

        dom.notifBadge.textContent = unreadCount > 9 ? '9+' : unreadCount;

      } else {

        dom.notifBadge.style.display = 'none';

      }

    }

    if (dom.notifUnreadCountPill) {

      dom.notifUnreadCountPill.textContent = unreadCount;

    }

    if (dom.notifBtn) {

      dom.notifBtn.setAttribute('aria-label', unreadCount > 0 ? `${unreadCount} unread notifications` : 'Notifications');

    }

    updateNotifActionButtons();

  }



  function toggleNotificationDropdown() {

    if (!dom.notifDropdown) return;

    const isShowing = dom.notifDropdown.classList.contains('show');

    if (isShowing) {

      closeNotificationDropdown();

    } else {

      closeProfileDropdown();

      openNotificationDropdown();

    }

  }



  function openNotificationDropdown() {

    if (!dom.notifDropdown) return;

    dom.notifDropdown.classList.add('show');

    if (dom.notifBtn) dom.notifBtn.setAttribute('aria-expanded', 'true');

    renderNotifications();

    updateNotifBadge();

  }



  function closeNotificationDropdown() {

    if (!dom.notifDropdown) return;

    dom.notifDropdown.classList.remove('show');

    if (dom.notifBtn) dom.notifBtn.setAttribute('aria-expanded', 'false');

  }



  function markAllNotificationsRead() {
    if (!Array.isArray(state.notifications)) return false;
    if (!ensureCloudReadyForMutation()) return false;

    const unreadItems = state.notifications.filter(n => n && !n.read);
    if (unreadItems.length === 0) return true;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const targetKeys = unreadItems.map(n => n.id);
    const mySeq = ++cloudMutationSeq;
    targetKeys.forEach(k => notifReadVersions.set(k, mySeq));

    unreadItems.forEach(n => { n.read = true; });
    renderNotifications();
    updateNotifBadge();

    const applyRevert = () => {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      targetKeys.forEach(k => {
        if (notifReadVersions.get(k) === mySeq) {
          const live = (state.notifications || []).find(n => n.id === k);
          if (live) live.read = false;
        }
      });
      renderNotifications();
      updateNotifBadge();
    };

    enqueueCloudWrite(sessionEpoch, userId, async () => {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok) {
        if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
          applyRevert();
          handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not mark notifications as read in database. Changes reverted.');
        }
        return { ok: false };
      }

      const persistedKeys = targetKeys.filter(k => persistedNotifKeys.has(k));
      if (persistedKeys.length === 0) {
        return { ok: true };
      }

      const { data, error } = await dbCtx.client
        .from('notifications')
        .update({ read: true })
        .eq('user_id', userId)
        .in('dedup_key', persistedKeys)
        .select('dedup_key');

      if ((error || !Array.isArray(data) || data.length === 0) && isSameUserSession(sessionEpoch, userId)) {
        console.warn('Mark all notifications read failed:', error ? error.message : 'Zero rows updated');
        applyRevert();
        showToast('Could not mark notifications as read in database. Changes reverted.', 'error');
        return { ok: false };
      }
      return { ok: true };
    });

    return true;
  }

  function dismissNotificationsBatch(targetIds, failToastText) {
    if (!Array.isArray(targetIds) || targetIds.length === 0 || !Array.isArray(state.notifications)) return false;
    if (!ensureCloudReadyForMutation()) return false;

    const uniqueKeys = Array.from(new Set(targetIds.map(id => String(id || '').trim()).filter(Boolean)));
    const keySet = new Set(uniqueKeys);
    const removedSnapshots = [];
    state.notifications.forEach((n, idx) => {
      if (n && keySet.has(n.id)) {
        removedSnapshots.push({ index: idx, notif: n });
      }
    });
    if (removedSnapshots.length === 0) return false;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const targetKeys = removedSnapshots.map(s => s.notif.id);
    const prevDismissedSet = new Set(state.dismissedNotifs || []);
    const newlyDismissedKeys = targetKeys.filter(k => !prevDismissedSet.has(k));
    const persistedKeys = targetKeys.filter(k => persistedNotifKeys.has(k));

    const myDismissSeq = ++cloudMutationSeq;
    targetKeys.forEach(k => notifDismissVersions.set(k, myDismissSeq));

    state.notifications = state.notifications.filter(n => n && !keySet.has(n.id));
    state.dismissedNotifs = Array.from(new Set([...(state.dismissedNotifs || []), ...targetKeys]));
    renderNotifications();
    updateNotifBadge();

    const applyRevert = () => {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      const liveIds = new Set((state.notifications || []).map(n => n.id));
      const revertDismissKeys = new Set();

      removedSnapshots
        .slice()
        .sort((a, b) => a.index - b.index)
        .forEach(({ index, notif }) => {
          if (notifDismissVersions.get(notif.id) === myDismissSeq) {
            revertDismissKeys.add(notif.id);
            if (!liveIds.has(notif.id)) {
              const insertAt = Math.min(index, state.notifications.length);
              state.notifications.splice(insertAt, 0, notif);
              liveIds.add(notif.id);
            }
          }
        });

      state.dismissedNotifs = (state.dismissedNotifs || []).filter(k => {
        if (!revertDismissKeys.has(k)) return true;
        return prevDismissedSet.has(k);
      });
      renderNotifications();
      updateNotifBadge();
    };

    enqueueCloudWrite(sessionEpoch, userId, async () => {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok) {
        if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
          applyRevert();
          handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, failToastText);
        }
        return { ok: false };
      }

      const dismissRows = targetKeys.map(k => ({ user_id: userId, dedup_key: k }));
      const { data: dismissData, error: dismissErr } = await dbCtx.client
        .from('dismissed_notifications')
        .upsert(dismissRows, { onConflict: 'user_id,dedup_key' })
        .select('dedup_key');

      if (dismissErr || !Array.isArray(dismissData) || dismissData.length < targetKeys.length) {
        if (isSameUserSession(sessionEpoch, userId)) {
          console.warn('Dismiss notifications upsert failed:', dismissErr ? dismissErr.message : 'Incomplete rows returned');
          applyRevert();
          showToast(failToastText, 'error');
        }
        return { ok: false };
      }

      if (persistedKeys.length > 0) {
        const { data: delData, error: delErr } = await dbCtx.client
          .from('notifications')
          .delete()
          .eq('user_id', userId)
          .in('dedup_key', persistedKeys)
          .select('dedup_key');

        if (delErr || !Array.isArray(delData) || delData.length < persistedKeys.length) {
          console.warn('Notification delete failed:', delErr ? delErr.message : 'Zero or partial rows deleted');
          if (newlyDismissedKeys.length > 0) {
            try {
              await dbCtx.client
                .from('dismissed_notifications')
                .delete()
                .eq('user_id', userId)
                .in('dedup_key', newlyDismissedKeys);
            } catch (_cleanupErr) {}
          }
          if (isSameUserSession(sessionEpoch, userId)) {
            applyRevert();
            showToast(failToastText, 'error');
          }
          return { ok: false };
        }
        persistedKeys.forEach(k => persistedNotifKeys.delete(k));
      }

      return { ok: true };
    });

    return true;
  }

  function clearReadNotifications() {
    if (!Array.isArray(state.notifications)) return false;
    const readIds = state.notifications.filter(n => n && n.read).map(n => n.id);
    if (readIds.length === 0) return true;
    return dismissNotificationsBatch(readIds, 'Could not clear read notifications in database. Changes reverted.');
  }

  function clearAllNotifications() {
    if (!Array.isArray(state.notifications)) return false;
    const allIds = state.notifications.filter(Boolean).map(n => n.id);
    if (allIds.length === 0) return true;
    return dismissNotificationsBatch(allIds, 'Could not clear notifications in database. Changes reverted.');
  }

  function dismissNotification(id) {
    if (!id || !Array.isArray(state.notifications)) return false;
    return dismissNotificationsBatch([id], 'Could not dismiss notification in database. Changes reverted.');
  }

  function handleNotificationClick(id) {
    if (!id || !Array.isArray(state.notifications)) return;
    const notif = state.notifications.find(n => n.id === id);
    if (!notif) return;

    if (!notif.read) {
      if (!ensureCloudReadyForMutation()) return;
      const userId = window.__wayloActiveUserId;
      const sessionEpoch = window.__wayloSessionEpoch || 0;
      const mySeq = ++cloudMutationSeq;
      notifReadVersions.set(id, mySeq);
      notif.read = true;
      renderNotifications();
      updateNotifBadge();

      const applyRevert = () => {
        if (!isSameUserSession(sessionEpoch, userId)) return;
        if (notifReadVersions.get(id) !== mySeq) return;
        const live = (state.notifications || []).find(n => n.id === id);
        if (live) live.read = false;
        renderNotifications();
        updateNotifBadge();
      };

      enqueueCloudWrite(sessionEpoch, userId, async () => {
        const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
        if (!dbCtx.ok) {
          if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
            applyRevert();
            handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not update notification status in database. Changes reverted.');
          }
          return { ok: false };
        }

        if (!persistedNotifKeys.has(id)) {
          return { ok: true };
        }

        const { data, error } = await dbCtx.client
          .from('notifications')
          .update({ read: true })
          .eq('user_id', userId)
          .eq('dedup_key', id)
          .select('id, dedup_key, read')
          .maybeSingle();

        if ((error || !data) && isSameUserSession(sessionEpoch, userId)) {
          console.warn('Notification read update failed:', error ? error.message : 'Zero rows updated');
          applyRevert();
          showToast('Could not update notification status in database. Changes reverted.', 'error');
          return { ok: false };
        }
        return { ok: true };
      });
    }

    closeNotificationDropdown();

    if (notif.targetSection) {
      const sectionEl = document.getElementById(notif.targetSection);
      if (sectionEl) {
        sectionEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        sectionEl.classList.add('highlight-section-pulse');
        setTimeout(() => sectionEl.classList.remove('highlight-section-pulse'), 2500);
      }
    }
  }



  // Profile Menu Controller

  function toggleProfileDropdown() {

    if (!dom.profileDropdown) return;

    const isShowing = dom.profileDropdown.classList.contains('show');

    if (isShowing) {

      closeProfileDropdown();

    } else {

      closeNotificationDropdown();

      openProfileDropdown();

    }

  }



  function openProfileDropdown() {

    if (!dom.profileDropdown) return;

    dom.profileDropdown.classList.add('show');

    if (dom.userProfileBtn) dom.userProfileBtn.setAttribute('aria-expanded', 'true');

    updateUserAvatar();
    updateProfileImportMenuVisibility();

  }



  function closeProfileDropdown() {

    if (!dom.profileDropdown) return;

    dom.profileDropdown.classList.remove('show');

    if (dom.userProfileBtn) dom.userProfileBtn.setAttribute('aria-expanded', 'false');

  }



  const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
  const AVATAR_ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const AVATAR_SIGNED_URL_TTL_SEC = 3600;
  const AVATAR_SIGNED_URL_REFRESH_MS = 45 * 60 * 1000;

  function normalizeAvatarMimeType(rawType) {
    const clean = String(rawType || '').toLowerCase().trim();
    if (clean === 'image/jpg') return 'image/jpeg';
    if (AVATAR_ALLOWED_MIME_TYPES.has(clean)) return clean;
    return null;
  }

  function isOwnAvatarStoragePath(avatarPath, userId) {
    return Boolean(
      userId &&
      typeof avatarPath === 'string' &&
      avatarPath.startsWith(`${userId}/`) &&
      avatarPath.length <= 512 &&
      !avatarPath.includes('..')
    );
  }

  async function createSignedAvatarUrl(client, avatarPath, userId) {
    if (!client || !client.storage || !isOwnAvatarStoragePath(avatarPath, userId)) {
      return { ok: false, reason: 'invalid_path' };
    }
    try {
      const { data, error } = await client.storage
        .from('avatars')
        .createSignedUrl(avatarPath, AVATAR_SIGNED_URL_TTL_SEC);
      const signedUrl = data && (data.signedUrl || data.signedURL) ? String(data.signedUrl || data.signedURL) : '';
      if (error || !signedUrl) {
        return { ok: false, error };
      }
      return { ok: true, signedUrl };
    } catch (err) {
      return { ok: false, error: err };
    }
  }

  async function refreshAvatarSignedUrlIfNeeded(forceRefresh = false) {
    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const targetPath = state && state.userAvatarPath ? state.userAvatarPath : null;
    if (!userId || !targetPath || !isOwnAvatarStoragePath(targetPath, userId)) {
      return { ok: false, reason: 'no_avatar_path' };
    }
    if (!forceRefresh && state.userAvatar && (Date.now() - (state.userAvatarSignedAt || 0) < AVATAR_SIGNED_URL_REFRESH_MS)) {
      return { ok: true, signedUrl: state.userAvatar };
    }
    if (state.avatarRefreshInFlight) {
      return { ok: false, reason: 'in_flight' };
    }

    state.avatarRefreshInFlight = true;
    try {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok || !isSameUserSession(sessionEpoch, userId) || state.userAvatarPath !== targetPath) {
        return { ok: false, reason: dbCtx.reason || 'session_changed' };
      }
      const res = await createSignedAvatarUrl(dbCtx.client, targetPath, userId);
      if (!isSameUserSession(sessionEpoch, userId) || state.userAvatarPath !== targetPath) {
        return { ok: false, reason: 'session_changed' };
      }
      if (!res.ok) {
        return res;
      }
      state.userAvatar = res.signedUrl;
      state.userAvatarSignedAt = Date.now();
      state.avatarSignedRetryUsed = false;
      updateUserAvatar();
      return { ok: true, signedUrl: res.signedUrl };
    } finally {
      if (isSameUserSession(sessionEpoch, userId)) {
        state.avatarRefreshInFlight = false;
      }
    }
  }

  function handleAvatarImgError(imgEl) {
    if (!imgEl || !state.userAvatarPath || !window.__wayloActiveUserId) return;
    if (!state.avatarSignedRetryUsed) {
      state.avatarSignedRetryUsed = true;
      refreshAvatarSignedUrlIfNeeded(true).then((res) => {
        if (!res || !res.ok) {
          imgEl.style.display = 'none';
        }
      });
      return;
    }
    imgEl.style.display = 'none';
  }

  function canvasToBlobAsync(canvas, mimeType, quality) {
    return new Promise((resolve) => {
      if (typeof canvas.toBlob !== 'function') {
        resolve(null);
        return;
      }
      canvas.toBlob((blob) => resolve(blob || null), mimeType, quality);
    });
  }

  async function renderCroppedAvatarBlob(canvas, preferredMime) {
    const targetMime = normalizeAvatarMimeType(preferredMime) || 'image/jpeg';
    let blob = await canvasToBlobAsync(canvas, targetMime, 0.88);
    let actualMime = blob && blob.type ? (normalizeAvatarMimeType(blob.type) || targetMime) : targetMime;
    if (!blob || blob.size === 0 || blob.size > AVATAR_MAX_BYTES || !AVATAR_ALLOWED_MIME_TYPES.has(actualMime)) {
      blob = await canvasToBlobAsync(canvas, 'image/jpeg', 0.88);
      if (blob && blob.size > AVATAR_MAX_BYTES) {
        blob = await canvasToBlobAsync(canvas, 'image/jpeg', 0.72);
      }
      actualMime = 'image/jpeg';
    }
    return { blob, mimeType: actualMime };
  }

  // Avatar Image Upload & Crop Controller

  function handleAvatarFileSelected(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    e.target.value = '';

    if (file.size > AVATAR_MAX_BYTES) {
      showToast('Image exceeds 2 MiB limit. Please select a smaller photo.', 'error');
      return;
    }

    const normalizedMime = normalizeAvatarMimeType(file.type);
    if (!normalizedMime) {
      showToast('Unsupported format. Please choose a JPEG, PNG, or WebP image.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = function(evt) {
      const dataUrl = evt.target.result;
      const img = new Image();
      img.onload = function() {
        initCropModal(img, dataUrl, normalizedMime);
      };
      img.onerror = function() {
        showToast('Corrupted or invalid image file.', 'error');
      };
      img.src = dataUrl;
    };
    reader.onerror = function() {
      showToast('Failed to read image file.', 'error');
    };
    reader.readAsDataURL(file);
  }

  function initCropModal(img, dataUrl, mimeType = 'image/jpeg') {
    if (!dom.avatarCropModal || !dom.avatarCropImage) return;

    const vpSize = 200;
    const natW = img.naturalWidth || 200;
    const natH = img.naturalHeight || 200;
    const baseScale = Math.max(vpSize / natW, vpSize / natH);

    state.avatarCrop = {
      img: img,
      dataUrl: dataUrl,
      mimeType: normalizeAvatarMimeType(mimeType) || 'image/jpeg',
      naturalWidth: natW,
      naturalHeight: natH,
      baseScale: baseScale,
      scale: baseScale,
      zoom: 1.0,
      offsetX: 0,
      offsetY: 0,
      isDragging: false,
      startPointerX: 0,
      startPointerY: 0,
      startOffsetX: 0,
      startOffsetY: 0
    };

    dom.avatarCropImage.src = dataUrl;
    if (dom.avatarZoomSlider) {
      dom.avatarZoomSlider.value = '1';
      dom.avatarZoomSlider.style.background = 'linear-gradient(to right, #9373C8 0%, #9373C8 0%, #E8E2F2 0%, #E8E2F2 100%)';
    }
    clampCropOffsets();
    updateCropTransform();
    refreshIcons();

    closeProfileDropdown();
    dom.avatarCropModal.classList.add('show');
    dom.avatarCropModal.setAttribute('aria-hidden', 'false');
  }



  function clampCropOffsets() {
    if (!state.avatarCrop) return;
    const c = state.avatarCrop;
    const vpSize = 200;
    const renderedW = (c.naturalWidth || 200) * c.baseScale * c.zoom;
    const renderedH = (c.naturalHeight || 200) * c.baseScale * c.zoom;
    const maxOffsetX = Math.max(0, (renderedW - vpSize) / 2);
    const maxOffsetY = Math.max(0, (renderedH - vpSize) / 2);
    c.offsetX = Math.max(-maxOffsetX, Math.min(maxOffsetX, c.offsetX || 0));
    c.offsetY = Math.max(-maxOffsetY, Math.min(maxOffsetY, c.offsetY || 0));
  }



  function updateCropTransform() {

    if (!dom.avatarCropImage || !state.avatarCrop) return;

    const c = state.avatarCrop;

    c.scale = c.baseScale * c.zoom;

    dom.avatarCropImage.style.transform = `translate(-50%, -50%) translate(${c.offsetX}px, ${c.offsetY}px) scale(${c.scale})`;

  }



  function closeAvatarCropModal() {

    if (!dom.avatarCropModal) return;

    dom.avatarCropModal.classList.remove('show');

    dom.avatarCropModal.setAttribute('aria-hidden', 'true');

    if (dom.avatarCropViewport) {
      dom.avatarCropViewport.classList.remove('is-dragging');
    }
    if (dom.avatarCropStageContainer) {
      dom.avatarCropStageContainer.classList.remove('is-dragging');
    }

    if (state.avatarCrop) {
      state.avatarCrop.isDragging = false;
      state.avatarCrop.img = null;
    }

  }



  async function saveCroppedAvatar() {
    if (!state.avatarCrop || !state.avatarCrop.img) return false;
    if (!ensureCloudReadyForMutation()) return false;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const c = state.avatarCrop;

    if (dom.saveAvatarCropBtn) {
      dom.saveAvatarCropBtn.disabled = true;
      dom.saveAvatarCropBtn.textContent = 'Saving...';
    }

    try {
      const canvas = document.createElement('canvas');
      const outSize = 160;
      canvas.width = outSize;
      canvas.height = outSize;
      const ctx = canvas.getContext('2d');

      ctx.beginPath();
      ctx.arc(outSize / 2, outSize / 2, outSize / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();

      const vpSize = 200;
      const sFactor = outSize / vpSize;
      const drawnW = c.naturalWidth * c.baseScale * c.zoom * sFactor;
      const drawnH = c.naturalHeight * c.baseScale * c.zoom * sFactor;
      const drawnX = (outSize / 2) - (drawnW / 2) + (c.offsetX * sFactor);
      const drawnY = (outSize / 2) - (drawnH / 2) + (c.offsetY * sFactor);

      ctx.drawImage(c.img, drawnX, drawnY, drawnW, drawnH);

      const { blob, mimeType } = await renderCroppedAvatarBlob(canvas, c.mimeType);
      if (!isSameUserSession(sessionEpoch, userId)) return false;

      if (!blob || blob.size === 0) {
        showToast('Could not encode avatar image.', 'error');
        return false;
      }
      if (blob.size > AVATAR_MAX_BYTES) {
        showToast('Cropped image exceeds 2 MiB limit.', 'error');
        return false;
      }

      const ext = mimeType === 'image/png' ? 'png' : (mimeType === 'image/webp' ? 'webp' : 'jpg');
      const nextPath = `${userId}/avatar-${generateUuid()}.${ext}`;
      const previewDataUrl = canvas.toDataURL(mimeType, 0.88);

      const prevAvatarUrl = state.userAvatar;
      const prevAvatarPath = state.userAvatarPath;
      const prevSignedAt = state.userAvatarSignedAt || 0;
      const myAvatarSeq = ++cloudMutationSeq;
      profileAvatarVersion = myAvatarSeq;

      state.userAvatar = previewDataUrl;
      state.userAvatarPath = nextPath;
      state.userAvatarSignedAt = Date.now();
      state.avatarSignedRetryUsed = false;

      updateUserAvatar();
      closeAvatarCropModal();

      const applyRevert = () => {
        if (!isSameUserSession(sessionEpoch, userId)) return;
        if (profileAvatarVersion !== myAvatarSeq) return;
        state.userAvatar = prevAvatarUrl;
        state.userAvatarPath = prevAvatarPath;
        state.userAvatarSignedAt = prevSignedAt;
        updateUserAvatar();
      };

      const outcome = await enqueueCloudWrite(sessionEpoch, userId, async () => {
        const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
        if (!dbCtx.ok) {
          if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
            applyRevert();
            handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not upload profile picture. Previous avatar restored.');
          }
          return { ok: false };
        }

        const { error: uploadError } = await dbCtx.client.storage
          .from('avatars')
          .upload(nextPath, blob, { contentType: mimeType, upsert: false });

        if (!isSameUserSession(sessionEpoch, userId)) {
          if (!uploadError) {
            try { await dbCtx.client.storage.from('avatars').remove([nextPath]); } catch (_cleanupErr) {}
          }
          return { ok: false, reason: 'session_changed' };
        }

        if (uploadError) {
          console.warn('Avatar storage upload failed:', uploadError.message || uploadError);
          applyRevert();
          showToast('Could not upload profile picture. Previous avatar restored.', 'error');
          return { ok: false, reason: 'upload_failed' };
        }

        const { data: profData, error: profErr } = await persistProfilePatch(
          dbCtx.client,
          userId,
          { avatar_path: nextPath },
          'user_id, avatar_path'
        );

        if (!isSameUserSession(sessionEpoch, userId)) {
          return { ok: false, reason: 'session_changed' };
        }

        if (profErr || !profData) {
          console.warn('Profile avatar_path update failed:', profErr ? profErr.message : 'Zero rows updated');
          try { await dbCtx.client.storage.from('avatars').remove([nextPath]); } catch (_cleanupErr) {}
          applyRevert();
          showToast('Could not save profile picture in database. Previous avatar restored.', 'error');
          return { ok: false, reason: 'db_update_failed' };
        }

        const signedRes = await createSignedAvatarUrl(dbCtx.client, nextPath, userId);
        if (isSameUserSession(sessionEpoch, userId) && profileAvatarVersion === myAvatarSeq) {
          if (signedRes.ok) {
            state.userAvatar = signedRes.signedUrl;
            state.userAvatarSignedAt = Date.now();
            state.avatarSignedRetryUsed = false;
            updateUserAvatar();
          }
        }

        // Remove previous avatar object only after new upload + DB pointer update both succeeded
        if (prevAvatarPath && prevAvatarPath !== nextPath && isOwnAvatarStoragePath(prevAvatarPath, userId)) {
          try {
            await dbCtx.client.storage.from('avatars').remove([prevAvatarPath]);
          } catch (cleanupErr) {
            console.warn('Old avatar cleanup warning:', cleanupErr);
          }
        }

        return { ok: true, avatarPath: nextPath };
      });

      return Boolean(outcome && outcome.ok);
    } catch (err) {
      console.error('Failed to crop avatar:', err);
      if (isSameUserSession(sessionEpoch, userId)) {
        showToast('Could not save avatar image.', 'error');
      }
      return false;
    } finally {
      if (dom.saveAvatarCropBtn) {
        dom.saveAvatarCropBtn.disabled = false;
        dom.saveAvatarCropBtn.textContent = 'Save Photo';
      }
    }
  }

  function removeProfilePicture() {
    if (!ensureCloudReadyForMutation()) return false;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const prevAvatarUrl = state.userAvatar;
    const prevAvatarPath = state.userAvatarPath;
    const prevSignedAt = state.userAvatarSignedAt || 0;
    const myAvatarSeq = ++cloudMutationSeq;
    profileAvatarVersion = myAvatarSeq;

    state.userAvatar = null;
    state.userAvatarPath = null;
    state.userAvatarSignedAt = 0;
    state.avatarSignedRetryUsed = false;
    updateUserAvatar();
    closeProfileDropdown();

    const applyRevert = () => {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      if (profileAvatarVersion !== myAvatarSeq) return;
      state.userAvatar = prevAvatarUrl;
      state.userAvatarPath = prevAvatarPath;
      state.userAvatarSignedAt = prevSignedAt;
      updateUserAvatar();
    };

    enqueueCloudWrite(sessionEpoch, userId, async () => {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok) {
        if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
          applyRevert();
          handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not remove profile picture. Previous avatar restored.');
        }
        return { ok: false };
      }

      const { data: profData, error: profErr } = await persistProfilePatch(
        dbCtx.client,
        userId,
        { avatar_path: null },
        'user_id, avatar_path'
      );

      if ((profErr || !profData) && isSameUserSession(sessionEpoch, userId)) {
        console.warn('Remove avatar DB update failed:', profErr ? profErr.message : 'Zero rows updated');
        applyRevert();
        showToast('Could not remove profile picture. Previous avatar restored.', 'error');
        return { ok: false };
      }

      if (prevAvatarPath && isOwnAvatarStoragePath(prevAvatarPath, userId)) {
        try {
          await dbCtx.client.storage.from('avatars').remove([prevAvatarPath]);
        } catch (cleanupErr) {
          console.warn('Avatar storage delete warning:', cleanupErr);
        }
      }
      return { ok: true };
    });

    return true;
  }







  // ==========================================================================



  // 5. Daily Motivational Quotes Controller (Date-Based Deterministic Hash)



  // ==========================================================================







  function getDailyQuote(d = new Date()) {



    const dateStr = DateUtils.getLocalDateString(d);



    let hash = 0;



    for (let i = 0; i < dateStr.length; i++) {



      hash = ((hash << 5) - hash) + dateStr.charCodeAt(i);



      hash |= 0;



    }



    const index = Math.abs(hash) % QUOTES.length;



    return QUOTES[index];



  }







  function renderDailyQuote(forceNext = false) {



    let quote;



    if (forceNext) {



      const randIdx = Math.floor(Math.random() * QUOTES.length);



      quote = QUOTES[randIdx];



    } else {



      quote = getDailyQuote();



    }







    if (dom.quoteText) dom.quoteText.textContent = quote.text;



    if (dom.quoteAuthor) dom.quoteAuthor.textContent = quote.author;



    if (dom.quoteDayTag) {



      const now = new Date();



      dom.quoteDayTag.textContent = `Reflection for ${now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;



    }



  }







  // ==========================================================================



  // 6. Floating Islands 2D Game Engine (Dynamic Platform Architecture)



  // ==========================================================================









  // ==========================================================================
  // Supabase PostgreSQL Persistence Helpers (Tasks, Journeys, Completions, Settings)
  // ==========================================================================

  let cloudWriteChain = Promise.resolve();
  const inFlightTaskToggleIds = new Set();
  const inFlightHabitToggleIds = new Set();
  const inFlightAiHabitAdds = new Set();
  const inFlightAiJourneyStepAdds = new Set();
  const recordedFocusClientIds = new Set();
  const persistedAiConversationIds = new Set();
  const persistedAiMessageKeys = new Set();
  const inFlightAiRetryIds = new Set();
  const persistedNotifKeys = new Set();
  const inFlightNotifInsertKeys = new Set();
  const deletedAiConversationIds = new Set();
  let pendingQueueRetryTimerId = null;
  let pendingQueueFlushPromise = null;
  let cloudTasksReady = false;
  let cloudLoadState = 'idle'; // 'idle' | 'loading' | 'ready' | 'error'

  let cloudMutationSeq = 0;
  const taskEditVersions = new Map();
  const taskCompletionVersions = new Map();
  const taskDeleteVersions = new Map();
  const habitEditVersions = new Map();
  const habitCompletionVersions = new Map();
  const habitDeleteVersions = new Map();
  const journeyRenameVersions = new Map();
  const journeyCollapseVersions = new Map();
  const journeyDeleteVersions = new Map();
  const aiConversationRenameVersions = new Map();
  const aiConversationDeleteVersions = new Map();
  const notifReadVersions = new Map();
  const notifDismissVersions = new Map();
  let activeJourneySelectionVersion = 0;
  let quickTasksCollapseVersion = 0;
  let aiPersonalizationVersion = 0;
  let profileNameVersion = 0;
  let profileAvatarVersion = 0;

  function resetCloudMutationState() {
    cloudLoadState = 'idle';
    cloudTasksReady = false;
    inFlightTaskToggleIds.clear();
    inFlightHabitToggleIds.clear();
    inFlightAiHabitAdds.clear();
    inFlightAiJourneyStepAdds.clear();
    recordedFocusClientIds.clear();
    persistedAiConversationIds.clear();
    persistedAiMessageKeys.clear();
    inFlightAiRetryIds.clear();
    persistedNotifKeys.clear();
    inFlightNotifInsertKeys.clear();
    deletedAiConversationIds.clear();
    if (pendingQueueRetryTimerId !== null) {
      clearTimeout(pendingQueueRetryTimerId);
      pendingQueueRetryTimerId = null;
    }
    pendingQueueFlushPromise = null;
    taskEditVersions.clear();
    taskCompletionVersions.clear();
    taskDeleteVersions.clear();
    habitEditVersions.clear();
    habitCompletionVersions.clear();
    habitDeleteVersions.clear();
    journeyRenameVersions.clear();
    journeyCollapseVersions.clear();
    journeyDeleteVersions.clear();
    aiConversationRenameVersions.clear();
    aiConversationDeleteVersions.clear();
    notifReadVersions.clear();
    notifDismissVersions.clear();
    activeJourneySelectionVersion = 0;
    quickTasksCollapseVersion = 0;
    aiPersonalizationVersion = 0;
    profileNameVersion = 0;
    profileAvatarVersion = 0;
  }

  function ensureCloudReadyForMutation() {
    if (!window.__wayloActiveUserId) return false;
    if (cloudLoadState === 'loading') {
      showToast('Loading your workspace from database. Please wait a moment.', 'info');
      return false;
    }
    if (!cloudTasksReady || cloudLoadState !== 'ready') {
      showToast('Tasks and journeys are not synced with the database yet. Please wait or refresh.', 'error');
      return false;
    }
    return true;
  }

  function generateUuid() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : ((r & 0x3) | 0x8);
      return v.toString(16);
    });
  }

  function normalizeDeadlineDate(val) {
    if (typeof val !== 'string') return null;
    const trimmed = val.trim().slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
  }

  function isSameUserSession(sessionEpoch, userId) {
    return Boolean(userId) &&
      (window.__wayloSessionEpoch || 0) === sessionEpoch &&
      window.__wayloActiveUserId === userId;
  }

  function getSupabaseClientSync() {
    if (typeof window === 'undefined' || !window.WayloSupabase) return null;
    if (typeof window.WayloSupabase.getClient === 'function') {
      return window.WayloSupabase.getClient();
    }
    return null;
  }

  async function getAuthenticatedDbContext(sessionEpoch, userId) {
    if (!isSameUserSession(sessionEpoch, userId)) {
      return { ok: false, reason: 'session_changed' };
    }
    let client = getSupabaseClientSync();
    if (!client && typeof window !== 'undefined' && window.WayloSupabase && typeof window.WayloSupabase.initAsync === 'function') {
      try {
        client = await window.WayloSupabase.initAsync();
      } catch (_initErr) {
        client = null;
      }
    }
    if (!isSameUserSession(sessionEpoch, userId)) {
      return { ok: false, reason: 'session_changed' };
    }
    if (!client || !client.auth) {
      return { ok: false, reason: 'client_unavailable' };
    }
    try {
      const { data, error } = await client.auth.getSession();
      if (!isSameUserSession(sessionEpoch, userId)) {
        return { ok: false, reason: 'session_changed' };
      }
      const sessionUserId = data && data.session && data.session.user ? data.session.user.id : null;
      if (error || !sessionUserId || sessionUserId !== userId) {
        return { ok: false, reason: 'unauthenticated' };
      }
    } catch (_err) {
      if (!isSameUserSession(sessionEpoch, userId)) {
        return { ok: false, reason: 'session_changed' };
      }
      return { ok: false, reason: 'client_unavailable' };
    }
    return { ok: true, client, userId };
  }

  function handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, fallbackToastMessage) {
    if (!dbCtx || dbCtx.ok) return false;
    if (dbCtx.reason === 'session_changed' || !isSameUserSession(sessionEpoch, userId)) {
      return true;
    }
    if (dbCtx.reason === 'unauthenticated') {
      console.warn('Database write aborted: authentication session missing or mismatched.');
      if (window.WayloAuth && typeof window.WayloAuth.handleSessionExpired === 'function') {
        window.WayloAuth.handleSessionExpired('Your session has expired. Please sign in again.');
      } else {
        showToast('Your session has expired. Please sign in again.', 'error');
      }
      return true;
    }
    console.warn('Database write aborted: Supabase client unavailable.');
    showToast(fallbackToastMessage || 'Database connection is unavailable. Changes reverted.', 'error');
    return true;
  }

  function enqueueCloudWrite(sessionEpoch, userId, taskFn) {
    cloudWriteChain = cloudWriteChain
      .catch(() => {})
      .then(async () => {
        if (!isSameUserSession(sessionEpoch, userId)) {
          return { ok: false, reason: 'session_changed' };
        }
        try {
          return await taskFn();
        } catch (err) {
          console.warn('Unexpected queued cloud write error:', err);
          return { ok: false, reason: 'unexpected_error' };
        }
      });
    return cloudWriteChain;
  }

  function persistProfilePatch(client, userId, patch, selectCols = 'user_id, display_name, avatar_path') {
    const payload = Object.assign({ user_id: userId }, patch || {});
    return client
      .from('profiles')
      .upsert(payload, { onConflict: 'user_id' })
      .select(selectCols)
      .maybeSingle();
  }

  function persistUserSettingsPatch(client, userId, patch, selectCols = 'user_id, active_journey_id, quick_tasks_collapsed, ai_personalization_enabled') {
    const payload = Object.assign({ user_id: userId }, patch || {});
    return client
      .from('user_settings')
      .upsert(payload, { onConflict: 'user_id' })
      .select(selectCols)
      .maybeSingle();
  }

  function mapDbJourneyToApp(row, fallbackIdx = 0) {
    return {
      id: row.id,
      clientId: row.client_id || row.id,
      title: String(row.title || 'Untitled Journey'),
      isCollapsed: Boolean(row.is_collapsed),
      sortOrder: Number.isFinite(row.sort_order) ? row.sort_order : fallbackIdx,
      createdAt: row.created_at || new Date().toISOString()
    };
  }

  function normalizeTaskCategory(cat) {
    const validTaskCats = ['learning', 'coding', 'work', 'personal', 'health', 'fitness', 'reading', 'planning', 'creativity', 'finance', 'wellness'];
    const raw = String(cat || '').toLowerCase().trim();
    if (validTaskCats.includes(raw) || CATEGORIES[raw]) return raw;
    return normalizeCategory(cat);
  }

  function mapDbTaskToApp(row, fallbackIdx = 0) {
    return {
      id: row.id,
      clientId: row.client_id || row.id,
      title: String(row.title || 'Untitled Task'),
      category: normalizeTaskCategory(row.category),
      time: row.scheduled_time_label || 'Anytime',
      priority: normalizePriority(row.priority),
      completed: Boolean(row.completed),
      completedAt: row.completed_at || null,
      completedDate: row.completed_date ? String(row.completed_date).slice(0, 10) : null,
      journeyId: row.journey_id || null,
      deadline: normalizeDeadlineDate(row.deadline),
      deadlineTime: row.deadline_time || null,
      durationMinutes: row.duration_minutes !== undefined ? row.duration_minutes : null,
      sortOrder: Number.isFinite(row.sort_order) ? row.sort_order : fallbackIdx,
      createdAt: row.created_at || null
    };
  }

  function mapDbCompletionToApp(row) {
    return {
      id: row.task_id || row.client_task_id || row.id,
      completionRowId: row.id,
      title: String(row.title_snapshot || 'Untitled Task'),
      date: row.completed_date ? String(row.completed_date).slice(0, 10) : DateUtils.getLocalDateString(),
      timestamp: row.completed_at ? new Date(row.completed_at).getTime() : Date.now()
    };
  }

  function syncGlobalTaskAliases() {
    tasks = state.tasks;
    journeys = state.journeys;
    activeJourneyId = state.activeJourneyId;
    habits = state.habits;
  }

  function normalizeHabitFrequency(freq) {
    const raw = String(freq || 'daily').toLowerCase().trim();
    if (raw === 'weekdays' || raw === 'weekends' || raw === 'daily') return raw;
    return 'daily';
  }

  function mapDbHabitToApp(row, completionsByHabitId, fallbackIdx = 0) {
    const historySet = completionsByHabitId && completionsByHabitId.get(row.id);
    const completionHistory = historySet
      ? Array.from(historySet).sort()
      : [];
    const mapped = {
      id: row.id,
      clientId: row.client_id || row.id,
      name: String(row.name || 'Unnamed Habit'),
      category: normalizeCategory(row.category),
      frequency: normalizeHabitFrequency(row.frequency),
      completionHistory,
      longestStreak: Math.max(0, Number(row.longest_streak) || 0),
      sortOrder: Number.isFinite(row.sort_order) ? row.sort_order : fallbackIdx,
      createdAt: row.created_at || null
    };
    mapped.longestStreak = Math.max(
      mapped.longestStreak,
      calculateHabitStreak(mapped),
      calculateLongestStreak(mapped)
    );
    return mapped;
  }

  function getNextHabitSortOrder() {
    return (state.habits || []).reduce(
      (max, h, idx) => Math.max(max, Number.isFinite(h.sortOrder) ? h.sortOrder : idx),
      -1
    ) + 1;
  }

  function normalizeFocusMode(mode) {
    const raw = String(mode || 'pomodoro').toLowerCase().trim();
    if (raw === 'pomodoro' || raw === 'deepwork' || raw === 'custom') return raw;
    return 'custom';
  }

  function mapDbFocusSessionToApp(row) {
    const clientId = row.client_id || row.id;
    return {
      id: row.id,
      clientId,
      date: normalizeDeadlineDate(row.session_date) || DateUtils.getLocalDateString(),
      minutes: Math.max(0, Math.round(Number(row.minutes) || 0)),
      mode: normalizeFocusMode(row.mode),
      pendingSync: false,
      syncFailed: false,
      createdAt: row.created_at || null
    };
  }

  // ==========================================================================
  // Safe Optional One-Time Legacy localStorage Data Migration
  // ==========================================================================
  const LEGACY_MIGRATION_STATE_PREFIX = 'waylo_legacy_migration_v1:';
  const LEGACY_SENSITIVE_KEY_RE = /^(password|pass|token|access_token|refresh_token|apikey|api_key|secret|authorization|auth|credential|dashboard_context)$/i;
  const LEGACY_SECRET_VALUE_RE = /(?:^|\s)(?:Bearer\s+[A-Za-z0-9\-._~+/]+=*|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}|AIza[0-9A-Za-z\-_]{25,}|sk-[A-Za-z0-9\-_]{20,})(?:\s|$)/;

  let legacyImportInFlight = false;
  let lastLegacyFailedRecords = [];

  function deriveLegacyUuid(userId, kind, stableKey) {
    const input = `${String(userId || '').trim()}:${String(kind || '')}:${String(stableKey || '')}`;
    const seeds = [0x811c9dc5, 0x9e3779b1, 0x85ebca6b, 0xc2b2ae35];
    const bytes = new Uint8Array(16);
    for (let s = 0; s < 4; s++) {
      let h = seeds[s] >>> 0;
      for (let i = 0; i < input.length; i++) {
        h ^= input.charCodeAt(i);
        h = Math.imul(h, 0x01000193) >>> 0;
        h = ((h << 5) | (h >>> 27)) >>> 0;
      }
      // Finalize avalanche
      h ^= h >>> 16;
      h = Math.imul(h, 0x7feb352d) >>> 0;
      h ^= h >>> 15;
      h = Math.imul(h, 0x846ca68b) >>> 0;
      h ^= h >>> 16;
      bytes[s * 4] = (h >>> 24) & 0xff;
      bytes[s * 4 + 1] = (h >>> 16) & 0xff;
      bytes[s * 4 + 2] = (h >>> 8) & 0xff;
      bytes[s * 4 + 3] = h & 0xff;
    }
    bytes[6] = (bytes[6] & 0x0f) | 0x40; // UUID v4 format bits
    bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC 4122 variant bits
    const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
  }

  function sanitizeLegacyText(raw, maxLen = 2000) {
    if (typeof raw !== 'string') return '';
    const clean = raw.replace(/\0/g, '').trim().slice(0, maxLen);
    if (!clean) return '';
    if (LEGACY_SECRET_VALUE_RE.test(clean)) {
      return '[redacted sensitive text]';
    }
    return clean;
  }

  function stripSensitiveLegacyKeysDeep(value, depth = 0) {
    if (depth > 5 || value === null || value === undefined) return value;
    if (typeof value === 'string') return sanitizeLegacyText(value, 4000);
    if (typeof value !== 'object') return value;
    if (Array.isArray(value)) {
      return value.slice(0, 100).map(v => stripSensitiveLegacyKeysDeep(v, depth + 1));
    }
    const out = {};
    Object.keys(value).forEach(k => {
      if (LEGACY_SENSITIVE_KEY_RE.test(k)) return;
      out[k] = stripSensitiveLegacyKeysDeep(value[k], depth + 1);
    });
    return out;
  }

  function safeReadLegacyJson(exactKey) {
    if (!exactKey || exactKey.startsWith('waylo_u_') || exactKey.startsWith('waylo_pending_write_queue_v1:')) {
      return null;
    }
    try {
      const raw = localStorage.getItem(exactKey);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (_err) {
      return null;
    }
  }

  function getLegacyMigrationStateKey(userId) {
    const cleanUid = typeof userId === 'string' ? userId.trim() : '';
    if (!cleanUid) return null;
    return `${LEGACY_MIGRATION_STATE_PREFIX}${cleanUid}`;
  }

  function loadUserLegacyMigrationState(userId) {
    const key = getLegacyMigrationStateKey(userId);
    const empty = { version: 1, succeededKeys: [], failedRecords: [], completedAt: null };
    if (!key) return empty;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return empty;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return empty;
      return {
        version: 1,
        succeededKeys: Array.isArray(parsed.succeededKeys) ? parsed.succeededKeys.filter(Boolean) : [],
        failedRecords: Array.isArray(parsed.failedRecords) ? parsed.failedRecords.filter(Boolean) : [],
        completedAt: parsed.completedAt || null
      };
    } catch (_err) {
      return empty;
    }
  }

  function saveUserLegacyMigrationState(userId, nextState) {
    const key = getLegacyMigrationStateKey(userId);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify({
        version: 1,
        succeededKeys: Array.from(new Set(nextState.succeededKeys || [])),
        failedRecords: Array.isArray(nextState.failedRecords) ? nextState.failedRecords : [],
        completedAt: nextState.completedAt || null
      }));
    } catch (_err) {}
  }

  function isUnmodifiedDemoStep(t) {
    if (!t || typeof t !== 'object') return false;
    return DEFAULT_JOURNEY_SEED_STEPS.some(seed =>
      seed.id === t.id &&
      seed.journeyId === t.journeyId &&
      seed.title === t.title &&
      seed.category === (t.category || seed.category) &&
      seed.time === (t.time || seed.time) &&
      seed.priority === (t.priority || seed.priority) &&
      Boolean(seed.completed) === Boolean(t.completed)
    );
  }

  function isUnmodifiedDemoTask(t) {
    if (!t || typeof t !== 'object') return false;
    if (t.journeyId) return isUnmodifiedDemoStep(t);
    return DEFAULT_TASKS.some(seed =>
      seed.id === t.id &&
      seed.title === t.title &&
      seed.category === (t.category || seed.category) &&
      seed.time === (t.time || seed.time) &&
      seed.priority === (t.priority || seed.priority) &&
      Boolean(seed.completed) === Boolean(t.completed)
    );
  }

  function isUnmodifiedDemoHabit(h) {
    if (!h || typeof h !== 'object') return false;
    const histLen = Array.isArray(h.completionHistory) ? h.completionHistory.length : 0;
    const longest = Number(h.longestStreak || h.longest_streak) || 0;
    return DEFAULT_HABITS.some(seed =>
      seed.id === h.id &&
      seed.name === h.name &&
      seed.category === (h.category || seed.category) &&
      normalizeHabitFrequency(h.frequency) === seed.frequency &&
      histLen <= 1 &&
      longest <= 1
    );
  }

  function inspectLegacyMigrationData(userId = window.__wayloActiveUserId) {
    const cleanUid = typeof userId === 'string' ? userId.trim() : '';
    const migState = loadUserLegacyMigrationState(cleanUid);
    const succeededSet = new Set(migState.succeededKeys || []);
    const failedKeySet = new Set((migState.failedRecords || []).map(f => f && f.importKey).filter(Boolean));

    const existingJourneyByClientId = new Map();
    (state.journeys || []).forEach(j => {
      if (j && (j.clientId || j.id)) existingJourneyByClientId.set(String(j.clientId || j.id), j.id);
    });
    const existingTaskByClientId = new Map();
    (state.tasks || []).forEach(t => {
      if (t && (t.clientId || t.id)) existingTaskByClientId.set(String(t.clientId || t.id), t);
    });
    const existingHabitByClientId = new Map();
    (state.habits || []).forEach(h => {
      if (h && (h.clientId || h.id)) existingHabitByClientId.set(String(h.clientId || h.id), h);
    });
    const existingTaskCompTaskIds = new Set();
    (state.analytics && Array.isArray(state.analytics.taskCompletions) ? state.analytics.taskCompletions : []).forEach(tc => {
      if (tc && tc.id) existingTaskCompTaskIds.add(String(tc.id));
    });
    const existingFocusClientIds = new Set();
    (state.analytics && Array.isArray(state.analytics.focusSessions) ? state.analytics.focusSessions : []).forEach(fs => {
      if (fs && (fs.clientId || fs.id)) existingFocusClientIds.add(String(fs.clientId || fs.id));
    });
    const existingConvByClientId = new Map();
    (state.conversations || []).forEach(c => {
      if (c && c.persistedInCloud && (c.clientId || c.id)) existingConvByClientId.set(String(c.clientId || c.id), c);
    });

    const rawTasks = safeReadLegacyJson(STORAGE_KEYS.TASKS);
    const rawJourneys = safeReadLegacyJson(STORAGE_KEYS.JOURNEYS);
    const rawActiveJourneyId = safeReadLegacyJson(STORAGE_KEYS.ACTIVE_JOURNEY_ID);
    const rawHabits = safeReadLegacyJson(STORAGE_KEYS.HABITS);
    const rawAnalytics = safeReadLegacyJson(STORAGE_KEYS.ANALYTICS);
    const rawConvs = safeReadLegacyJson(STORAGE_KEYS.AI_CONVERSATIONS);
    const rawSingleChat = safeReadLegacyJson(STORAGE_KEYS.AI_CHAT);

    const parsedTasksArr = Array.isArray(rawTasks) ? rawTasks : [];
    const customTaskItems = [];
    const customStepJourneyIds = new Set();
    const nonDemoLegacyTaskIds = new Set();

    parsedTasksArr.forEach((t, idx) => {
      if (!t || typeof t !== 'object') return;
      if (isUnmodifiedDemoTask(t)) return;
      const title = sanitizeLegacyText(t.title, 300);
      if (!title) return;
      const rawId = String(t.id || t.clientId || `idx-${idx}`);
      const clientId = `legacy-task:${rawId}`;
      const importKey = `task:${clientId}`;
      nonDemoLegacyTaskIds.add(rawId);
      if (t.journeyId) customStepJourneyIds.add(String(t.journeyId));

      const alreadyInCloud = existingTaskByClientId.has(clientId);
      if (succeededSet.has(importKey) || alreadyInCloud) return;

      const completed = Boolean(t.completed);
      let completedAtIso = null;
      let completedDateStr = null;
      if (completed) {
        const parsedAt = t.completedAt ? new Date(t.completedAt) : null;
        completedAtIso = parsedAt && !isNaN(parsedAt.getTime()) ? parsedAt.toISOString() : new Date().toISOString();
        completedDateStr = normalizeDeadlineDate(t.completedDate) || DateUtils.getLocalDateString(parsedAt && !isNaN(parsedAt.getTime()) ? parsedAt : new Date());
      }
      const rawDeadlineTime = typeof t.deadlineTime === 'string' && /^\d{2}:\d{2}(:\d{2})?$/.test(t.deadlineTime.trim())
        ? t.deadlineTime.trim()
        : null;
      const durNum = Number(t.durationMinutes);
      customTaskItems.push({
        importKey,
        categoryKey: 'tasks',
        label: title,
        legacyId: rawId,
        clientId,
        id: cleanUid ? deriveLegacyUuid(cleanUid, 'task', clientId) : rawId,
        legacyJourneyId: t.journeyId ? String(t.journeyId) : null,
        journeyClientId: t.journeyId ? `legacy-journey:${String(t.journeyId)}` : null,
        title,
        category: normalizeTaskCategory(t.category),
        scheduledTimeLabel: sanitizeLegacyText(String(t.time || 'Anytime'), 60) || 'Anytime',
        priority: normalizePriority(t.priority),
        deadline: normalizeDeadlineDate(t.deadline),
        deadlineTime: rawDeadlineTime,
        durationMinutes: Number.isFinite(durNum) && durNum >= 0 && durNum <= 1440 ? Math.round(durNum) : null,
        completed,
        completedAt: completedAtIso,
        completedDate: completedDateStr,
        sortOrder: Number.isFinite(t.sortOrder) ? t.sortOrder : idx,
        createdAt: t.createdAt && !isNaN(new Date(t.createdAt).getTime()) ? new Date(t.createdAt).toISOString() : null
      });
    });

    const parsedJourneysArr = Array.isArray(rawJourneys) ? rawJourneys : [];
    const customJourneys = [];
    parsedJourneysArr.forEach((j, idx) => {
      if (!j || typeof j !== 'object') return;
      const rawId = String(j.id || j.clientId || `idx-${idx}`);
      const title = sanitizeLegacyText(j.title, 200);
      if (!title) return;
      const isSeedJourney = rawId === 'journey-1' && title === 'Peak Expedition' && !customStepJourneyIds.has('journey-1');
      if (isSeedJourney) return;
      const clientId = `legacy-journey:${rawId}`;
      const importKey = `journey:${clientId}`;
      if (succeededSet.has(importKey) || existingJourneyByClientId.has(clientId)) return;

      customJourneys.push({
        importKey,
        categoryKey: 'journeys',
        label: title,
        legacyId: rawId,
        clientId,
        id: cleanUid ? deriveLegacyUuid(cleanUid, 'journey', clientId) : rawId,
        title,
        isCollapsed: Boolean(j.isCollapsed),
        sortOrder: Number.isFinite(j.sortOrder) ? j.sortOrder : idx,
        isLegacyActive: rawActiveJourneyId && String(rawActiveJourneyId) === rawId,
        createdAt: j.createdAt && !isNaN(new Date(j.createdAt).getTime()) ? new Date(j.createdAt).toISOString() : null
      });
    });

    const parsedAnalytics = rawAnalytics && typeof rawAnalytics === 'object' ? rawAnalytics : {};
    const rawFocusArr = Array.isArray(parsedAnalytics.focusSessions) ? parsedAnalytics.focusSessions : [];
    const hasDemoFocusSeedPair =
      rawFocusArr.some(f => f && f.date === '2026-10-22' && Number(f.minutes) === 50 && !f.mode && !f.id && !f.clientId) &&
      rawFocusArr.some(f => f && f.date === '2026-10-21' && Number(f.minutes) === 35 && !f.mode && !f.id && !f.clientId);

    const customFocusSessions = [];
    rawFocusArr.forEach((fs, idx) => {
      if (!fs || typeof fs !== 'object') return;
      const dateStr = normalizeDeadlineDate(fs.date) || (fs.createdAt && !isNaN(new Date(fs.createdAt).getTime()) ? DateUtils.getLocalDateString(new Date(fs.createdAt)) : null);
      const mins = Math.round(Number(fs.minutes) || 0);
      if (!dateStr || mins <= 0 || mins > 1440) return;
      if (
        !fs.id &&
        !fs.clientId &&
        !fs.mode &&
        (
          (dateStr === '2026-10-22' && mins === 50) ||
          (dateStr === '2026-10-21' && mins === 35) ||
          (hasDemoFocusSeedPair && mins === 25)
        )
      ) {
        return;
      }
      const mode = fs.mode ? normalizeFocusMode(fs.mode) : 'pomodoro';
      const stableSuffix = String(fs.clientId || fs.id || `${dateStr}:${mins}:${mode}:${idx}`);
      const clientId = `legacy-fs:${stableSuffix}`;
      const importKey = `focus:${clientId}`;
      if (succeededSet.has(importKey) || existingFocusClientIds.has(clientId)) return;

      customFocusSessions.push({
        importKey,
        categoryKey: 'focusSessions',
        label: `${dateStr} (${mins}m)`,
        clientId,
        id: cleanUid ? deriveLegacyUuid(cleanUid, 'focus', clientId) : clientId,
        date: dateStr,
        minutes: mins,
        mode,
        createdAt: fs.createdAt && !isNaN(new Date(fs.createdAt).getTime()) ? new Date(fs.createdAt).toISOString() : null
      });
    });

    const rawTaskCompArr = Array.isArray(parsedAnalytics.taskCompletions) ? parsedAnalytics.taskCompletions : [];
    const customTaskCompletions = [];
    rawTaskCompArr.forEach((tc, idx) => {
      if (!tc || typeof tc !== 'object') return;
      const title = sanitizeLegacyText(tc.title, 300);
      const dateStr = normalizeDeadlineDate(tc.date);
      if (!title || !dateStr) return;
      const rawTaskId = tc.id ? String(tc.id) : null;
      const isSeedComp =
        ((rawTaskId === 'task-1' && title === 'Gym workout') || (rawTaskId === 'task-2' && title === 'Edit podcast teaser')) &&
        !nonDemoLegacyTaskIds.has(rawTaskId);
      if (isSeedComp) return;

      const linkedTaskClientId = rawTaskId && nonDemoLegacyTaskIds.has(rawTaskId) ? `legacy-task:${rawTaskId}` : null;
      const clientTaskId = linkedTaskClientId || `legacy-tc:${rawTaskId || idx}:${dateStr}:${title.slice(0, 40)}`;
      const importKey = `taskComp:${clientTaskId}`;
      const existingLinkedTask = linkedTaskClientId ? existingTaskByClientId.get(linkedTaskClientId) : null;
      if (succeededSet.has(importKey)) return;
      if (existingLinkedTask && existingTaskCompTaskIds.has(existingLinkedTask.id)) return;

      const tsMs = Number(tc.timestamp);
      const completedAtIso = Number.isFinite(tsMs) && tsMs > 0 ? new Date(tsMs).toISOString() : new Date(`${dateStr}T12:00:00`).toISOString();
      customTaskCompletions.push({
        importKey,
        categoryKey: 'taskCompletions',
        label: `${title} (${dateStr})`,
        id: cleanUid ? deriveLegacyUuid(cleanUid, 'taskComp', clientTaskId) : clientTaskId,
        clientTaskId,
        linkedTaskClientId,
        titleSnapshot: title,
        completedDate: dateStr,
        completedAt: completedAtIso
      });
    });

    const parsedHabitsArr = Array.isArray(rawHabits) ? rawHabits : [];
    const customHabits = [];
    const customHabitCompletions = [];
    parsedHabitsArr.forEach((h, idx) => {
      if (!h || typeof h !== 'object') return;
      if (isUnmodifiedDemoHabit(h)) return;
      const name = sanitizeLegacyText(h.name, 200);
      if (!name) return;
      const rawId = String(h.id || h.clientId || `idx-${idx}`);
      const clientId = `legacy-habit:${rawId}`;
      const habitImportKey = `habit:${clientId}`;
      const freq = normalizeHabitFrequency(h.frequency);
      const rawHist = Array.isArray(h.completionHistory) ? h.completionHistory : [];
      const cleanHist = [...new Set(rawHist.map(d => normalizeDeadlineDate(d)).filter(Boolean))].sort();
      const computedLongest = Math.max(
        Math.max(0, Number(h.longestStreak || h.longest_streak) || 0),
        calculateHabitStreak({ frequency: freq, completionHistory: cleanHist }),
        calculateLongestStreak({ frequency: freq, completionHistory: cleanHist })
      );

      const existingCloudHabit = existingHabitByClientId.get(clientId) || null;
      if (!succeededSet.has(habitImportKey) && !existingCloudHabit) {
        customHabits.push({
          importKey: habitImportKey,
          categoryKey: 'habits',
          label: name,
          legacyId: rawId,
          clientId,
          id: cleanUid ? deriveLegacyUuid(cleanUid, 'habit', clientId) : rawId,
          name,
          category: normalizeCategory(h.category),
          frequency: freq,
          longestStreak: computedLongest,
          sortOrder: Number.isFinite(h.sortOrder) ? h.sortOrder : idx,
          createdAt: h.createdAt && !isNaN(new Date(h.createdAt).getTime()) ? new Date(h.createdAt).toISOString() : null
        });
      }

      const existingCloudHistSet = new Set(
        existingCloudHabit && Array.isArray(existingCloudHabit.completionHistory)
          ? existingCloudHabit.completionHistory
          : []
      );
      cleanHist.forEach(compDate => {
        const hcImportKey = `habitComp:${clientId}:${compDate}`;
        if (succeededSet.has(hcImportKey) || existingCloudHistSet.has(compDate)) return;
        customHabitCompletions.push({
          importKey: hcImportKey,
          categoryKey: 'habitCompletions',
          label: `${name} (${compDate})`,
          habitClientId: clientId,
          habitName: name,
          completedDate: compDate
        });
      });
    });

    const convSources = [];
    if (Array.isArray(rawConvs)) {
      rawConvs.forEach((c, idx) => { if (c && typeof c === 'object') convSources.push({ conv: c, fallbackIdx: idx }); });
    }
    if (convSources.length === 0 && Array.isArray(rawSingleChat) && rawSingleChat.length > 0) {
      convSources.push({
        conv: {
          id: 'legacy-single-chat',
          title: 'Imported Chat',
          createdAt: Date.now(),
          updatedAt: Date.now(),
          messages: rawSingleChat
        },
        fallbackIdx: 0
      });
    }

    const customAiConversations = [];
    const customAiMessages = [];
    convSources.forEach(({ conv, fallbackIdx }) => {
      const title = sanitizeLegacyText(conv.title || 'New Conversation', 160) || 'New Conversation';
      const msgsArr = Array.isArray(conv.messages) ? conv.messages.filter(m => m && typeof m === 'object' && !m.isTyping) : [];
      if (msgsArr.length === 0 && title === 'New Conversation') return;

      const rawId = String(conv.clientId || conv.id || `conv-${fallbackIdx}`);
      const clientId = `legacy-conv:${rawId}`;
      const convImportKey = `aiConv:${clientId}`;
      const existingCloudConv = existingConvByClientId.get(clientId) || null;
      const existingCloudMsgKeys = new Set(
        existingCloudConv && Array.isArray(existingCloudConv.messages)
          ? existingCloudConv.messages.map(m => String(m.clientMsgId || m.msgId || ''))
          : []
      );

      let hasEligibleMsgs = false;
      msgsArr.forEach((m, msgIdx) => {
        const sender = m.sender === 'user' ? 'user' : 'bot';
        const rawText = typeof m.text === 'string' && m.text.trim()
          ? m.text
          : stripHtmlToText(typeof m.html === 'string' ? m.html : '');
        const contentText = sanitizeLegacyText(rawText, 16000);
        if (!contentText && !m.journeyPlan && !m.habitPlan && !m.structuredNotice) return;

        const clientMsgId = `legacy-msg:${String(m.clientMsgId || m.msgId || `${clientId}:${msgIdx}`)}`;
        const msgImportKey = `aiMsg:${clientId}:${clientMsgId}`;
        if (succeededSet.has(msgImportKey) || existingCloudMsgKeys.has(clientMsgId)) return;

        hasEligibleMsgs = true;
        const sanitizedForMeta = stripSensitiveLegacyKeysDeep(Object.assign({}, m, { text: contentText }));
        delete sanitizedForMeta.html;
        const metadata = stripSensitiveLegacyKeysDeep(buildSafeStructuredMetadata(sanitizedForMeta));
        const tsNum = Number(m.timestamp);
        customAiMessages.push({
          importKey: msgImportKey,
          categoryKey: 'aiConversations',
          label: `${title} #${msgIdx + 1}`,
          convClientId: clientId,
          clientMsgId,
          id: cleanUid ? deriveLegacyUuid(cleanUid, 'aiMsg', `${clientId}:${clientMsgId}`) : clientMsgId,
          sender,
          contentText,
          metadata: metadata && typeof metadata === 'object' && !Array.isArray(metadata) ? metadata : {},
          messageOrder: Number.isFinite(m.messageOrder) ? m.messageOrder : msgIdx,
          createdAt: Number.isFinite(tsNum) && tsNum > 0 ? new Date(tsNum).toISOString() : new Date().toISOString()
        });
      });

      if (!succeededSet.has(convImportKey) && !existingCloudConv && (msgsArr.length > 0 || title !== 'New Conversation')) {
        const createdMs = Number(conv.createdAt);
        const updatedMs = Number(conv.updatedAt);
        customAiConversations.push({
          importKey: convImportKey,
          categoryKey: 'aiConversations',
          label: title,
          clientId,
          id: cleanUid ? deriveLegacyUuid(cleanUid, 'aiConv', clientId) : clientId,
          title,
          createdAt: Number.isFinite(createdMs) && createdMs > 0 ? new Date(createdMs).toISOString() : new Date().toISOString(),
          updatedAt: Number.isFinite(updatedMs) && updatedMs > 0 ? new Date(updatedMs).toISOString() : new Date().toISOString()
        });
      } else if (!hasEligibleMsgs) {
        // Conversation & all messages already imported
      }
    });

    const totalEligible =
      customJourneys.length +
      customTaskItems.length +
      customTaskCompletions.length +
      customHabits.length +
      customHabitCompletions.length +
      customFocusSessions.length +
      customAiConversations.length +
      customAiMessages.length;

    return {
      totalEligible,
      hasFailedRecords: migState.failedRecords.length > 0,
      failedKeySet,
      failedRecords: migState.failedRecords,
      journeys: customJourneys,
      tasks: customTaskItems,
      taskCompletions: customTaskCompletions,
      habits: customHabits,
      habitCompletions: customHabitCompletions,
      focusSessions: customFocusSessions,
      aiConversations: customAiConversations,
      aiMessages: customAiMessages
    };
  }

  function hasEligibleLegacyData(userId = window.__wayloActiveUserId) {
    const cleanUid = typeof userId === 'string' ? userId.trim() : '';
    if (!cleanUid || !cloudTasksReady || cloudLoadState !== 'ready') return false;
    return inspectLegacyMigrationData(cleanUid).totalEligible > 0;
  }

  function updateProfileImportMenuVisibility() {
    if (!dom.menuImportLegacyBtn) return;
    const eligible = hasEligibleLegacyData(window.__wayloActiveUserId);
    dom.menuImportLegacyBtn.style.display = eligible ? '' : 'none';
  }

  function setLegacyImportStatus(message, type = 'info') {
    if (!dom.legacyImportStatusBanner) return;
    if (!message) {
      dom.legacyImportStatusBanner.textContent = '';
      dom.legacyImportStatusBanner.className = 'legacy-import-status';
      dom.legacyImportStatusBanner.hidden = true;
      return;
    }
    dom.legacyImportStatusBanner.textContent = String(message);
    dom.legacyImportStatusBanner.className = `legacy-import-status is-${type === 'error' || type === 'success' ? type : 'info'}`;
    dom.legacyImportStatusBanner.hidden = false;
  }

  function setLegacyImportBusy(busy) {
    legacyImportInFlight = Boolean(busy);
    if (dom.confirmLegacyImportBtn) {
      dom.confirmLegacyImportBtn.disabled = legacyImportInFlight;
      dom.confirmLegacyImportBtn.textContent = legacyImportInFlight ? 'Importing...' : 'Import Selected Data';
    }
    if (dom.retryLegacyImportBtn) {
      dom.retryLegacyImportBtn.disabled = legacyImportInFlight;
      dom.retryLegacyImportBtn.textContent = legacyImportInFlight ? 'Retrying...' : 'Retry Failed Records';
    }
    if (dom.cancelLegacyImportBtn) dom.cancelLegacyImportBtn.disabled = legacyImportInFlight;
    if (dom.closeLegacyImportModalBtn) dom.closeLegacyImportModalBtn.disabled = legacyImportInFlight;
  }

  function renderLegacyImportPreview(report) {
    if (!dom.legacyImportCategoriesList) return;
    dom.legacyImportCategoriesList.innerHTML = '';

    const categoryDefs = [
      {
        key: 'journeys',
        title: 'Journeys',
        count: report.journeys.length,
        unit: report.journeys.length === 1 ? 'journey' : 'journeys',
        samples: report.journeys.slice(0, 2).map(j => j.title)
      },
      {
        key: 'tasks',
        title: 'Tasks & Journey Steps',
        count: report.tasks.length,
        unit: report.tasks.length === 1 ? 'task' : 'tasks',
        samples: report.tasks.slice(0, 2).map(t => t.title)
      },
      {
        key: 'taskCompletions',
        title: 'Task Completions',
        count: report.taskCompletions.length,
        unit: report.taskCompletions.length === 1 ? 'completion' : 'completions',
        samples: report.taskCompletions.slice(0, 2).map(c => c.label)
      },
      {
        key: 'habits',
        title: 'Habits',
        count: report.habits.length,
        unit: report.habits.length === 1 ? 'habit' : 'habits',
        samples: report.habits.slice(0, 2).map(h => h.name)
      },
      {
        key: 'habitCompletions',
        title: 'Habit Completion History',
        count: report.habitCompletions.length,
        unit: report.habitCompletions.length === 1 ? 'check-in' : 'check-ins',
        samples: report.habitCompletions.slice(0, 2).map(hc => hc.label)
      },
      {
        key: 'focusSessions',
        title: 'Focus Sessions',
        count: report.focusSessions.length,
        unit: report.focusSessions.length === 1 ? 'session' : 'sessions',
        samples: report.focusSessions.slice(0, 2).map(fs => fs.label)
      },
      {
        key: 'aiConversations',
        title: 'AI Conversations',
        count: report.aiConversations.length + (report.aiConversations.length === 0 && report.aiMessages.length > 0 ? 1 : 0),
        unit: `${report.aiMessages.length} message${report.aiMessages.length === 1 ? '' : 's'}`,
        rawRecordCount: report.aiConversations.length + report.aiMessages.length,
        samples: report.aiConversations.length > 0
          ? report.aiConversations.slice(0, 2).map(c => c.title)
          : report.aiMessages.slice(0, 1).map(m => m.label)
      }
    ].filter(c => (c.rawRecordCount !== undefined ? c.rawRecordCount : c.count) > 0);

    if (categoryDefs.length === 0) {
      dom.legacyImportCategoriesList.innerHTML = '<p class="legacy-import-row-sample">No eligible unimported browser data found.</p>';
      if (dom.confirmLegacyImportBtn) dom.confirmLegacyImportBtn.hidden = true;
      if (dom.retryLegacyImportBtn) dom.retryLegacyImportBtn.hidden = true;
      return;
    }

    if (dom.confirmLegacyImportBtn) dom.confirmLegacyImportBtn.hidden = false;

    categoryDefs.forEach(cat => {
      const label = document.createElement('label');
      label.className = 'legacy-import-row';
      const countText = cat.key === 'aiConversations'
        ? `${cat.count} thread${cat.count === 1 ? '' : 's'} (${cat.unit})`
        : `${cat.count} ${cat.unit}`;
      const sampleText = cat.samples.filter(Boolean).join(', ');
      label.innerHTML = `
        <input type="checkbox" class="legacy-import-category-cb" data-category="${escapeHtml(cat.key)}" checked>
        <div class="legacy-import-row-info">
          <div class="legacy-import-row-title-line">
            <span class="legacy-import-row-title">${escapeHtml(cat.title)}</span>
            <span class="legacy-import-count-badge">${escapeHtml(countText)}</span>
          </div>
          ${sampleText ? `<span class="legacy-import-row-sample">Preview: ${escapeHtml(sampleText)}</span>` : ''}
        </div>
      `;
      dom.legacyImportCategoriesList.appendChild(label);
    });

    const persistedFailed = Array.isArray(report.failedRecords) ? report.failedRecords : [];
    if (persistedFailed.length > 0) {
      lastLegacyFailedRecords = persistedFailed.slice();
      if (dom.retryLegacyImportBtn) dom.retryLegacyImportBtn.hidden = false;
      setLegacyImportStatus(
        `${persistedFailed.length} previous record(s) failed to import. Click "Retry Failed Records" to retry only failed items.`,
        'error'
      );
    } else {
      lastLegacyFailedRecords = [];
      if (dom.retryLegacyImportBtn) dom.retryLegacyImportBtn.hidden = true;
      setLegacyImportStatus('', 'info');
    }
  }

  function openLegacyImportModal() {
    if (!dom.legacyImportModal) return;
    if (!ensureCloudReadyForMutation()) return;
    const report = inspectLegacyMigrationData(window.__wayloActiveUserId);
    renderLegacyImportPreview(report);
    setLegacyImportBusy(false);
    dom.legacyImportModal.classList.add('show');
    dom.legacyImportModal.setAttribute('aria-hidden', 'false');
    refreshIcons();
  }

  function closeLegacyImportModal() {
    if (legacyImportInFlight) return;
    if (dom.legacyImportModal) {
      dom.legacyImportModal.classList.remove('show');
      dom.legacyImportModal.setAttribute('aria-hidden', 'true');
    }
    setLegacyImportStatus('', 'info');
  }

  async function resolveCloudParentIdByClientId(client, table, userId, clientId, inMemoryMap) {
    if (inMemoryMap && inMemoryMap.has(clientId)) {
      return inMemoryMap.get(clientId);
    }
    const { data, error } = await client
      .from(table)
      .select('id, client_id')
      .eq('user_id', userId)
      .eq('client_id', clientId)
      .maybeSingle();
    if (!error && data && data.id) {
      if (inMemoryMap) inMemoryMap.set(clientId, data.id);
      return data.id;
    }
    return null;
  }

  function runLegacyMigrationImport(options = {}) {
    if (legacyImportInFlight) return Promise.resolve({ ok: false, reason: 'in_flight' });
    if (!ensureCloudReadyForMutation()) return Promise.resolve({ ok: false, reason: 'not_ready' });

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const retryOnlyFailed = Boolean(options.retryOnlyFailed);
    const report = inspectLegacyMigrationData(userId);

    const selectedCategories = new Set(
      Array.isArray(options.categories) && options.categories.length > 0
        ? options.categories
        : Array.from(document.querySelectorAll('.legacy-import-category-cb:checked')).map(cb => cb.getAttribute('data-category')).filter(Boolean)
    );

    const retryKeysSet = retryOnlyFailed
      ? new Set((lastLegacyFailedRecords.length > 0 ? lastLegacyFailedRecords : report.failedRecords).map(f => f && f.importKey).filter(Boolean))
      : null;

    if (!retryOnlyFailed && selectedCategories.size === 0) {
      setLegacyImportStatus('Select at least one category to import.', 'error');
      return Promise.resolve({ ok: false, reason: 'no_selection' });
    }
    if (retryOnlyFailed && (!retryKeysSet || retryKeysSet.size === 0)) {
      setLegacyImportStatus('No failed records remain to retry.', 'info');
      return Promise.resolve({ ok: false, reason: 'no_failed_records' });
    }

    const shouldProcess = (item) => {
      if (!item) return false;
      if (retryOnlyFailed) return retryKeysSet.has(item.importKey);
      return selectedCategories.has(item.categoryKey);
    };

    setLegacyImportBusy(true);
    setLegacyImportStatus('Importing selected records safely...', 'info');

    return enqueueCloudWrite(sessionEpoch, userId, async () => {
      try {
        const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
        if (!dbCtx.ok) {
          if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
            handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Database unavailable. Import aborted without modifying data.');
            setLegacyImportStatus('Database is unavailable. Please retry once connected.', 'error');
          }
          return { ok: false, reason: dbCtx.reason };
        }

        const { client } = dbCtx;
        const migState = loadUserLegacyMigrationState(userId);
        const succeededKeysSet = new Set(migState.succeededKeys || []);
        const importedCountByCat = {};
        const nextFailedRecords = [];
        const failedJourneyClientIds = new Set();
        const failedTaskClientIds = new Set();
        const failedHabitClientIds = new Set();
        const failedConvClientIds = new Set();

        const recordSuccess = (item) => {
          succeededKeysSet.add(item.importKey);
          importedCountByCat[item.categoryKey] = (importedCountByCat[item.categoryKey] || 0) + 1;
        };
        const recordFailure = (item, errMsg) => {
          nextFailedRecords.push({
            importKey: item.importKey,
            category: item.categoryKey,
            label: item.label || item.importKey,
            error: String(errMsg || 'Database error')
          });
        };

        const journeyIdMap = new Map();
        (state.journeys || []).forEach(j => {
          if (j && (j.clientId || j.id)) journeyIdMap.set(String(j.clientId || j.id), j.id);
        });
        const taskIdMap = new Map();
        (state.tasks || []).forEach(t => {
          if (t && (t.clientId || t.id)) taskIdMap.set(String(t.clientId || t.id), t.id);
        });
        const habitIdMap = new Map();
        (state.habits || []).forEach(h => {
          if (h && (h.clientId || h.id)) habitIdMap.set(String(h.clientId || h.id), h.id);
        });
        const convIdMap = new Map();
        (state.conversations || []).forEach(c => {
          if (c && c.persistedInCloud && (c.clientId || c.id)) convIdMap.set(String(c.clientId || c.id), c.id);
        });

        let legacyActiveJourneyTargetId = null;

        // 1. Journeys (ordered before child steps)
        for (const j of report.journeys) {
          if (!isSameUserSession(sessionEpoch, userId)) return { ok: false, reason: 'session_changed' };
          if (!shouldProcess(j)) continue;
          const payload = {
            id: j.id,
            user_id: userId,
            client_id: j.clientId,
            title: j.title,
            is_collapsed: j.isCollapsed,
            sort_order: j.sortOrder
          };
          const { data, error } = await client
            .from('journeys')
            .upsert(payload, { onConflict: 'user_id,client_id', ignoreDuplicates: true })
            .select('id, client_id')
            .maybeSingle();

          if (error) {
            failedJourneyClientIds.add(j.clientId);
            recordFailure(j, error.message || 'Journey import failed');
            continue;
          }
          const resolvedId = (data && data.id) || await resolveCloudParentIdByClientId(client, 'journeys', userId, j.clientId, journeyIdMap) || j.id;
          journeyIdMap.set(j.clientId, resolvedId);
          if (j.isLegacyActive && !legacyActiveJourneyTargetId) {
            legacyActiveJourneyTargetId = resolvedId;
          }
          recordSuccess(j);
        }

        // Preserve active journey only if cloud has no active journey or journeys yet
        if (legacyActiveJourneyTargetId && !state.activeJourneyId && (!Array.isArray(state.journeys) || state.journeys.length === 0) && isSameUserSession(sessionEpoch, userId)) {
          await persistUserSettingsPatch(client, userId, { active_journey_id: legacyActiveJourneyTargetId });
        }

        // 2. Tasks & Journey Steps
        for (const t of report.tasks) {
          if (!isSameUserSession(sessionEpoch, userId)) return { ok: false, reason: 'session_changed' };
          if (!shouldProcess(t)) continue;

          let resolvedJourneyId = null;
          if (t.journeyClientId) {
            if (failedJourneyClientIds.has(t.journeyClientId)) {
              failedTaskClientIds.add(t.clientId);
              recordFailure(t, 'Parent journey import failed');
              continue;
            }
            resolvedJourneyId = await resolveCloudParentIdByClientId(client, 'journeys', userId, t.journeyClientId, journeyIdMap);
            if (!resolvedJourneyId) {
              failedTaskClientIds.add(t.clientId);
              recordFailure(t, 'Parent journey not yet imported');
              continue;
            }
          }

          const payload = {
            id: t.id,
            user_id: userId,
            client_id: t.clientId,
            journey_id: resolvedJourneyId,
            title: t.title,
            category: t.category,
            scheduled_time_label: t.scheduledTimeLabel,
            priority: t.priority,
            deadline: t.deadline,
            deadline_time: t.deadlineTime,
            duration_minutes: t.durationMinutes,
            completed: t.completed,
            completed_at: t.completedAt,
            completed_date: t.completedDate,
            sort_order: t.sortOrder
          };
          const { data, error } = await client
            .from('tasks')
            .upsert(payload, { onConflict: 'user_id,client_id', ignoreDuplicates: true })
            .select('id, client_id')
            .maybeSingle();

          if (error) {
            failedTaskClientIds.add(t.clientId);
            recordFailure(t, error.message || 'Task import failed');
            continue;
          }
          const resolvedTaskId = (data && data.id) || await resolveCloudParentIdByClientId(client, 'tasks', userId, t.clientId, taskIdMap) || t.id;
          taskIdMap.set(t.clientId, resolvedTaskId);
          recordSuccess(t);
        }

        // 3. Task Completions
        for (const tc of report.taskCompletions) {
          if (!isSameUserSession(sessionEpoch, userId)) return { ok: false, reason: 'session_changed' };
          if (!shouldProcess(tc)) continue;

          let resolvedTaskId = null;
          if (tc.linkedTaskClientId) {
            if (failedTaskClientIds.has(tc.linkedTaskClientId)) {
              recordFailure(tc, 'Parent task import failed');
              continue;
            }
            resolvedTaskId = await resolveCloudParentIdByClientId(client, 'tasks', userId, tc.linkedTaskClientId, taskIdMap);
          }

          const payload = {
            id: tc.id,
            user_id: userId,
            task_id: resolvedTaskId,
            client_task_id: tc.clientTaskId,
            title_snapshot: tc.titleSnapshot,
            completed_date: tc.completedDate,
            completed_at: tc.completedAt
          };
          const { error } = await client
            .from('task_completions')
            .upsert(payload, { onConflict: 'user_id,client_task_id', ignoreDuplicates: true })
            .select('id')
            .maybeSingle();

          if (error) {
            recordFailure(tc, error.message || 'Task completion import failed');
            continue;
          }
          recordSuccess(tc);
        }

        // 4. Habits
        for (const h of report.habits) {
          if (!isSameUserSession(sessionEpoch, userId)) return { ok: false, reason: 'session_changed' };
          if (!shouldProcess(h)) continue;
          const payload = {
            id: h.id,
            user_id: userId,
            client_id: h.clientId,
            name: h.name,
            category: h.category,
            frequency: h.frequency,
            longest_streak: h.longestStreak,
            sort_order: h.sortOrder
          };
          const { data, error } = await client
            .from('habits')
            .upsert(payload, { onConflict: 'user_id,client_id', ignoreDuplicates: true })
            .select('id, client_id')
            .maybeSingle();

          if (error) {
            failedHabitClientIds.add(h.clientId);
            recordFailure(h, error.message || 'Habit import failed');
            continue;
          }
          const resolvedHabitId = (data && data.id) || await resolveCloudParentIdByClientId(client, 'habits', userId, h.clientId, habitIdMap) || h.id;
          habitIdMap.set(h.clientId, resolvedHabitId);
          recordSuccess(h);
        }

        // 5. Habit Completion History
        for (const hc of report.habitCompletions) {
          if (!isSameUserSession(sessionEpoch, userId)) return { ok: false, reason: 'session_changed' };
          if (!shouldProcess(hc)) continue;
          if (failedHabitClientIds.has(hc.habitClientId)) {
            recordFailure(hc, 'Parent habit import failed');
            continue;
          }
          const resolvedHabitId = await resolveCloudParentIdByClientId(client, 'habits', userId, hc.habitClientId, habitIdMap);
          if (!resolvedHabitId) {
            recordFailure(hc, 'Parent habit not yet imported');
            continue;
          }
          const payload = {
            user_id: userId,
            habit_id: resolvedHabitId,
            completed_date: hc.completedDate
          };
          const { error } = await client
            .from('habit_completions')
            .upsert(payload, { onConflict: 'habit_id,completed_date', ignoreDuplicates: true })
            .select('id')
            .maybeSingle();

          if (error) {
            recordFailure(hc, error.message || 'Habit check-in import failed');
            continue;
          }
          recordSuccess(hc);
        }

        // 6. Focus Sessions
        for (const fs of report.focusSessions) {
          if (!isSameUserSession(sessionEpoch, userId)) return { ok: false, reason: 'session_changed' };
          if (!shouldProcess(fs)) continue;
          const payload = {
            id: fs.id,
            user_id: userId,
            client_id: fs.clientId,
            session_date: fs.date,
            minutes: fs.minutes,
            mode: fs.mode
          };
          const { error } = await client
            .from('focus_sessions')
            .upsert(payload, { onConflict: 'user_id,client_id', ignoreDuplicates: true })
            .select('id')
            .maybeSingle();

          if (error) {
            recordFailure(fs, error.message || 'Focus session import failed');
            continue;
          }
          recordSuccess(fs);
        }

        // 7a. AI Conversations (parent threads first)
        for (const conv of report.aiConversations) {
          if (!isSameUserSession(sessionEpoch, userId)) return { ok: false, reason: 'session_changed' };
          if (!shouldProcess(conv)) continue;
          const payload = {
            id: conv.id,
            user_id: userId,
            client_id: conv.clientId,
            title: conv.title
          };
          const { data, error } = await client
            .from('ai_conversations')
            .upsert(payload, { onConflict: 'user_id,client_id', ignoreDuplicates: true })
            .select('id, client_id')
            .maybeSingle();

          if (error) {
            failedConvClientIds.add(conv.clientId);
            recordFailure(conv, error.message || 'Conversation import failed');
            continue;
          }
          const resolvedConvId = (data && data.id) || await resolveCloudParentIdByClientId(client, 'ai_conversations', userId, conv.clientId, convIdMap) || conv.id;
          convIdMap.set(conv.clientId, resolvedConvId);
          recordSuccess(conv);
        }

        // 7b. AI Messages (canonical plain text + sanitized metadata only)
        for (const msg of report.aiMessages) {
          if (!isSameUserSession(sessionEpoch, userId)) return { ok: false, reason: 'session_changed' };
          if (!shouldProcess(msg)) continue;
          if (failedConvClientIds.has(msg.convClientId)) {
            recordFailure(msg, 'Parent conversation import failed');
            continue;
          }
          const resolvedConvId = await resolveCloudParentIdByClientId(client, 'ai_conversations', userId, msg.convClientId, convIdMap);
          if (!resolvedConvId) {
            recordFailure(msg, 'Parent conversation not yet imported');
            continue;
          }
          const payload = {
            id: msg.id,
            user_id: userId,
            conversation_id: resolvedConvId,
            client_msg_id: msg.clientMsgId,
            sender: msg.sender,
            content_text: msg.contentText,
            metadata: msg.metadata,
            message_order: msg.messageOrder
          };
          const { error } = await client
            .from('ai_messages')
            .upsert(payload, { onConflict: 'conversation_id,client_msg_id', ignoreDuplicates: true })
            .select('id')
            .maybeSingle();

          if (error) {
            recordFailure(msg, error.message || 'AI message import failed');
            continue;
          }
          recordSuccess(msg);
        }

        if (!isSameUserSession(sessionEpoch, userId)) {
          return { ok: false, reason: 'session_changed' };
        }

        // Persist user-scoped progress cleanly (preserving all original legacy localStorage backups!)
        const remainingKeysAfterAttempt = new Set(nextFailedRecords.map(f => f.importKey));
        const keptOldFailed = retryOnlyFailed
          ? []
          : (migState.failedRecords || []).filter(f => f && !succeededKeysSet.has(f.importKey) && !remainingKeysAfterAttempt.has(f.importKey));
        const mergedFailed = [...keptOldFailed, ...nextFailedRecords];
        const totalImported = Object.values(importedCountByCat).reduce((s, n) => s + n, 0);

        saveUserLegacyMigrationState(userId, {
          succeededKeys: Array.from(succeededKeysSet),
          failedRecords: mergedFailed,
          completedAt: mergedFailed.length === 0 ? new Date().toISOString() : null
        });

        await syncTasksAndJourneysFromSupabase(userId, sessionEpoch);
        if (!isSameUserSession(sessionEpoch, userId)) {
          return { ok: false, reason: 'session_changed' };
        }
        updateProfileImportMenuVisibility();

        let modalFeedbackAfterSync = null;
        if (mergedFailed.length > 0) {
          lastLegacyFailedRecords = mergedFailed.slice();
          if (dom.retryLegacyImportBtn) dom.retryLegacyImportBtn.hidden = false;
          modalFeedbackAfterSync = {
            msg: `Imported ${totalImported} record(s), but ${mergedFailed.length} record(s) failed. Click "Retry Failed Records" to retry only failed items.`,
            type: 'error'
          };
          setLegacyImportStatus(modalFeedbackAfterSync.msg, 'error');
          showToast(`Partially imported (${totalImported} saved, ${mergedFailed.length} failed).`, 'warning');
          return { ok: false, importedCount: totalImported, failedCount: mergedFailed.length, failedRecords: mergedFailed };
        }

        lastLegacyFailedRecords = [];
        if (dom.retryLegacyImportBtn) dom.retryLegacyImportBtn.hidden = true;
        if (totalImported > 0) {
          modalFeedbackAfterSync = {
            msg: `Imported ${totalImported} record(s) into your account.`,
            type: 'success'
          };
        }
        showToast(`Imported ${totalImported} previous record(s) into your account.`, 'success');
        return { ok: true, importedCount: totalImported, failedCount: 0, failedRecords: [] };
      } finally {
        setLegacyImportBusy(false);
        const activeModalAfter = dom.legacyImportModal && dom.legacyImportModal.classList.contains('show');
        if (activeModalAfter && lastLegacyFailedRecords.length === 0 && isSameUserSession(sessionEpoch, userId)) {
          const refreshedReport = inspectLegacyMigrationData(userId);
          if (refreshedReport.totalEligible === 0) {
            closeLegacyImportModal();
          } else {
            renderLegacyImportPreview(refreshedReport);
            if (importedCountByCat && Object.values(importedCountByCat).some(v => v > 0)) {
              const savedCount = Object.values(importedCountByCat).reduce((s, n) => s + n, 0);
              setLegacyImportStatus(`Imported ${savedCount} record(s). Remaining unselected categories are shown below.`, 'success');
            }
          }
        }
      }
    });
  }

  // ==========================================================================
  // Durable User-Scoped Pending-Write Queue (Focus Sessions, AI Conversations, AI Messages)
  // ==========================================================================
  const PENDING_QUEUE_STORAGE_PREFIX = 'waylo_pending_write_queue_v1:';
  const MAX_QUEUE_RETRY_ATTEMPTS = 4;
  const BASE_RETRY_BACKOFF_MS = 1500;
  const MAX_RETRY_BACKOFF_MS = 30000;

  function getPendingQueueStorageKey(userId) {
    const cleanUid = typeof userId === 'string' ? userId.trim() : '';
    return cleanUid ? `${PENDING_QUEUE_STORAGE_PREFIX}${cleanUid}` : null;
  }

  function createEmptyPendingQueue(userId) {
    return {
      version: 1,
      userId: String(userId || ''),
      deletedConvIds: [],
      focusSessions: [],
      aiConversations: [],
      aiMessages: []
    };
  }

  function sanitizePendingQueueMetadata(meta) {
    if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return { kind: 'text' };
    const clone = JSON.parse(JSON.stringify(meta));
    const forbiddenKeys = ['html', 'token', 'access_token', 'refresh_token', 'password', 'apiKey', 'api_key', 'dashboard_context', 'dashboardContext'];
    forbiddenKeys.forEach(k => { delete clone[k]; });
    return clone;
  }

  function loadPendingWriteQueue(userId) {
    const key = getPendingQueueStorageKey(userId);
    const empty = createEmptyPendingQueue(userId);
    if (!key) return empty;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return empty;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || parsed.userId !== userId) {
        return empty;
      }
      return {
        version: 1,
        userId,
        deletedConvIds: Array.isArray(parsed.deletedConvIds) ? parsed.deletedConvIds.map(String).slice(-50) : [],
        focusSessions: Array.isArray(parsed.focusSessions) ? parsed.focusSessions : [],
        aiConversations: Array.isArray(parsed.aiConversations) ? parsed.aiConversations : [],
        aiMessages: Array.isArray(parsed.aiMessages) ? parsed.aiMessages : []
      };
    } catch (_err) {
      return empty;
    }
  }

  function savePendingWriteQueue(userId, queue) {
    const key = getPendingQueueStorageKey(userId);
    if (!key || !queue || queue.userId !== userId) return;
    const hasContent = (
      (Array.isArray(queue.focusSessions) && queue.focusSessions.length > 0) ||
      (Array.isArray(queue.aiConversations) && queue.aiConversations.length > 0) ||
      (Array.isArray(queue.aiMessages) && queue.aiMessages.length > 0) ||
      (Array.isArray(queue.deletedConvIds) && queue.deletedConvIds.length > 0)
    );
    try {
      if (!hasContent) {
        localStorage.removeItem(key);
        return;
      }
      localStorage.setItem(key, JSON.stringify({
        version: 1,
        userId,
        deletedConvIds: (queue.deletedConvIds || []).slice(-50),
        focusSessions: queue.focusSessions || [],
        aiConversations: queue.aiConversations || [],
        aiMessages: queue.aiMessages || []
      }));
    } catch (err) {
      console.warn('Pending write queue save warning:', err);
    }
  }

  function computeRetryBackoffMs(attempts) {
    const exp = Math.max(0, (Number(attempts) || 1) - 1);
    return Math.min(MAX_RETRY_BACKOFF_MS, BASE_RETRY_BACKOFF_MS * Math.pow(2, exp));
  }

  function upsertPendingFocusQueueItem(userId, sessionRecord, metaPatch = {}) {
    if (!userId || !sessionRecord) return;
    const queue = loadPendingWriteQueue(userId);
    const clientId = String(sessionRecord.clientId || sessionRecord.id);
    const entry = {
      id: String(sessionRecord.id || clientId),
      clientId,
      date: normalizeDeadlineDate(sessionRecord.date) || DateUtils.getLocalDateString(),
      minutes: Math.max(1, Math.min(1440, Math.round(Number(sessionRecord.minutes) || 1))),
      mode: normalizeFocusMode(sessionRecord.mode),
      createdAt: sessionRecord.createdAt || new Date().toISOString(),
      attempts: Number.isFinite(metaPatch.attempts) ? metaPatch.attempts : 0,
      nextRetryAt: Number.isFinite(metaPatch.nextRetryAt) ? metaPatch.nextRetryAt : 0,
      lastError: metaPatch.lastError || null
    };
    const idx = queue.focusSessions.findIndex(r => r && (r.clientId === clientId || r.id === entry.id));
    if (idx !== -1) {
      queue.focusSessions[idx] = Object.assign({}, queue.focusSessions[idx], entry, metaPatch);
    } else {
      queue.focusSessions.push(entry);
    }
    savePendingWriteQueue(userId, queue);
  }

  function removePendingFocusQueueItem(userId, clientIdOrId) {
    if (!userId || !clientIdOrId) return;
    const queue = loadPendingWriteQueue(userId);
    const before = queue.focusSessions.length;
    queue.focusSessions = queue.focusSessions.filter(r => r && r.clientId !== clientIdOrId && r.id !== clientIdOrId);
    if (queue.focusSessions.length !== before) {
      savePendingWriteQueue(userId, queue);
    }
  }

  function upsertPendingAiConvQueueItem(userId, conv, metaPatch = {}) {
    if (!userId || !conv || !conv.id || deletedAiConversationIds.has(conv.id)) return;
    const queue = loadPendingWriteQueue(userId);
    if (queue.deletedConvIds.includes(conv.id)) return;
    const entry = {
      id: String(conv.id),
      clientId: String(conv.clientId || conv.id),
      title: String(conv.title || 'New Conversation'),
      createdAt: Number.isFinite(conv.createdAt) ? conv.createdAt : Date.now(),
      updatedAt: Number.isFinite(conv.updatedAt) ? conv.updatedAt : Date.now(),
      attempts: Number.isFinite(metaPatch.attempts) ? metaPatch.attempts : 0,
      nextRetryAt: Number.isFinite(metaPatch.nextRetryAt) ? metaPatch.nextRetryAt : 0,
      lastError: metaPatch.lastError || null
    };
    const idx = queue.aiConversations.findIndex(c => c && (c.id === entry.id || c.clientId === entry.clientId));
    if (idx !== -1) {
      queue.aiConversations[idx] = Object.assign({}, queue.aiConversations[idx], entry, metaPatch);
    } else {
      queue.aiConversations.push(entry);
    }
    savePendingWriteQueue(userId, queue);
  }

  function removePendingAiConvQueueItem(userId, convId) {
    if (!userId || !convId) return;
    const queue = loadPendingWriteQueue(userId);
    const before = queue.aiConversations.length;
    queue.aiConversations = queue.aiConversations.filter(c => c && c.id !== convId && c.clientId !== convId);
    if (queue.aiConversations.length !== before) {
      savePendingWriteQueue(userId, queue);
    }
  }

  function upsertPendingAiMsgQueueItem(userId, conv, msg, metaPatch = {}) {
    if (!userId || !conv || !msg || !conv.id || deletedAiConversationIds.has(conv.id)) return;
    const queue = loadPendingWriteQueue(userId);
    if (queue.deletedConvIds.includes(conv.id)) return;
    if (!conv.persistedInCloud && !persistedAiConversationIds.has(conv.id)) {
      const hasConv = queue.aiConversations.some(c => c && c.id === conv.id);
      if (!hasConv) {
        queue.aiConversations.push({
          id: String(conv.id),
          clientId: String(conv.clientId || conv.id),
          title: String(conv.title || 'New Conversation'),
          createdAt: Number.isFinite(conv.createdAt) ? conv.createdAt : Date.now(),
          updatedAt: Number.isFinite(conv.updatedAt) ? conv.updatedAt : Date.now(),
          attempts: 0,
          nextRetryAt: 0,
          lastError: null
        });
      }
    }
    const clientMsgId = String(msg.clientMsgId || msg.msgId || generateUuid());
    const rowId = msg.msgId && /^[0-9a-f-]{36}$/i.test(String(msg.msgId)) ? String(msg.msgId) : generateUuid();
    const safeMetadata = sanitizePendingQueueMetadata(buildSafeStructuredMetadata(msg));
    const entry = {
      msgId: rowId,
      clientMsgId,
      convId: String(conv.id),
      convTitle: String(conv.title || 'New Conversation'),
      sender: msg.sender === 'user' ? 'user' : 'bot',
      text: typeof msg.text === 'string' ? msg.text : stripHtmlToText(msg.html || ''),
      metadata: safeMetadata,
      messageOrder: Number.isFinite(msg.messageOrder) ? Math.max(0, Math.round(msg.messageOrder)) : 0,
      timestamp: Number.isFinite(msg.timestamp) ? msg.timestamp : Date.now(),
      attempts: Number.isFinite(metaPatch.attempts) ? metaPatch.attempts : 0,
      nextRetryAt: Number.isFinite(metaPatch.nextRetryAt) ? metaPatch.nextRetryAt : 0,
      lastError: metaPatch.lastError || null
    };
    const idx = queue.aiMessages.findIndex(m => m && m.convId === entry.convId && m.clientMsgId === entry.clientMsgId);
    if (idx !== -1) {
      queue.aiMessages[idx] = Object.assign({}, queue.aiMessages[idx], entry, metaPatch);
    } else {
      queue.aiMessages.push(entry);
    }
    savePendingWriteQueue(userId, queue);
  }

  function removePendingAiMsgQueueItem(userId, convId, clientMsgId) {
    if (!userId || !convId || !clientMsgId) return;
    const queue = loadPendingWriteQueue(userId);
    const before = queue.aiMessages.length;
    queue.aiMessages = queue.aiMessages.filter(m => !(m && m.convId === convId && m.clientMsgId === clientMsgId));
    if (queue.aiMessages.length !== before) {
      savePendingWriteQueue(userId, queue);
    }
  }

  function purgeConversationFromPendingQueue(userId, convId, options = {}) {
    if (!userId || !convId) return;
    const queue = loadPendingWriteQueue(userId);
    queue.aiConversations = queue.aiConversations.filter(c => c && c.id !== convId && c.clientId !== convId);
    queue.aiMessages = queue.aiMessages.filter(m => m && m.convId !== convId);
    if (options.markDeleted) {
      deletedAiConversationIds.add(convId);
      if (!queue.deletedConvIds.includes(convId)) {
        queue.deletedConvIds.push(convId);
      }
    }
    if (options.clearMessagesOnly !== true && options.unmarkDeleted) {
      deletedAiConversationIds.delete(convId);
      queue.deletedConvIds = queue.deletedConvIds.filter(id => id !== convId);
    }
    savePendingWriteQueue(userId, queue);
  }

  function getPendingWriteSummary(userId = window.__wayloActiveUserId) {
    const cleanUid = typeof userId === 'string' ? userId.trim() : '';
    if (!cleanUid) {
      return { totalCount: 0, failedCount: 0, inFlightCount: 0, focusCount: 0, aiConvCount: 0, aiMsgCount: 0 };
    }
    const queue = loadPendingWriteQueue(cleanUid);
    const items = [...queue.focusSessions, ...queue.aiConversations, ...queue.aiMessages];
    const failedCount = items.filter(it => it && ((it.attempts || 0) > 0 || Boolean(it.lastError))).length;
    return {
      totalCount: items.length,
      failedCount,
      inFlightCount: Math.max(0, items.length - failedCount),
      focusCount: queue.focusSessions.length,
      aiConvCount: queue.aiConversations.length,
      aiMsgCount: queue.aiMessages.length
    };
  }

  function discardPendingWritesForUser(userId = window.__wayloActiveUserId) {
    const key = getPendingQueueStorageKey(userId);
    if (!key) return;
    try {
      localStorage.removeItem(key);
    } catch (_err) {}
  }

  function schedulePendingQueueRetry(userId, sessionEpoch) {
    if (pendingQueueRetryTimerId !== null) {
      clearTimeout(pendingQueueRetryTimerId);
      pendingQueueRetryTimerId = null;
    }
    if (!isSameUserSession(sessionEpoch, userId)) return;
    const queue = loadPendingWriteQueue(userId);
    const retryable = [...queue.aiConversations, ...queue.aiMessages, ...queue.focusSessions]
      .filter(it => it && (it.attempts || 0) < MAX_QUEUE_RETRY_ATTEMPTS);
    if (retryable.length === 0) return;

    const now = Date.now();
    const minRetryAt = retryable.reduce((minTs, it) => {
      const ts = Number.isFinite(it.nextRetryAt) && it.nextRetryAt > 0 ? it.nextRetryAt : (now + BASE_RETRY_BACKOFF_MS);
      return Math.min(minTs, ts);
    }, Infinity);
    const delayMs = Math.max(250, Math.min(MAX_RETRY_BACKOFF_MS, minRetryAt - now));
    pendingQueueRetryTimerId = setTimeout(() => {
      pendingQueueRetryTimerId = null;
      if (!isSameUserSession(sessionEpoch, userId)) return;
      processPendingWriteQueue({ reason: 'backoff_timer', forceImmediate: false });
    }, delayMs);
  }

  async function persistFocusSessionToDb(sessionRecord, sessionEpoch, userId) {
    if (!sessionRecord || !isSameUserSession(sessionEpoch, userId)) {
      return { ok: false, reason: 'session_changed' };
    }

    const qBefore = loadPendingWriteQueue(userId);
    const existingQ = qBefore.focusSessions.find(r => r && (r.clientId === sessionRecord.clientId || r.id === sessionRecord.id));
    const curAttempts = existingQ ? (existingQ.attempts || 0) : 0;

    const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
    if (!dbCtx.ok) {
      if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
        const nextAttempts = curAttempts + 1;
        sessionRecord.pendingSync = false;
        sessionRecord.syncFailed = true;
        upsertPendingFocusQueueItem(userId, sessionRecord, {
          attempts: nextAttempts,
          nextRetryAt: Date.now() + computeRetryBackoffMs(nextAttempts),
          lastError: dbCtx.reason || 'unavailable'
        });
        renderWeeklyAnalytics();
        handleUnavailableWriteContext(
          dbCtx,
          sessionEpoch,
          userId,
          'Focus session saved locally for retry, but could not be saved because the database is unavailable.'
        );
        schedulePendingQueueRetry(userId, sessionEpoch);
      }
      return { ok: false, reason: dbCtx.reason };
    }

    const { data, error } = await dbCtx.client
      .from('focus_sessions')
      .upsert(
        {
          id: sessionRecord.id,
          user_id: userId,
          client_id: sessionRecord.clientId,
          session_date: sessionRecord.date,
          minutes: Math.max(1, Math.min(1440, Math.round(Number(sessionRecord.minutes) || 1))),
          mode: normalizeFocusMode(sessionRecord.mode)
        },
        { onConflict: 'user_id,client_id' }
      )
      .select('id, client_id, session_date, minutes, mode, created_at')
      .maybeSingle();

    if (!isSameUserSession(sessionEpoch, userId)) {
      return { ok: false, reason: 'session_changed' };
    }

    if (error || !data) {
      console.warn('Focus session upsert failed:', error ? error.message : 'Zero rows returned');
      const nextAttempts = curAttempts + 1;
      sessionRecord.pendingSync = false;
      sessionRecord.syncFailed = true;
      upsertPendingFocusQueueItem(userId, sessionRecord, {
        attempts: nextAttempts,
        nextRetryAt: Date.now() + computeRetryBackoffMs(nextAttempts),
        lastError: error ? error.message : 'zero_rows'
      });
      renderWeeklyAnalytics();
      showToast('Focus time was recorded and queued for retry, but could not be saved to the database.', 'error');
      schedulePendingQueueRetry(userId, sessionEpoch);
      return { ok: false, reason: 'focus_insert_failed' };
    }

    sessionRecord.id = data.id;
    sessionRecord.clientId = data.client_id || data.id;
    sessionRecord.date = normalizeDeadlineDate(data.session_date) || sessionRecord.date;
    sessionRecord.minutes = Math.max(1, Math.round(Number(data.minutes) || sessionRecord.minutes));
    sessionRecord.mode = normalizeFocusMode(data.mode);
    sessionRecord.pendingSync = false;
    sessionRecord.syncFailed = false;
    sessionRecord.createdAt = data.created_at || sessionRecord.createdAt;
    recordedFocusClientIds.add(sessionRecord.clientId);
    recordedFocusClientIds.add(sessionRecord.id);
    removePendingFocusQueueItem(userId, sessionRecord.clientId);
    return { ok: true, session: sessionRecord };
  }

  function retryPendingFocusSessions() {
    if (!ensureCloudReadyForMutation()) return Promise.resolve({ ok: false, reason: 'not_ready' });
    return processPendingWriteQueue({ forceImmediate: true, resetAttempts: true, scope: 'focus' });
  }

  function sanitizePlanToken(rawId, fallbackPrefix = 'plan') {
    const clean = String(rawId || '').replace(/[^a-zA-Z0-9_-]/g, '');
    return clean || `${fallbackPrefix}-${Date.now()}`;
  }

  function normalizeStructuredHabitPlan(planId, rawPlan) {
    const safePlanId = sanitizePlanToken(planId, 'ai-habits');
    const items = rawPlan && Array.isArray(rawPlan.habits) ? rawPlan.habits : [];
    return {
      planId: safePlanId,
      plan: {
        goal: String((rawPlan && rawPlan.goal) || ''),
        habits: items.map((h, idx) => ({
          id: sanitizePlanToken((h && h.id) || `${safePlanId}-habit-${idx}`, safePlanId),
          name: String((h && h.name) || `Habit ${idx + 1}`),
          category: normalizeCategory((h && h.category) || 'wellness'),
          frequency: normalizeHabitFrequency((h && h.frequency) || 'daily'),
          selected: Boolean(h && h.selected)
        }))
      }
    };
  }

  function normalizeStructuredJourneyPlan(planId, rawPlan) {
    const safePlanId = sanitizePlanToken(planId, 'ai-plan');
    const items = rawPlan && Array.isArray(rawPlan.steps) ? rawPlan.steps : [];
    return {
      planId: safePlanId,
      plan: {
        title: String((rawPlan && rawPlan.title) || 'New Journey'),
        steps: items.map((s, idx) => ({
          id: sanitizePlanToken((s && s.id) || `${safePlanId}-step-${idx}`, safePlanId),
          title: String((s && s.title) || `Step ${idx + 1}`),
          description: String((s && s.description) || ''),
          selected: Boolean(s && s.selected)
        }))
      }
    };
  }

  function buildSafeStructuredMetadata(msg) {
    if (!msg || typeof msg !== 'object') return { kind: 'text' };
    const sender = msg.sender === 'user' ? 'user' : 'bot';
    if (sender === 'user') {
      const meta = {
        kind: 'user',
        failed: Boolean(msg.failed)
      };
      if (msg.promptText && String(msg.promptText) !== String(msg.text || '')) {
        meta.promptText = String(msg.promptText);
      }
      return meta;
    }

    if (msg.isError) {
      return {
        kind: 'error',
        retryRequestId: String(msg.retryRequestId || ('retry-' + Date.now())),
        failedPrompt: String(msg.failedPrompt || ''),
        failedUserMsgId: msg.failedUserMsgId ? String(msg.failedUserMsgId) : null
      };
    }

    if (msg.habitPlanId && msg.habitPlan) {
      const norm = normalizeStructuredHabitPlan(msg.habitPlanId, msg.habitPlan);
      return {
        kind: 'habit_plan',
        habitPlanId: norm.planId,
        habitPlan: norm.plan
      };
    }

    if (msg.planId && msg.journeyPlan) {
      const norm = normalizeStructuredJourneyPlan(msg.planId, msg.journeyPlan);
      return {
        kind: 'journey_plan',
        planId: norm.planId,
        journeyPlan: norm.plan
      };
    }

    if (msg.structuredNotice && typeof msg.structuredNotice === 'object') {
      if (msg.structuredNotice.kind === 'habits_created') {
        return {
          kind: 'habits_created',
          count: Math.max(1, Math.round(Number(msg.structuredNotice.count) || 1))
        };
      }
      if (msg.structuredNotice.kind === 'journey_created') {
        return {
          kind: 'journey_created',
          journeyTitle: String(msg.structuredNotice.journeyTitle || 'New Journey'),
          stepCount: Math.max(0, Math.round(Number(msg.structuredNotice.stepCount) || 0)),
          isActive: Boolean(msg.structuredNotice.isActive)
        };
      }
    }

    return {
      kind: msg.unclear ? 'clarification' : 'text'
    };
  }

  function renderAiMessageHtmlFromCanonical(sender, contentText, metadata) {
    const cleanText = String(contentText || '');
    const meta = metadata && typeof metadata === 'object' ? metadata : {};

    if (sender === 'user') {
      return escapeHtml(cleanText);
    }

    if (meta.kind === 'error') {
      const retryId = String(meta.retryRequestId || ('retry-' + Date.now()));
      return buildAiErrorRowHtml(retryId, cleanText || DEFAULT_AI_UNAVAILABLE_TEXT);
    }

    if (meta.kind === 'habit_plan' && meta.habitPlan && Array.isArray(meta.habitPlan.habits)) {
      const norm = normalizeStructuredHabitPlan(meta.habitPlanId || 'ai-habits', meta.habitPlan);
      return renderStructuredHabitPlanHtml(norm.planId, norm.plan.habits, norm.plan.goal);
    }

    if (meta.kind === 'journey_plan' && meta.journeyPlan && Array.isArray(meta.journeyPlan.steps)) {
      const norm = normalizeStructuredJourneyPlan(meta.planId || 'ai-plan', meta.journeyPlan);
      return renderStructuredJourneyPlanHtml(norm.planId, norm.plan);
    }

    if (meta.kind === 'habits_created') {
      const cnt = Math.max(1, Math.round(Number(meta.count) || 1));
      return `<p>🌿 Added <strong>${cnt} habit${cnt > 1 ? 's' : ''}</strong> to your Daily Habits checklist!</p>`;
    }

    if (meta.kind === 'journey_created') {
      const titleEsc = escapeHtml(String(meta.journeyTitle || 'New Journey'));
      const stepCnt = Math.max(0, Math.round(Number(meta.stepCount) || 0));
      const activeClause = meta.isActive ? ' It is now your active climbing mountain!' : '';
      return `<p>🚀 Created your new journey: <strong>${titleEsc}</strong> with <strong>${stepCnt} actionable steps</strong>!${activeClause}</p>`;
    }

    return formatAiReply(cleanText);
  }

  function hydratePlanRegistriesForConversation(conv) {
    if (!conv || !Array.isArray(conv.messages)) return;
    conv.messages.forEach(msg => {
      if (!msg) return;
      if (msg.planId && msg.journeyPlan) {
        state.aiGeneratedPlans[msg.planId] = msg.journeyPlan;
      }
      if (msg.habitPlanId && msg.habitPlan) {
        state.aiGeneratedHabitPlans[msg.habitPlanId] = msg.habitPlan;
      }
    });
  }

  function mapDbAiConversationToApp(row, messages = []) {
    const createdAtMs = row.created_at ? new Date(row.created_at).getTime() : Date.now();
    const updatedAtMs = row.updated_at ? new Date(row.updated_at).getTime() : createdAtMs;
    return {
      id: row.id,
      clientId: row.client_id || row.id,
      title: String(row.title || 'New Conversation'),
      createdAt: Number.isFinite(createdAtMs) ? createdAtMs : Date.now(),
      updatedAt: Number.isFinite(updatedAtMs) ? updatedAtMs : Date.now(),
      persistedInCloud: true,
      pendingSync: false,
      syncFailed: false,
      _resetEpoch: 0,
      messages
    };
  }

  function mapDbAiMessageToApp(row) {
    const sender = row.sender === 'user' ? 'user' : 'bot';
    const contentText = typeof row.content_text === 'string' ? row.content_text : '';
    const rawMeta = (row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata))
      ? row.metadata
      : {};
    const clientMsgId = String(row.client_msg_id || row.id);
    const tsMs = row.created_at ? new Date(row.created_at).getTime() : Date.now();
    const msg = {
      msgId: row.id,
      clientMsgId,
      convId: row.conversation_id,
      sender,
      text: contentText,
      html: renderAiMessageHtmlFromCanonical(sender, contentText, rawMeta),
      timestamp: Number.isFinite(tsMs) ? tsMs : Date.now(),
      messageOrder: Number.isFinite(row.message_order) ? row.message_order : 0,
      pendingSync: false,
      syncFailed: false
    };

    if (sender === 'user') {
      msg.failed = Boolean(rawMeta.failed);
      if (typeof rawMeta.promptText === 'string' && rawMeta.promptText) {
        msg.promptText = rawMeta.promptText;
      }
    } else if (rawMeta.kind === 'error') {
      msg.isError = true;
      msg.retryRequestId = String(rawMeta.retryRequestId || ('retry-' + Date.now()));
      msg.failedPrompt = String(rawMeta.failedPrompt || '');
      msg.failedUserMsgId = rawMeta.failedUserMsgId ? String(rawMeta.failedUserMsgId) : null;
    } else if (rawMeta.kind === 'habit_plan' && rawMeta.habitPlan) {
      const norm = normalizeStructuredHabitPlan(rawMeta.habitPlanId || 'ai-habits', rawMeta.habitPlan);
      msg.habitPlanId = norm.planId;
      msg.habitPlan = norm.plan;
    } else if (rawMeta.kind === 'journey_plan' && rawMeta.journeyPlan) {
      const norm = normalizeStructuredJourneyPlan(rawMeta.planId || 'ai-plan', rawMeta.journeyPlan);
      msg.planId = norm.planId;
      msg.journeyPlan = norm.plan;
    } else if (rawMeta.kind === 'habits_created' || rawMeta.kind === 'journey_created') {
      msg.structuredNotice = Object.assign({}, rawMeta);
    } else if (rawMeta.kind === 'clarification') {
      msg.unclear = true;
    }

    return msg;
  }

  function getNextAiMessageOrder(conv) {
    if (!conv || !Array.isArray(conv.messages)) return 0;
    return conv.messages.reduce((max, m) => {
      if (!m || m.isTyping) return max;
      return Math.max(max, Number.isFinite(m.messageOrder) ? m.messageOrder : -1);
    }, -1) + 1;
  }

  async function ensureAiConversationInDb(dbCtx, conv, userId) {
    if (!conv || !dbCtx || !dbCtx.client) return { ok: false, reason: 'invalid_args' };
    if (deletedAiConversationIds.has(conv.id)) {
      removePendingAiConvQueueItem(userId, conv.id);
      return { ok: false, reason: 'conversation_deleted' };
    }
    const clientId = conv.clientId || conv.id;
    if (persistedAiConversationIds.has(conv.id) && conv.persistedInCloud) {
      removePendingAiConvQueueItem(userId, conv.id);
      return { ok: true, id: conv.id };
    }

    const { data, error } = await dbCtx.client
      .from('ai_conversations')
      .upsert(
        {
          id: conv.id,
          user_id: userId,
          client_id: clientId,
          title: String(conv.title || 'New Conversation')
        },
        { onConflict: 'user_id,client_id' }
      )
      .select('id, client_id, title, created_at, updated_at')
      .maybeSingle();

    if (error || !data) {
      return { ok: false, reason: 'conv_upsert_failed', error };
    }

    conv.id = data.id;
    conv.clientId = data.client_id || data.id;
    conv.title = String(data.title || conv.title || 'New Conversation');
    conv.persistedInCloud = true;
    conv.pendingSync = false;
    conv.syncFailed = false;
    if (data.updated_at) {
      const ts = new Date(data.updated_at).getTime();
      if (Number.isFinite(ts)) conv.updatedAt = ts;
    }
    persistedAiConversationIds.add(conv.id);
    removePendingAiConvQueueItem(userId, conv.id);
    return { ok: true, id: conv.id };
  }

  async function persistAiMessageToDb(conv, msg, sessionEpoch, userId, options = {}) {
    if (!conv || !msg || !isSameUserSession(sessionEpoch, userId)) {
      return { ok: false, reason: 'session_changed' };
    }
    if (deletedAiConversationIds.has(conv.id)) {
      purgeConversationFromPendingQueue(userId, conv.id, { markDeleted: true });
      return { ok: false, reason: 'conversation_deleted' };
    }

    const qBefore = loadPendingWriteQueue(userId);
    const existingQMsg = qBefore.aiMessages.find(m => m && m.convId === conv.id && m.clientMsgId === (msg.clientMsgId || msg.msgId));
    const curMsgAttempts = existingQMsg ? (existingQMsg.attempts || 0) : 0;

    const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
    if (!dbCtx.ok) {
      if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
        const nextAttempts = curMsgAttempts + 1;
        msg.pendingSync = false;
        msg.syncFailed = true;
        upsertPendingAiMsgQueueItem(userId, conv, msg, {
          attempts: nextAttempts,
          nextRetryAt: Date.now() + computeRetryBackoffMs(nextAttempts),
          lastError: dbCtx.reason || 'unavailable'
        });
        handleUnavailableWriteContext(
          dbCtx,
          sessionEpoch,
          userId,
          options.unavailableToast || 'Message kept in chat and queued for retry, but could not be saved because the database is unavailable.'
        );
        schedulePendingQueueRetry(userId, sessionEpoch);
      }
      return { ok: false, reason: dbCtx.reason };
    }

    if (deletedAiConversationIds.has(conv.id)) {
      purgeConversationFromPendingQueue(userId, conv.id, { markDeleted: true });
      return { ok: false, reason: 'conversation_deleted' };
    }

    const convRes = await ensureAiConversationInDb(dbCtx, conv, userId);
    if (!isSameUserSession(sessionEpoch, userId)) {
      return { ok: false, reason: 'session_changed' };
    }
    if (!convRes.ok) {
      if (convRes.reason === 'conversation_deleted') {
        return convRes;
      }
      const nextAttempts = curMsgAttempts + 1;
      const retryAt = Date.now() + computeRetryBackoffMs(nextAttempts);
      conv.pendingSync = false;
      conv.syncFailed = true;
      msg.pendingSync = false;
      msg.syncFailed = true;
      upsertPendingAiConvQueueItem(userId, conv, {
        attempts: nextAttempts,
        nextRetryAt: retryAt,
        lastError: 'conv_upsert_failed'
      });
      upsertPendingAiMsgQueueItem(userId, conv, msg, {
        attempts: nextAttempts,
        nextRetryAt: retryAt,
        lastError: 'conv_save_failed'
      });
      showToast('Conversation kept in chat and queued for retry, but could not be saved to the database.', 'error');
      schedulePendingQueueRetry(userId, sessionEpoch);
      return { ok: false, reason: 'conv_save_failed' };
    }

    const clientMsgId = String(msg.clientMsgId || msg.msgId || generateUuid());
    const rowId = msg.msgId && /^[0-9a-f-]{36}$/i.test(String(msg.msgId)) ? String(msg.msgId) : generateUuid();
    msg.msgId = rowId;
    msg.clientMsgId = clientMsgId;
    msg.convId = conv.id;

    const sender = msg.sender === 'user' ? 'user' : 'bot';
    const contentText = typeof msg.text === 'string' ? msg.text : stripHtmlToText(msg.html || '');
    const metadata = buildSafeStructuredMetadata(msg);
    const messageOrder = Number.isFinite(msg.messageOrder) ? Math.max(0, Math.round(msg.messageOrder)) : 0;

    const { data, error } = await dbCtx.client
      .from('ai_messages')
      .upsert(
        {
          id: rowId,
          user_id: userId,
          conversation_id: conv.id,
          client_msg_id: clientMsgId,
          sender,
          content_text: contentText,
          metadata,
          message_order: messageOrder
        },
        { onConflict: 'conversation_id,client_msg_id' }
      )
      .select('id, conversation_id, client_msg_id, sender, content_text, metadata, message_order, created_at')
      .maybeSingle();

    if (!isSameUserSession(sessionEpoch, userId)) {
      return { ok: false, reason: 'session_changed' };
    }

    if (error || !data) {
      console.warn('AI message upsert failed:', error ? error.message : 'Zero rows returned');
      const nextAttempts = curMsgAttempts + 1;
      msg.pendingSync = false;
      msg.syncFailed = true;
      upsertPendingAiMsgQueueItem(userId, conv, msg, {
        attempts: nextAttempts,
        nextRetryAt: Date.now() + computeRetryBackoffMs(nextAttempts),
        lastError: error ? error.message : 'zero_rows'
      });
      showToast(options.errorToast || 'Message kept in chat and queued for retry, but could not be saved to the database.', 'error');
      schedulePendingQueueRetry(userId, sessionEpoch);
      return { ok: false, reason: 'ai_message_upsert_failed' };
    }

    msg.msgId = data.id;
    msg.clientMsgId = data.client_msg_id || clientMsgId;
    msg.messageOrder = Number.isFinite(data.message_order) ? data.message_order : messageOrder;
    msg.pendingSync = false;
    msg.syncFailed = false;
    persistedAiMessageKeys.add(`${conv.id}:${msg.clientMsgId}`);
    removePendingAiMsgQueueItem(userId, conv.id, msg.clientMsgId);

    // Touch conversation title/updated_at so recent threads sort consistently on reload
    if (options.touchConversation !== false) {
      await dbCtx.client
        .from('ai_conversations')
        .update({ title: String(conv.title || 'New Conversation') })
        .eq('id', conv.id)
        .eq('user_id', userId)
        .select('id, updated_at')
        .maybeSingle();
    }

    return { ok: true, message: msg };
  }

  function processPendingWriteQueue(options = {}) {
    if (!window.__wayloActiveUserId) return Promise.resolve({ ok: false, reason: 'unauthenticated' });
    if (!cloudTasksReady || cloudLoadState !== 'ready') {
      return Promise.resolve({ ok: false, reason: 'not_ready' });
    }
    if (pendingQueueFlushPromise) {
      return pendingQueueFlushPromise;
    }

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const forceImmediate = Boolean(options.forceImmediate);
    const resetAttempts = Boolean(options.resetAttempts);
    const scope = options.scope || 'all'; // 'all' | 'focus' | 'ai'

    const runPromise = enqueueCloudWrite(sessionEpoch, userId, async () => {
      if (!isSameUserSession(sessionEpoch, userId)) {
        return { ok: false, reason: 'session_changed' };
      }
      const now = Date.now();
      let queue = loadPendingWriteQueue(userId);
      let retriedCount = 0;
      let totalDueCount = 0;
      let exhaustedAny = false;

      if (resetAttempts) {
        queue.focusSessions.forEach(r => { if (r) { r.attempts = 0; r.nextRetryAt = 0; } });
        queue.aiConversations.forEach(c => { if (c) { c.attempts = 0; c.nextRetryAt = 0; } });
        queue.aiMessages.forEach(m => { if (m) { m.attempts = 0; m.nextRetryAt = 0; } });
        savePendingWriteQueue(userId, queue);
      }

      const isEligible = (entry) => {
        if (!entry) return false;
        if ((entry.attempts || 0) >= MAX_QUEUE_RETRY_ATTEMPTS) return false;
        if (!forceImmediate && Number.isFinite(entry.nextRetryAt) && entry.nextRetryAt > now) return false;
        return true;
      };

      // 1. Save pending AI parent conversations BEFORE their messages
      if (scope === 'all' || scope === 'ai') {
        const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
        if (dbCtx.ok && isSameUserSession(sessionEpoch, userId)) {
          for (const qConv of queue.aiConversations.slice()) {
            if (!isSameUserSession(sessionEpoch, userId)) break;
            if (deletedAiConversationIds.has(qConv.id) || queue.deletedConvIds.includes(qConv.id)) {
              purgeConversationFromPendingQueue(userId, qConv.id, { markDeleted: true });
              continue;
            }
            if (!isEligible(qConv)) continue;
            totalDueCount++;
            const liveConv = (state.conversations || []).find(c => c && c.id === qConv.id) || {
              id: qConv.id,
              clientId: qConv.clientId || qConv.id,
              title: qConv.title || 'New Conversation',
              createdAt: qConv.createdAt,
              updatedAt: qConv.updatedAt,
              persistedInCloud: false
            };
            const convRes = await ensureAiConversationInDb(dbCtx, liveConv, userId);
            if (!isSameUserSession(sessionEpoch, userId)) break;
            if (convRes && convRes.ok) {
              retriedCount++;
            } else if (convRes && convRes.reason !== 'conversation_deleted') {
              const nextAttempts = (qConv.attempts || 0) + 1;
              if (nextAttempts >= MAX_QUEUE_RETRY_ATTEMPTS) exhaustedAny = true;
              upsertPendingAiConvQueueItem(userId, liveConv, {
                attempts: nextAttempts,
                nextRetryAt: Date.now() + computeRetryBackoffMs(nextAttempts),
                lastError: 'conv_upsert_failed'
              });
            }
          }
        }

        // 2. Save pending AI messages (only when parent is not deleted)
        queue = loadPendingWriteQueue(userId);
        const liveConvs = Array.isArray(state.conversations) ? state.conversations : [];
        const queuedMsgsToTry = queue.aiMessages.slice();
        for (const qMsg of queuedMsgsToTry) {
          if (!isSameUserSession(sessionEpoch, userId)) break;
          if (deletedAiConversationIds.has(qMsg.convId) || queue.deletedConvIds.includes(qMsg.convId)) {
            purgeConversationFromPendingQueue(userId, qMsg.convId, { markDeleted: true });
            continue;
          }
          if (!isEligible(qMsg)) continue;
          totalDueCount++;
          const liveConv = liveConvs.find(c => c && c.id === qMsg.convId);
          if (!liveConv) {
            // Conversation was removed locally
            purgeConversationFromPendingQueue(userId, qMsg.convId, { markDeleted: true });
            continue;
          }
          const liveMsg = (liveConv.messages || []).find(m => m && (m.clientMsgId === qMsg.clientMsgId || m.msgId === qMsg.msgId));
          if (!liveMsg) continue;
          liveMsg.pendingSync = true;
          liveMsg.syncFailed = false;
          const res = await persistAiMessageToDb(liveConv, liveMsg, sessionEpoch, userId, { touchConversation: true });
          if (!isSameUserSession(sessionEpoch, userId)) break;
          if (res && res.ok) {
            retriedCount++;
          } else {
            const latestQueue = loadPendingWriteQueue(userId);
            const updatedQ = latestQueue.aiMessages.find(m => m && m.convId === qMsg.convId && m.clientMsgId === qMsg.clientMsgId);
            if (updatedQ && (updatedQ.attempts || 0) >= MAX_QUEUE_RETRY_ATTEMPTS) {
              exhaustedAny = true;
            }
          }
        }

        // Also cover any in-memory unsynced AI messages not yet in queue
        for (const conv of liveConvs) {
          if (!conv || deletedAiConversationIds.has(conv.id)) continue;
          for (const msg of (conv.messages || [])) {
            if (!msg || msg.isTyping || (!msg.syncFailed && !msg.pendingSync)) continue;
            const latestQueue = loadPendingWriteQueue(userId);
            const alreadyTried = latestQueue.aiMessages.some(qm => qm && qm.convId === conv.id && qm.clientMsgId === (msg.clientMsgId || msg.msgId));
            if (alreadyTried) continue;
            totalDueCount++;
            msg.pendingSync = true;
            msg.syncFailed = false;
            upsertPendingAiMsgQueueItem(userId, conv, msg, { attempts: 0, nextRetryAt: 0 });
            const res = await persistAiMessageToDb(conv, msg, sessionEpoch, userId, { touchConversation: true });
            if (res && res.ok) retriedCount++;
          }
        }
      }

      // 3. Save pending Focus sessions
      if (scope === 'all' || scope === 'focus') {
        queue = loadPendingWriteQueue(userId);
        const focusList = (state.analytics && Array.isArray(state.analytics.focusSessions))
          ? state.analytics.focusSessions
          : [];
        for (const qFs of queue.focusSessions.slice()) {
          if (!isSameUserSession(sessionEpoch, userId)) break;
          if (!isEligible(qFs)) continue;
          totalDueCount++;
          const liveRec = focusList.find(fs => fs && (fs.clientId === qFs.clientId || fs.id === qFs.id));
          if (!liveRec) {
            removePendingFocusQueueItem(userId, qFs.clientId);
            continue;
          }
          liveRec.pendingSync = true;
          liveRec.syncFailed = false;
          const res = await persistFocusSessionToDb(liveRec, sessionEpoch, userId);
          if (!isSameUserSession(sessionEpoch, userId)) break;
          if (res && res.ok) {
            retriedCount++;
          } else {
            const latestQueue = loadPendingWriteQueue(userId);
            const updatedQ = latestQueue.focusSessions.find(r => r && r.clientId === qFs.clientId);
            if (updatedQ && (updatedQ.attempts || 0) >= MAX_QUEUE_RETRY_ATTEMPTS) {
              exhaustedAny = true;
            }
          }
        }

        // Cover any in-memory unsynced focus records not yet in queue
        for (const rec of focusList) {
          if (!rec || (!rec.syncFailed && !rec.pendingSync)) continue;
          const latestQueue = loadPendingWriteQueue(userId);
          const alreadyTried = latestQueue.focusSessions.some(r => r && (r.clientId === rec.clientId || r.id === rec.id));
          if (alreadyTried) continue;
          totalDueCount++;
          rec.pendingSync = true;
          rec.syncFailed = false;
          upsertPendingFocusQueueItem(userId, rec, { attempts: 0, nextRetryAt: 0 });
          const res = await persistFocusSessionToDb(rec, sessionEpoch, userId);
          if (res && res.ok) retriedCount++;
        }

        if (isSameUserSession(sessionEpoch, userId)) {
          renderWeeklyAnalytics();
        }
      }

      if (isSameUserSession(sessionEpoch, userId)) {
        const afterQueue = loadPendingWriteQueue(userId);
        // Prune deletedConvIds once no pending conversations/messages remain
        if (afterQueue.aiConversations.length === 0 && afterQueue.aiMessages.length === 0 && afterQueue.deletedConvIds.length > 0) {
          afterQueue.deletedConvIds = [];
          savePendingWriteQueue(userId, afterQueue);
        }
        const remainingCount = afterQueue.focusSessions.length + afterQueue.aiConversations.length + afterQueue.aiMessages.length;
        if (retriedCount > 0 && remainingCount === 0 && options.reason && options.reason !== 'initial') {
          showToast('Unsaved changes synced to your account.', 'info');
        } else if (exhaustedAny && remainingCount > 0) {
          showToast('Some unsaved changes could not be synced after multiple attempts and remain queued locally.', 'error');
        }
        if (remainingCount > 0) {
          schedulePendingQueueRetry(userId, sessionEpoch);
        }
      }

      return { ok: retriedCount === totalDueCount, retried: retriedCount };
    });

    const flushWrapper = runPromise.finally(() => {
      if (pendingQueueFlushPromise === flushWrapper) {
        pendingQueueFlushPromise = null;
      }
    });
    pendingQueueFlushPromise = flushWrapper;
    return flushWrapper;
  }

  function retryPendingAiMessages() {
    if (!ensureCloudReadyForMutation()) return Promise.resolve({ ok: false, reason: 'not_ready' });
    return processPendingWriteQueue({ forceImmediate: true, resetAttempts: true, scope: 'ai' });
  }

  const VALID_NOTIFICATION_TYPES = new Set([
    'task_due',
    'task_overdue',
    'journey_complete',
    'habit_reminder',
    'habit_streak'
  ]);
  const VALID_NOTIFICATION_SECTIONS = new Set([
    'tasksCard',
    'journeysSection',
    'habitsCard'
  ]);

  function mapDbNotificationToApp(row) {
    const dedupKey = String((row && (row.dedup_key || row.id)) || '');
    const tsMs = row && row.created_at ? new Date(row.created_at).getTime() : Date.now();
    return {
      id: dedupKey,
      dedupKey,
      dbId: (row && row.id) || null,
      type: (row && VALID_NOTIFICATION_TYPES.has(row.type)) ? row.type : 'task_due',
      title: String((row && row.title) || ''),
      message: String((row && row.message) || ''),
      timestamp: Number.isFinite(tsMs) ? tsMs : Date.now(),
      read: Boolean(row && row.read),
      targetId: (row && row.target_client_id) || null,
      targetSection: (row && VALID_NOTIFICATION_SECTIONS.has(row.target_section)) ? row.target_section : null,
      icon: (row && row.icon) || 'bell',
      colorClass: (row && row.color_class) || 'clock'
    };
  }

  function buildDbNotificationPayload(notif, userId) {
    const dedupKey = String((notif && (notif.dedupKey || notif.id)) || '').trim();
    if (!dedupKey) return null;
    const cleanType = VALID_NOTIFICATION_TYPES.has(notif.type) ? notif.type : 'task_due';
    const cleanSection = VALID_NOTIFICATION_SECTIONS.has(notif.targetSection) ? notif.targetSection : null;
    return {
      id: (notif.dbId && /^[0-9a-f-]{36}$/i.test(String(notif.dbId))) ? String(notif.dbId) : generateUuid(),
      user_id: userId,
      dedup_key: dedupKey,
      type: cleanType,
      title: String(notif.title || 'Notification'),
      message: String(notif.message || ''),
      read: Boolean(notif.read),
      target_client_id: notif.targetId ? String(notif.targetId) : null,
      target_section: cleanSection,
      icon: notif.icon ? String(notif.icon) : 'bell',
      color_class: notif.colorClass ? String(notif.colorClass) : 'clock'
    };
  }

  function applyQuickTasksCollapsedUi() {
    if (dom.quickTasksBody) {
      dom.quickTasksBody.classList.toggle('collapsed', Boolean(state.quickTasksCollapsed));
    }
    const chevron = document.getElementById('quickTasksChevron');
    if (chevron) {
      chevron.setAttribute('data-lucide', state.quickTasksCollapsed ? 'chevron-right' : 'chevron-down');
      refreshIcons();
    }
  }

  function getNextJourneySortOrder() {
    return (state.journeys || []).reduce(
      (max, j, idx) => Math.max(max, Number.isFinite(j.sortOrder) ? j.sortOrder : idx),
      -1
    ) + 1;
  }

  function getNextTaskSortOrder(journeyId = null) {
    const scope = (state.tasks || []).filter(t => (t.journeyId || null) === (journeyId || null));
    return scope.reduce(
      (max, t, idx) => Math.max(max, Number.isFinite(t.sortOrder) ? t.sortOrder : idx),
      -1
    ) + 1;
  }

  function compareTasksBySortOrder(a, b, fallbackIdxMap = null) {
    const aOrder = Number.isFinite(a && a.sortOrder) ? a.sortOrder : Number.MAX_SAFE_INTEGER;
    const bOrder = Number.isFinite(b && b.sortOrder) ? b.sortOrder : Number.MAX_SAFE_INTEGER;
    if (aOrder !== bOrder) return aOrder - bOrder;
    const aCreated = a && a.createdAt ? Date.parse(a.createdAt) : NaN;
    const bCreated = b && b.createdAt ? Date.parse(b.createdAt) : NaN;
    if (Number.isFinite(aCreated) && Number.isFinite(bCreated) && aCreated !== bCreated) {
      return aCreated - bCreated;
    }
    if (fallbackIdxMap) {
      return (fallbackIdxMap.get(a) ?? 0) - (fallbackIdxMap.get(b) ?? 0);
    }
    return 0;
  }

  function getJourneyStepsOrdered(journeyId, taskList = null) {
    if (!journeyId) return [];
    const source = Array.isArray(taskList) ? taskList : (Array.isArray(state.tasks) ? state.tasks : []);
    const matched = source.filter(t => t && t.journeyId === journeyId);
    if (matched.length <= 1) return matched;
    const idxMap = new Map(matched.map((t, idx) => [t, idx]));
    return matched.slice().sort((a, b) => compareTasksBySortOrder(a, b, idxMap));
  }

  function extractExplicitAiSequenceNumber(title) {
    const text = String(title || '').trim();
    if (!text) return null;
    const match = text.match(/^(?:day|week|phase|stage|module|lesson|step)\s*#?\s*(\d{1,3})\s*(?:[:.\-–—]|\s|$)/i);
    if (!match) return null;
    const num = parseInt(match[1], 10);
    return Number.isFinite(num) && num >= 1 ? num : null;
  }

  function findAiPlanStepIndexForTask(plan, taskTitle, reservedIndices = null) {
    if (!plan || !Array.isArray(plan.steps) || plan.steps.length === 0) return -1;
    const targetNorm = normalizeComparableAiItemText(taskTitle);
    if (!targetNorm) return -1;
    for (let idx = 0; idx < plan.steps.length; idx++) {
      if (reservedIndices && reservedIndices.has(idx)) continue;
      const step = plan.steps[idx];
      if (!step) continue;
      const rawTitle = normalizeComparableAiItemText(step.title);
      const fullTitle = normalizeComparableAiItemText(formatAiJourneyStepTitle(step));
      if ((rawTitle && rawTitle === targetNorm) || (fullTitle && fullTitle === targetNorm)) {
        return idx;
      }
    }
    return -1;
  }

  function getAllLoadedAiJourneyPlans() {
    const plans = [];
    const seen = new Set();
    const pushPlan = (plan) => {
      if (!plan || !Array.isArray(plan.steps) || plan.steps.length === 0) return;
      if (seen.has(plan)) return;
      seen.add(plan);
      plans.push(plan);
    };
    if (state && state.aiGeneratedPlans && typeof state.aiGeneratedPlans === 'object') {
      Object.values(state.aiGeneratedPlans).forEach(pushPlan);
    }
    if (state && Array.isArray(state.conversations)) {
      state.conversations.forEach(conv => {
        if (!conv || !Array.isArray(conv.messages)) return;
        conv.messages.forEach(msg => {
          if (msg && msg.journeyPlan) {
            pushPlan(msg.journeyPlan);
          }
        });
      });
    }
    return plans;
  }

  function findMatchingAiPlanForJourney(journey, steps, candidatePlans) {
    if (!journey || !Array.isArray(steps) || steps.length < 2 || !Array.isArray(candidatePlans)) return null;
    const normJourneyTitle = normalizeComparableAiItemText(journey.title);
    let bestPlan = null;
    let bestMatchCount = 0;

    candidatePlans.forEach(plan => {
      if (!plan || !Array.isArray(plan.steps) || plan.steps.length < 2) return;
      const idMatched = Boolean(plan.createdJourneyId && plan.createdJourneyId === journey.id);
      const titleMatched = Boolean(normJourneyTitle && normalizeComparableAiItemText(plan.title) === normJourneyTitle);
      if (!idMatched && !titleMatched) return;

      const used = new Set();
      let matchedCount = 0;
      steps.forEach(stepTask => {
        const idx = findAiPlanStepIndexForTask(plan, stepTask && stepTask.title, used);
        if (idx >= 0) {
          used.add(idx);
          matchedCount++;
        }
      });

      if (matchedCount >= 2 && matchedCount > bestMatchCount) {
        bestMatchCount = matchedCount;
        bestPlan = plan;
      }
    });

    return bestPlan;
  }

  function computeOrderedAiJourneyLayout(existingSteps, newEntries, sourcePlan) {
    const planLength = sourcePlan && Array.isArray(sourcePlan.steps) ? sourcePlan.steps.length : 0;
    const reservedIndices = new Set();
    (Array.isArray(newEntries) ? newEntries : []).forEach(entry => {
      if (entry && Number.isFinite(entry.stepIdx)) {
        reservedIndices.add(entry.stepIdx);
      }
    });

    const items = [];
    (Array.isArray(existingSteps) ? existingSteps : []).forEach((task, orderIdx) => {
      let planIdx = null;
      if (sourcePlan) {
        const matchedIdx = findAiPlanStepIndexForTask(sourcePlan, task && task.title, reservedIndices);
        if (matchedIdx >= 0) {
          reservedIndices.add(matchedIdx);
          planIdx = matchedIdx;
        }
      }
      items.push({
        kind: 'existing',
        task,
        planIdx,
        tieOrder: orderIdx
      });
    });

    (Array.isArray(newEntries) ? newEntries : []).forEach((entry, orderIdx) => {
      items.push({
        kind: 'new',
        entry,
        planIdx: entry && Number.isFinite(entry.stepIdx) ? entry.stepIdx : null,
        tieOrder: orderIdx
      });
    });

    const planItems = items
      .filter(item => Number.isFinite(item.planIdx))
      .sort((a, b) => (a.planIdx - b.planIdx) || (a.kind === 'existing' ? -1 : 1) || (a.tieOrder - b.tieOrder));
    const trailingItems = items
      .filter(item => !Number.isFinite(item.planIdx))
      .sort((a, b) => (a.kind === 'existing' && b.kind !== 'existing' ? -1 : (a.kind !== 'existing' && b.kind === 'existing' ? 1 : (a.tieOrder - b.tieOrder))));

    const ordered = [...planItems, ...trailingItems];
    const usedSlots = new Set();
    let maxPlanSlot = Math.max(-1, planLength - 1);

    ordered.forEach(item => {
      if (Number.isFinite(item.planIdx) && !usedSlots.has(item.planIdx)) {
        item.targetSortOrder = item.planIdx;
        usedSlots.add(item.planIdx);
        maxPlanSlot = Math.max(maxPlanSlot, item.targetSortOrder);
      } else if (Number.isFinite(item.planIdx)) {
        let nextSlot = item.planIdx + 1;
        while (usedSlots.has(nextSlot)) nextSlot++;
        item.targetSortOrder = nextSlot;
        usedSlots.add(nextSlot);
        maxPlanSlot = Math.max(maxPlanSlot, nextSlot);
      }
    });

    let manualSlot = Math.max(planLength, maxPlanSlot + 1);
    ordered.forEach(item => {
      if (!Number.isFinite(item.targetSortOrder)) {
        while (usedSlots.has(manualSlot)) manualSlot++;
        item.targetSortOrder = manualSlot;
        usedSlots.add(manualSlot);
        manualSlot++;
      }
    });

    return ordered;
  }

  function repairExistingJourneyStepOrdersFromCloud(userId, sessionEpoch) {
    if (!userId || !Array.isArray(state.journeys) || !Array.isArray(state.tasks)) return;
    const candidatePlans = getAllLoadedAiJourneyPlans();
    const pendingUpdates = [];

    state.journeys.forEach(journey => {
      if (!journey) return;
      const currentSteps = getJourneyStepsOrdered(journey.id);
      if (currentSteps.length < 2) return;

      const matchedPlan = findMatchingAiPlanForJourney(journey, currentSteps, candidatePlans);
      if (matchedPlan) {
        if (!matchedPlan.createdJourneyId) {
          matchedPlan.createdJourneyId = journey.id;
        }
        const layout = computeOrderedAiJourneyLayout(currentSteps, [], matchedPlan);
        const reorderedIds = layout.map(item => item.task.id);
        const orderChanged = reorderedIds.some((id, idx) => currentSteps[idx] && currentSteps[idx].id !== id);
        if (!orderChanged) return;

        layout.forEach(item => {
          const prevOrder = Number.isFinite(item.task.sortOrder) ? item.task.sortOrder : null;
          if (prevOrder !== item.targetSortOrder) {
            item.task.sortOrder = item.targetSortOrder;
            pendingUpdates.push({ id: item.task.id, sortOrder: item.targetSortOrder });
          }
        });
        return;
      }

      const seqNums = currentSteps.map(t => extractExplicitAiSequenceNumber(t.title));
      const allExplicit = seqNums.every(n => Number.isFinite(n));
      if (!allExplicit) return;
      const uniqueNums = new Set(seqNums);
      if (uniqueNums.size !== currentSteps.length) return;

      const reordered = currentSteps
        .map((task, idx) => ({ task, num: seqNums[idx], idx }))
        .sort((a, b) => (a.num - b.num) || (a.idx - b.idx))
        .map(item => item.task);

      const orderChanged = reordered.some((task, idx) => task.id !== currentSteps[idx].id);
      if (!orderChanged) return;

      reordered.forEach((task, newSortOrder) => {
        const prevOrder = Number.isFinite(task.sortOrder) ? task.sortOrder : null;
        if (prevOrder !== newSortOrder) {
          task.sortOrder = newSortOrder;
          pendingUpdates.push({ id: task.id, sortOrder: newSortOrder });
        }
      });
    });

    if (pendingUpdates.length === 0) return;

    enqueueCloudWrite(sessionEpoch, userId, async () => {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok) return { ok: false, reason: dbCtx.reason };
      const { client } = dbCtx;
      const results = await Promise.all(
        pendingUpdates.map(u =>
          client
            .from('tasks')
            .update({ sort_order: u.sortOrder })
            .eq('id', u.id)
            .eq('user_id', userId)
            .select('id')
            .maybeSingle()
        )
      );
      if (!isSameUserSession(sessionEpoch, userId)) return { ok: false, reason: 'session_changed' };
      const anyFailed = results.some(r => !r || r.error);
      if (anyFailed) {
        console.warn('Could not persist repaired journey step ordering to Supabase.');
        return { ok: false, reason: 'repair_update_failed' };
      }
      return { ok: true, updatedCount: pendingUpdates.length };
    });
  }

  const SUPABASE_HYDRATION_PAGE_SIZE = 1000;
  const SUPABASE_HYDRATION_MAX_PAGES = 100;

  async function fetchAllPaginatedRows(buildQueryFn, options = {}) {
    const pageSize = Math.max(1, Math.min(SUPABASE_HYDRATION_PAGE_SIZE, Number(options.pageSize) || SUPABASE_HYDRATION_PAGE_SIZE));
    const maxPages = Math.max(1, Number(options.maxPages) || SUPABASE_HYDRATION_MAX_PAGES);
    const dedupKeyFn = typeof options.dedupKeyFn === 'function' ? options.dedupKeyFn : (row => row && row.id);
    const rows = [];
    const seenKeys = new Set();

    for (let page = 0; page < maxPages; page++) {
      const from = page * pageSize;
      const to = from + pageSize - 1;
      let query = buildQueryFn();
      const supportsRange = Boolean(query && typeof query.range === 'function');
      if (supportsRange) {
        query = query.range(from, to);
      }

      const res = await query;
      if (!res || res.error) {
        return { data: null, error: (res && res.error) || { message: 'Query failed' } };
      }

      const batch = Array.isArray(res.data) ? res.data : [];
      for (let i = 0; i < batch.length; i++) {
        const row = batch[i];
        const key = dedupKeyFn(row);
        if (key !== null && key !== undefined) {
          const keyStr = String(key);
          if (seenKeys.has(keyStr)) continue;
          seenKeys.add(keyStr);
        }
        rows.push(row);
      }

      if (!supportsRange || batch.length < pageSize) {
        break;
      }
    }

    return { data: rows, error: null };
  }

  async function syncTasksAndJourneysFromSupabase(userId, sessionEpoch) {
    if (!isSameUserSession(sessionEpoch, userId)) return;
    cloudLoadState = 'loading';
    cloudTasksReady = false;

    const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
    if (!dbCtx.ok) {
      if (dbCtx.reason === 'session_changed' || !isSameUserSession(sessionEpoch, userId)) return;
      cloudTasksReady = false;
      cloudLoadState = 'error';
      if (dbCtx.reason === 'unauthenticated') {
        if (window.WayloAuth && typeof window.WayloAuth.handleSessionExpired === 'function') {
          window.WayloAuth.handleSessionExpired('Your session has expired. Please sign in again.');
        } else {
          showToast('Authentication session unavailable. Please sign in again.', 'error');
        }
      } else {
        showToast('Database connection is unavailable. Could not load tasks and journeys.', 'error');
      }
      return;
    }

    const { client } = dbCtx;
    try {
      const [
        profileRes,
        journeysRes,
        tasksRes,
        completionsRes,
        settingsRes,
        habitsRes,
        habitCompletionsRes,
        focusSessionsRes,
        aiConvsRes,
        aiMsgsRes,
        notifsRes,
        dismissedNotifsRes
      ] = await Promise.all([
        client
          .from('profiles')
          .select('user_id, display_name, avatar_path')
          .eq('user_id', userId)
          .maybeSingle(),
        fetchAllPaginatedRows(() => client
          .from('journeys')
          .select('id, user_id, client_id, title, is_collapsed, sort_order, created_at')
          .eq('user_id', userId)
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true })
          .order('id', { ascending: true })
        ),
        fetchAllPaginatedRows(() => client
          .from('tasks')
          .select('id, user_id, client_id, journey_id, title, category, scheduled_time_label, priority, deadline, deadline_time, duration_minutes, completed, completed_at, completed_date, sort_order, created_at')
          .eq('user_id', userId)
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true })
          .order('id', { ascending: true })
        ),
        fetchAllPaginatedRows(() => client
          .from('task_completions')
          .select('id, user_id, task_id, client_task_id, title_snapshot, completed_date, completed_at')
          .eq('user_id', userId)
          .order('completed_at', { ascending: true })
          .order('id', { ascending: true })
        ),
        client
          .from('user_settings')
          .select('user_id, active_journey_id, quick_tasks_collapsed, ai_personalization_enabled')
          .eq('user_id', userId)
          .maybeSingle(),
        fetchAllPaginatedRows(() => client
          .from('habits')
          .select('id, user_id, client_id, name, category, frequency, longest_streak, sort_order, created_at')
          .eq('user_id', userId)
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true })
          .order('id', { ascending: true })
        ),
        fetchAllPaginatedRows(() => client
          .from('habit_completions')
          .select('id, user_id, habit_id, completed_date, created_at')
          .eq('user_id', userId)
          .order('completed_date', { ascending: true })
          .order('id', { ascending: true })
        ),
        fetchAllPaginatedRows(() => client
          .from('focus_sessions')
          .select('id, user_id, client_id, session_date, minutes, mode, created_at')
          .eq('user_id', userId)
          .order('session_date', { ascending: true })
          .order('created_at', { ascending: true })
          .order('id', { ascending: true })
        ),
        fetchAllPaginatedRows(() => client
          .from('ai_conversations')
          .select('id, user_id, client_id, title, created_at, updated_at')
          .eq('user_id', userId)
          .order('updated_at', { ascending: false })
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
        ),
        fetchAllPaginatedRows(() => client
          .from('ai_messages')
          .select('id, user_id, conversation_id, client_msg_id, sender, content_text, metadata, message_order, created_at')
          .eq('user_id', userId)
          .order('message_order', { ascending: true })
          .order('created_at', { ascending: true })
          .order('id', { ascending: true })
        ),
        fetchAllPaginatedRows(() => client
          .from('notifications')
          .select('id, user_id, dedup_key, type, title, message, read, target_client_id, target_section, icon, color_class, created_at')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
        ),
        fetchAllPaginatedRows(
          () => client
            .from('dismissed_notifications')
            .select('user_id, dedup_key, dismissed_at')
            .eq('user_id', userId)
            .order('dismissed_at', { ascending: true })
            .order('dedup_key', { ascending: true }),
          { dedupKeyFn: row => row && row.dedup_key }
        )
      ]);

      if (!isSameUserSession(sessionEpoch, userId)) return;

      const loadError =
        profileRes.error ||
        journeysRes.error ||
        tasksRes.error ||
        completionsRes.error ||
        settingsRes.error ||
        habitsRes.error ||
        habitCompletionsRes.error ||
        focusSessionsRes.error ||
        aiConvsRes.error ||
        aiMsgsRes.error ||
        notifsRes.error ||
        dismissedNotifsRes.error;
      if (loadError) {
        console.warn('Supabase workspace load error:', loadError.message || loadError);
        cloudTasksReady = false;
        cloudLoadState = 'error';
        showToast('Could not load workspace data from database.', 'error');
        return;
      }

      const mappedJourneys = (Array.isArray(journeysRes.data) ? journeysRes.data : [])
        .map((row, idx) => mapDbJourneyToApp(row, idx));
      const mappedTasks = (Array.isArray(tasksRes.data) ? tasksRes.data : [])
        .map((row, idx) => mapDbTaskToApp(row, idx));
      const mappedCompletions = (Array.isArray(completionsRes.data) ? completionsRes.data : [])
        .map(mapDbCompletionToApp);
      const settingsRow = settingsRes.data || null;

      const completionsByHabitId = new Map();
      (Array.isArray(habitCompletionsRes.data) ? habitCompletionsRes.data : []).forEach(row => {
        if (!row || !row.habit_id) return;
        const cleanDate = normalizeDeadlineDate(row.completed_date);
        if (!cleanDate) return;
        if (!completionsByHabitId.has(row.habit_id)) {
          completionsByHabitId.set(row.habit_id, new Set());
        }
        completionsByHabitId.get(row.habit_id).add(cleanDate);
      });
      const mappedHabits = (Array.isArray(habitsRes.data) ? habitsRes.data : [])
        .map((row, idx) => mapDbHabitToApp(row, completionsByHabitId, idx));

      const mappedFocusSessions = (Array.isArray(focusSessionsRes.data) ? focusSessionsRes.data : [])
        .map(mapDbFocusSessionToApp);
      const seenFocusClientIds = new Set();
      mappedFocusSessions.forEach(fs => {
        if (fs.clientId) seenFocusClientIds.add(fs.clientId);
        if (fs.id) seenFocusClientIds.add(fs.id);
      });

      // Preserve any unsaved/pending in-session focus records created while initial sync was in flight
      const pendingQueue = loadPendingWriteQueue(userId);
      let pendingQueueModified = false;
      (pendingQueue.deletedConvIds || []).forEach(id => {
        if (id) deletedAiConversationIds.add(String(id));
      });

      const existingFocusSessions = (state.analytics && Array.isArray(state.analytics.focusSessions))
        ? state.analytics.focusSessions
        : [];
      const preservedPendingSessions = existingFocusSessions.filter(fs =>
        fs && (fs.pendingSync || fs.syncFailed) && fs.clientId && !seenFocusClientIds.has(fs.clientId)
      );
      const preservedFocusIds = new Set(preservedPendingSessions.map(fs => fs.clientId));

      // Prune focus items already confirmed in DB, restore remaining durable queue items
      const nextQueuedFocus = [];
      (pendingQueue.focusSessions || []).forEach(qFs => {
        if (!qFs || !qFs.clientId) return;
        if (seenFocusClientIds.has(qFs.clientId)) {
          pendingQueueModified = true;
          return;
        }
        nextQueuedFocus.push(qFs);
        if (!preservedFocusIds.has(qFs.clientId)) {
          preservedFocusIds.add(qFs.clientId);
          preservedPendingSessions.push({
            id: qFs.id || qFs.clientId,
            clientId: qFs.clientId,
            date: normalizeDeadlineDate(qFs.date) || DateUtils.getLocalDateString(),
            minutes: Math.max(1, Math.min(1440, Math.round(Number(qFs.minutes) || 1))),
            mode: normalizeFocusMode(qFs.mode),
            pendingSync: true,
            syncFailed: false,
            createdAt: qFs.createdAt || new Date().toISOString()
          });
        }
      });
      if (nextQueuedFocus.length !== (pendingQueue.focusSessions || []).length) {
        pendingQueue.focusSessions = nextQueuedFocus;
        pendingQueueModified = true;
      }

      const mergedFocusSessions = [...mappedFocusSessions, ...preservedPendingSessions];
      recordedFocusClientIds.clear();
      mergedFocusSessions.forEach(fs => {
        if (fs.clientId) recordedFocusClientIds.add(fs.clientId);
        if (fs.id) recordedFocusClientIds.add(fs.id);
      });

      // Map authoritative AI conversations & messages
      const messagesByConvId = new Map();
      const seenMsgKeys = new Set();
      persistedAiMessageKeys.clear();
      (Array.isArray(aiMsgsRes.data) ? aiMsgsRes.data : []).forEach(row => {
        if (!row || !row.conversation_id) return;
        const mappedMsg = mapDbAiMessageToApp(row);
        const dedupKey = `${row.conversation_id}:${mappedMsg.clientMsgId || mappedMsg.msgId}`;
        if (seenMsgKeys.has(dedupKey)) return;
        seenMsgKeys.add(dedupKey);
        persistedAiMessageKeys.add(dedupKey);
        if (!messagesByConvId.has(row.conversation_id)) {
          messagesByConvId.set(row.conversation_id, []);
        }
        messagesByConvId.get(row.conversation_id).push(mappedMsg);
      });

      persistedAiConversationIds.clear();
      const mappedConversations = (Array.isArray(aiConvsRes.data) ? aiConvsRes.data : []).map(row => {
        persistedAiConversationIds.add(row.id);
        const msgs = (messagesByConvId.get(row.id) || []).slice().sort((a, b) => {
          const orderDiff = (a.messageOrder || 0) - (b.messageOrder || 0);
          if (orderDiff !== 0) return orderDiff;
          return (a.timestamp || 0) - (b.timestamp || 0);
        });
        return mapDbAiConversationToApp(row, msgs);
      });

      // Restore unsaved AI conversations from durable queue (skipping deleted conversations and pruning synced ones)
      const nextQueuedConvs = [];
      (pendingQueue.aiConversations || []).forEach(qConv => {
        if (!qConv || !qConv.id) return;
        if (deletedAiConversationIds.has(qConv.id) || persistedAiConversationIds.has(qConv.id)) {
          pendingQueueModified = true;
          return;
        }
        nextQueuedConvs.push(qConv);
        if (!mappedConversations.some(c => c.id === qConv.id)) {
          mappedConversations.push({
            id: qConv.id,
            clientId: qConv.clientId || qConv.id,
            title: String(qConv.title || 'New Conversation'),
            createdAt: Number.isFinite(qConv.createdAt) ? qConv.createdAt : Date.now(),
            updatedAt: Number.isFinite(qConv.updatedAt) ? qConv.updatedAt : Date.now(),
            persistedInCloud: false,
            pendingSync: true,
            syncFailed: false,
            _resetEpoch: 0,
            messages: []
          });
        }
      });
      if (nextQueuedConvs.length !== (pendingQueue.aiConversations || []).length) {
        pendingQueue.aiConversations = nextQueuedConvs;
        pendingQueueModified = true;
      }

      // Restore unsaved AI messages from durable queue (skipping deleted conversations and pruning synced ones)
      const nextQueuedMsgs = [];
      (pendingQueue.aiMessages || []).forEach(qMsg => {
        if (!qMsg || !qMsg.convId || !qMsg.clientMsgId) return;
        const msgDedupKey = `${qMsg.convId}:${qMsg.clientMsgId}`;
        if (deletedAiConversationIds.has(qMsg.convId) || seenMsgKeys.has(msgDedupKey)) {
          pendingQueueModified = true;
          return;
        }
        nextQueuedMsgs.push(qMsg);
        seenMsgKeys.add(msgDedupKey);

        let parentConv = mappedConversations.find(c => c && c.id === qMsg.convId);
        if (!parentConv) {
          parentConv = {
            id: qMsg.convId,
            clientId: qMsg.convId,
            title: String(qMsg.convTitle || 'New Conversation'),
            createdAt: Number.isFinite(qMsg.timestamp) ? qMsg.timestamp : Date.now(),
            updatedAt: Number.isFinite(qMsg.timestamp) ? qMsg.timestamp : Date.now(),
            persistedInCloud: false,
            pendingSync: true,
            syncFailed: false,
            _resetEpoch: 0,
            messages: []
          };
          mappedConversations.push(parentConv);
        }

        const restoredMsg = mapDbAiMessageToApp({
          id: qMsg.msgId || qMsg.clientMsgId,
          conversation_id: qMsg.convId,
          client_msg_id: qMsg.clientMsgId,
          sender: qMsg.sender === 'user' ? 'user' : 'bot',
          content_text: typeof qMsg.text === 'string' ? qMsg.text : '',
          metadata: sanitizePendingQueueMetadata(qMsg.metadata),
          message_order: Number.isFinite(qMsg.messageOrder) ? qMsg.messageOrder : 0,
          created_at: new Date(Number.isFinite(qMsg.timestamp) ? qMsg.timestamp : Date.now()).toISOString()
        });
        restoredMsg.pendingSync = true;
        restoredMsg.syncFailed = false;
        parentConv.messages.push(restoredMsg);
        parentConv.messages.sort((a, b) => ((a.messageOrder || 0) - (b.messageOrder || 0)) || ((a.timestamp || 0) - (b.timestamp || 0)));
        if (Number.isFinite(qMsg.timestamp) && qMsg.timestamp > (parentConv.updatedAt || 0)) {
          parentConv.updatedAt = qMsg.timestamp;
        }
      });
      if (nextQueuedMsgs.length !== (pendingQueue.aiMessages || []).length) {
        pendingQueue.aiMessages = nextQueuedMsgs;
        pendingQueueModified = true;
      }

      if (pendingQueue.aiConversations.length === 0 && pendingQueue.aiMessages.length === 0 && (pendingQueue.deletedConvIds || []).length > 0) {
        pendingQueue.deletedConvIds = [];
        pendingQueueModified = true;
      }
      if (pendingQueueModified) {
        savePendingWriteQueue(userId, pendingQueue);
      }

      // Preserve any unsaved/failed in-session AI conversations or messages (e.g. if syncFromCloud is re-run)
      const existingConvs = Array.isArray(state.conversations) ? state.conversations : [];
      existingConvs.forEach(localConv => {
        if (!localConv || deletedAiConversationIds.has(localConv.id)) return;
        const unsavedMsgs = (localConv.messages || []).filter(m => m && !m.isTyping && (m.pendingSync || m.syncFailed));
        const existingMapped = mappedConversations.find(c => c.id === localConv.id);
        if (existingMapped) {
          unsavedMsgs.forEach(um => {
            const key = `${existingMapped.id}:${um.clientMsgId || um.msgId}`;
            if (!seenMsgKeys.has(key)) {
              seenMsgKeys.add(key);
              existingMapped.messages.push(um);
            }
          });
          existingMapped.messages.sort((a, b) => ((a.messageOrder || 0) - (b.messageOrder || 0)) || ((a.timestamp || 0) - (b.timestamp || 0)));
          if (localConv.updatedAt && localConv.updatedAt > (existingMapped.updatedAt || 0)) {
            existingMapped.updatedAt = localConv.updatedAt;
          }
        } else if (unsavedMsgs.length > 0 || localConv.pendingSync || localConv.syncFailed) {
          mappedConversations.push(localConv);
        }
      });

      mappedConversations.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

      let resolvedConversations = mappedConversations;
      if (resolvedConversations.length === 0) {
        resolvedConversations = [createNewConversationObj('New Conversation', { persistedInCloud: false })];
      }

      const prevActiveConvId = state.activeConversationId;
      const nextActiveConv = (prevActiveConvId && resolvedConversations.find(c => c.id === prevActiveConvId))
        || resolvedConversations[0];

      let resolvedActiveJourneyId = null;
      if (
        settingsRow &&
        settingsRow.active_journey_id &&
        mappedJourneys.some(j => j.id === settingsRow.active_journey_id)
      ) {
        resolvedActiveJourneyId = settingsRow.active_journey_id;
      } else if (mappedJourneys.length > 0) {
        resolvedActiveJourneyId = mappedJourneys[0].id;
      }

      state.journeys = mappedJourneys;
      state.tasks = mappedTasks;
      state.habits = mappedHabits;
      state.activeJourneyId = resolvedActiveJourneyId;
      state.quickTasksCollapsed = Boolean(settingsRow && settingsRow.quick_tasks_collapsed);
      state.aiPersonalizationEnabled = Boolean(settingsRow && settingsRow.ai_personalization_enabled === true);
      syncPersonalizedAiToggles();

      state.conversations = resolvedConversations;
      state.activeConversationId = nextActiveConv ? nextActiveConv.id : null;
      state.chatMessages = nextActiveConv && Array.isArray(nextActiveConv.messages) ? nextActiveConv.messages : [];
      state.aiGeneratedPlans = {};
      state.aiGeneratedHabitPlans = {};
      if (nextActiveConv) {
        hydratePlanRegistriesForConversation(nextActiveConv);
      }
      repairExistingJourneyStepOrdersFromCloud(userId, sessionEpoch);

      if (!state.analytics || typeof state.analytics !== 'object') {
        state.analytics = { focusSessions: [], taskCompletions: [] };
      }
      state.analytics.taskCompletions = mappedCompletions;
      state.analytics.focusSessions = mergedFocusSessions;
      analytics = state.analytics;
      syncGlobalTaskAliases();

      // Map authoritative notifications & dismissed_notifications
      const dismissedNotifSet = new Set();
      (Array.isArray(dismissedNotifsRes.data) ? dismissedNotifsRes.data : []).forEach(row => {
        if (row && row.dedup_key) {
          dismissedNotifSet.add(String(row.dedup_key));
        }
      });

      persistedNotifKeys.clear();
      const seenNotifKeys = new Set();
      const mappedNotifications = [];
      (Array.isArray(notifsRes.data) ? notifsRes.data : []).forEach(row => {
        if (!row || !row.dedup_key) return;
        const key = String(row.dedup_key);
        persistedNotifKeys.add(key);
        if (dismissedNotifSet.has(key) || seenNotifKeys.has(key)) return;
        seenNotifKeys.add(key);
        mappedNotifications.push(mapDbNotificationToApp(row));
      });
      mappedNotifications.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

      state.dismissedNotifs = Array.from(dismissedNotifSet);
      state.notifications = mappedNotifications.slice(0, 30);

      // Apply authoritative profile (display_name + private signed avatar_path URL)
      const profileRow = profileRes && profileRes.data ? profileRes.data : null;
      if (profileRow && profileRow.display_name && String(profileRow.display_name).trim()) {
        state.userName = String(profileRow.display_name).trim().slice(0, 120);
      }

      const rawAvatarPath = profileRow && profileRow.avatar_path ? String(profileRow.avatar_path).trim() : '';
      if (rawAvatarPath && isOwnAvatarStoragePath(rawAvatarPath, userId)) {
        state.userAvatarPath = rawAvatarPath;
        const signedRes = await createSignedAvatarUrl(client, rawAvatarPath, userId);
        if (!isSameUserSession(sessionEpoch, userId)) return;
        if (signedRes.ok) {
          state.userAvatar = signedRes.signedUrl;
          state.userAvatarSignedAt = Date.now();
          state.avatarSignedRetryUsed = false;
        } else {
          state.userAvatar = null;
          state.userAvatarSignedAt = 0;
        }
      } else {
        state.userAvatarPath = null;
        state.userAvatar = null;
        state.userAvatarSignedAt = 0;
        state.avatarSignedRetryUsed = false;
      }

      cloudTasksReady = true;
      cloudLoadState = 'ready';

      syncDateTimeAndGreeting();
      updateUserAvatar();
      applyQuickTasksCollapsedUi();
      renderTasks(true);
      renderHabits();
      renderWeeklyAnalytics();
      renderAiChatbox();
      renderMyChatsList();
      renderCurrentChatTitle();
      updateJourneyProgress(false);
      evaluateNotifications();
      updateProfileImportMenuVisibility();

      const restoredQueueSummary = getPendingWriteSummary(userId);
      if (restoredQueueSummary.totalCount > 0) {
        showToast(
          `Restoring ${restoredQueueSummary.totalCount} unsaved change${restoredQueueSummary.totalCount > 1 ? 's' : ''}...`,
          'info'
        );
        Promise.resolve().then(() => {
          if (isSameUserSession(sessionEpoch, userId)) {
            processPendingWriteQueue({ reason: 'login_restore', forceImmediate: true, resetAttempts: true });
          }
        });
      }
    } catch (err) {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      console.warn('Supabase sync failed:', err);
      cloudTasksReady = false;
      cloudLoadState = 'error';
      showToast('Could not load tasks and journeys from database.', 'error');
    }
  }

  function persistJourneyCollapseState(journeyId, isCollapsed) {
    if (!ensureCloudReadyForMutation() || !journeyId) return false;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const journey = state.journeys.find(j => j.id === journeyId);
    const prevCollapsed = journey ? !isCollapsed : null;
    const myCollapseSeq = ++cloudMutationSeq;
    journeyCollapseVersions.set(journeyId, myCollapseSeq);

    enqueueCloudWrite(sessionEpoch, userId, async () => {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok) {
        if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
          if (journeyCollapseVersions.get(journeyId) === myCollapseSeq) {
            const current = state.journeys.find(j => j.id === journeyId);
            if (current && prevCollapsed !== null) {
              current.isCollapsed = prevCollapsed;
              renderTasks(true);
            }
          }
          handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not save journey state.');
        }
        return { ok: false };
      }

      const { data, error } = await dbCtx.client
        .from('journeys')
        .update({ is_collapsed: Boolean(isCollapsed) })
        .eq('id', journeyId)
        .eq('user_id', userId)
        .select('id')
        .maybeSingle();

      if ((error || !data) && isSameUserSession(sessionEpoch, userId)) {
        console.warn('Failed to persist journey collapse state:', error ? error.message : 'Zero rows updated');
        if (journeyCollapseVersions.get(journeyId) === myCollapseSeq) {
          const current = state.journeys.find(j => j.id === journeyId);
          if (current && prevCollapsed !== null) {
            current.isCollapsed = prevCollapsed;
            renderTasks(true);
          }
        }
        showToast('Could not save journey state.', 'error');
        return { ok: false };
      }
      return { ok: true };
    });
    return true;
  }

  // ==========================================================================
  // Journey Management Helpers
  // ==========================================================================

  function getActiveJourney() {
    if (!state.journeys || state.journeys.length === 0) return null;
    const found = state.journeys.find(j => j.id === state.activeJourneyId);
    return found || state.journeys[0];
  }

  function getActiveJourneySteps() {
    const active = getActiveJourney();
    if (!active) return [];
    return getJourneyStepsOrdered(active.id);
  }

  function handleJourneyHeaderClick(journeyId) {
    const journey = state.journeys.find(j => j.id === journeyId);
    if (!journey) return;
    if (!ensureCloudReadyForMutation()) return;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const isAlreadyActive = (state.activeJourneyId === journeyId);

    if (isAlreadyActive) {
      const prevCollapsed = Boolean(journey.isCollapsed);
      const myCollapseSeq = ++cloudMutationSeq;
      journeyCollapseVersions.set(journeyId, myCollapseSeq);
      journey.isCollapsed = !prevCollapsed;
      renderTasks(true);

      enqueueCloudWrite(sessionEpoch, userId, async () => {
        const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
        if (!dbCtx.ok) {
          if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
            if (journeyCollapseVersions.get(journeyId) === myCollapseSeq) {
              const current = state.journeys.find(j => j.id === journeyId);
              if (current) current.isCollapsed = prevCollapsed;
              renderTasks(true);
            }
            handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not save journey collapse state.');
          }
          return { ok: false };
        }

        const { data, error } = await dbCtx.client
          .from('journeys')
          .update({ is_collapsed: Boolean(journey.isCollapsed) })
          .eq('id', journeyId)
          .eq('user_id', userId)
          .select('id')
          .maybeSingle();

        if ((error || !data) && isSameUserSession(sessionEpoch, userId)) {
          if (journeyCollapseVersions.get(journeyId) === myCollapseSeq) {
            const current = state.journeys.find(j => j.id === journeyId);
            if (current) current.isCollapsed = prevCollapsed;
            renderTasks(true);
          }
          showToast('Could not save journey collapse state.', 'error');
          return { ok: false };
        }
        return { ok: true };
      });
    } else {
      const prevActiveJourneyId = state.activeJourneyId;
      const mySelectionSeq = ++activeJourneySelectionVersion;
      const changedCollapseItems = [];

      state.activeJourneyId = journeyId;
      state.journeys.forEach(j => {
        const prevCol = Boolean(j.isCollapsed);
        const nextCol = (j.id !== journeyId);
        if (prevCol !== nextCol) {
          const colSeq = ++cloudMutationSeq;
          journeyCollapseVersions.set(j.id, colSeq);
          j.isCollapsed = nextCol;
          changedCollapseItems.push({
            id: j.id,
            prevCollapsed: prevCol,
            nextCollapsed: nextCol,
            seq: colSeq
          });
        }
      });
      syncGlobalTaskAliases();

      if (FloatingIslandsEngine.dismissVictoryCelebration) {
        FloatingIslandsEngine.dismissVictoryCelebration();
      }
      updateJourneyProgress(false);
      renderTasks(true);

      enqueueCloudWrite(sessionEpoch, userId, async () => {
        const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
        if (!dbCtx.ok) {
          if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
            if (activeJourneySelectionVersion === mySelectionSeq && state.activeJourneyId === journeyId) {
              state.activeJourneyId = state.journeys.some(j => j.id === prevActiveJourneyId)
                ? prevActiveJourneyId
                : (state.journeys[0] ? state.journeys[0].id : null);
            }
            changedCollapseItems.forEach(item => {
              if (journeyCollapseVersions.get(item.id) === item.seq) {
                const targetJ = state.journeys.find(j => j.id === item.id);
                if (targetJ) targetJ.isCollapsed = item.prevCollapsed;
              }
            });
            syncGlobalTaskAliases();
            updateJourneyProgress(false);
            renderTasks(true);
            handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not switch active journey in database.');
          }
          return { ok: false };
        }

        const { client } = dbCtx;
        const [settingsRes, ...collapseResults] = await Promise.all([
          persistUserSettingsPatch(client, userId, { active_journey_id: journeyId }, 'user_id, active_journey_id'),
          ...changedCollapseItems.map(item =>
            client
              .from('journeys')
              .update({ is_collapsed: item.nextCollapsed })
              .eq('id', item.id)
              .eq('user_id', userId)
              .select('id')
              .maybeSingle()
          )
        ]);

        if (!isSameUserSession(sessionEpoch, userId)) return { ok: false, reason: 'session_changed' };

        let anyFailure = false;
        const settingsFailed = Boolean(settingsRes.error || !settingsRes.data);
        if (settingsFailed) {
          anyFailure = true;
          console.warn('Failed to persist active journey setting:', settingsRes.error ? settingsRes.error.message : 'Zero rows updated');
          if (activeJourneySelectionVersion === mySelectionSeq && state.activeJourneyId === journeyId) {
            state.activeJourneyId = state.journeys.some(j => j.id === prevActiveJourneyId)
              ? prevActiveJourneyId
              : (state.journeys[0] ? state.journeys[0].id : null);
          }
        }

        changedCollapseItems.forEach((item, idx) => {
          const res = collapseResults[idx];
          if (!res || res.error || !res.data) {
            anyFailure = true;
            if (journeyCollapseVersions.get(item.id) === item.seq) {
              const targetJ = state.journeys.find(j => j.id === item.id);
              if (targetJ) targetJ.isCollapsed = item.prevCollapsed;
            }
          }
        });

        if (anyFailure) {
          syncGlobalTaskAliases();
          updateJourneyProgress(false);
          renderTasks(true);
          showToast('Could not save all journey changes in database. Unsaved changes reverted.', 'error');
          return { ok: false };
        }
        return { ok: true };
      });
    }
  }

  function selectActiveJourney(journeyId) {
    handleJourneyHeaderClick(journeyId);
  }

  function createJourneyWithSteps(title, steps = [], options = {}) {
    if (!title || !title.trim()) return null;
    if (!ensureCloudReadyForMutation()) return null;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const cleanTitle = title.trim();
    const newJourneyId = generateUuid();
    const journeySortOrder = getNextJourneySortOrder();
    const prevActiveJourneyId = state.activeJourneyId;
    const mySelectionSeq = ++activeJourneySelectionVersion;
    const customStepSortOrders = Array.isArray(options && options.stepSortOrders)
      ? options.stepSortOrders
      : null;
    journeyCollapseVersions.set(newJourneyId, ++cloudMutationSeq);

    const newJourney = {
      id: newJourneyId,
      clientId: newJourneyId,
      title: cleanTitle,
      isCollapsed: false,
      sortOrder: journeySortOrder,
      createdAt: new Date().toISOString()
    };
    state.journeys.push(newJourney);

    const validSteps = Array.isArray(steps)
      ? steps.map(s => String(s).trim()).filter(Boolean)
      : (typeof steps === 'string' && steps.trim() ? [steps.trim()] : []);

    const createdStepTasks = [];
    validSteps.forEach((stepTitle, idx) => {
      const stepId = generateUuid();
      const stepSortOrder = (customStepSortOrders && Number.isFinite(customStepSortOrders[idx]))
        ? customStepSortOrders[idx]
        : idx;
      const stepTask = {
        id: stepId,
        clientId: stepId,
        title: stepTitle,
        category: 'coding',
        time: 'Today',
        priority: 'medium',
        completed: false,
        completedAt: null,
        completedDate: null,
        journeyId: newJourneyId,
        deadline: null,
        sortOrder: stepSortOrder
      };
      state.tasks.push(stepTask);
      createdStepTasks.push(stepTask);
    });

    state.activeJourneyId = newJourneyId;
    syncGlobalTaskAliases();

    if (FloatingIslandsEngine.dismissVictoryCelebration) {
      FloatingIslandsEngine.dismissVictoryCelebration();
    }
    updateJourneyProgress(false);
    renderTasks();
    if (FloatingIslandsEngine.renderJourneyScene) {
      FloatingIslandsEngine.renderJourneyScene(newJourneyId);
    }

    const createdStepIds = new Set(createdStepTasks.map(s => s.id));

    const revertLocalCreation = (removeJourney = true) => {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      if (removeJourney) {
        state.journeys = state.journeys.filter(j => j.id !== newJourneyId);
        if (activeJourneySelectionVersion === mySelectionSeq && state.activeJourneyId === newJourneyId) {
          state.activeJourneyId = state.journeys.some(j => j.id === prevActiveJourneyId)
            ? prevActiveJourneyId
            : (state.journeys[0] ? state.journeys[0].id : null);
        }
      }
      state.tasks = state.tasks.filter(t => !createdStepIds.has(t.id));
      syncGlobalTaskAliases();
      updateJourneyProgress(false);
      renderTasks();
    };

    const persistPromise = enqueueCloudWrite(sessionEpoch, userId, async () => {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok) {
        if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
          revertLocalCreation(true);
          handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not save journey to database. Changes reverted.');
        }
        return { ok: false, reason: dbCtx.reason };
      }

      const { client } = dbCtx;

      const { data: journeyRow, error: journeyErr } = await client
        .from('journeys')
        .insert({
          id: newJourneyId,
          user_id: userId,
          client_id: newJourneyId,
          title: cleanTitle,
          is_collapsed: false,
          sort_order: journeySortOrder
        })
        .select()
        .single();

      if (journeyErr || !journeyRow) {
        console.warn('Journey insert failed:', journeyErr ? journeyErr.message : 'No row returned');
        if (isSameUserSession(sessionEpoch, userId)) {
          revertLocalCreation(true);
          showToast('Could not save journey to database. Changes reverted.', 'error');
        }
        return { ok: false, reason: 'journey_insert_failed' };
      }

      if (isSameUserSession(sessionEpoch, userId)) {
        const liveJourney = state.journeys.find(j => j.id === newJourneyId);
        if (liveJourney) liveJourney.createdAt = journeyRow.created_at || liveJourney.createdAt;
      }

      if (createdStepTasks.length > 0) {
        const stepsPayload = createdStepTasks.map((st, idx) => ({
          id: st.id,
          user_id: userId,
          client_id: st.clientId,
          journey_id: newJourneyId,
          title: st.title,
          category: st.category,
          scheduled_time_label: st.time,
          priority: st.priority,
          deadline: null,
          completed: false,
          sort_order: Number.isFinite(st.sortOrder) ? st.sortOrder : idx
        }));

        const { data: stepsRows, error: stepsErr } = await client
          .from('tasks')
          .insert(stepsPayload)
          .select('id');

        const insertedAllSteps = !stepsErr && Array.isArray(stepsRows) && stepsRows.length === stepsPayload.length;
        if (!insertedAllSteps) {
          console.warn('Journey steps insert failed:', stepsErr ? stepsErr.message : 'Incomplete step insert');

          const { data: cleanupRows, error: cleanupErr } = await client
            .from('journeys')
            .delete()
            .eq('id', newJourneyId)
            .eq('user_id', userId)
            .select('id');

          let journeyRemovedFromDb = !cleanupErr && Array.isArray(cleanupRows) && cleanupRows.length > 0;
          if (!journeyRemovedFromDb) {
            const { data: remainingRow, error: checkErr } = await client
              .from('journeys')
              .select('id')
              .eq('id', newJourneyId)
              .eq('user_id', userId)
              .maybeSingle();
            if (!checkErr && !remainingRow) {
              journeyRemovedFromDb = true;
            }
          }

          if (isSameUserSession(sessionEpoch, userId)) {
            if (journeyRemovedFromDb) {
              revertLocalCreation(true);
              showToast('Could not save journey steps to database. Journey creation reverted.', 'error');
            } else {
              // Cleanup could not remove the Journey row; keep the saved Journey without unsaved steps
              revertLocalCreation(false);
              showToast('Journey was created, but its steps could not be saved.', 'error');
            }
          }
          return {
            ok: false,
            reason: 'steps_insert_failed',
            cleanupVerified: journeyRemovedFromDb,
            partialSaved: !journeyRemovedFromDb
          };
        }
      }

      const { data: settingsData, error: settingsErr } = await persistUserSettingsPatch(
        client,
        userId,
        { active_journey_id: newJourneyId },
        'user_id, active_journey_id'
      );

      const activeSettingSaved = !settingsErr && Boolean(settingsData);
      if (!activeSettingSaved && isSameUserSession(sessionEpoch, userId)) {
        console.warn('Active journey setting update failed:', settingsErr ? settingsErr.message : 'Zero rows updated');
        if (activeJourneySelectionVersion === mySelectionSeq && state.activeJourneyId === newJourneyId) {
          state.activeJourneyId = state.journeys.some(j => j.id === prevActiveJourneyId)
            ? prevActiveJourneyId
            : (state.journeys[0] ? state.journeys[0].id : null);
          syncGlobalTaskAliases();
          updateJourneyProgress(false);
          renderTasks();
        }
        showToast('Journey created, but active journey selection could not be saved.', 'warning');
      }

      return { ok: true, activeSettingSaved, journey: newJourney };
    });

    return { journey: newJourney, persistPromise };
  }

  function createNewJourney(title, steps = []) {
    const res = createJourneyWithSteps(title, steps);
    return res ? res.journey : null;
  }

  function openRenameJourneyModal(journeyId) {
    const journey = state.journeys.find(j => j.id === journeyId);
    if (!journey || !dom.renameJourneyModal) return;
    if (dom.renameJourneyId) dom.renameJourneyId.value = journey.id;
    if (dom.renameJourneyInput) dom.renameJourneyInput.value = journey.title || '';
    dom.renameJourneyModal.classList.add('show');
    dom.renameJourneyModal.setAttribute('aria-hidden', 'false');
    setTimeout(() => {
      if (dom.renameJourneyInput) {
        dom.renameJourneyInput.focus();
        dom.renameJourneyInput.select();
      }
    }, 50);
  }

  function closeRenameJourneyModal() {
    if (dom.renameJourneyModal) {
      dom.renameJourneyModal.classList.remove('show');
      dom.renameJourneyModal.setAttribute('aria-hidden', 'true');
    }
  }

  function renameJourney(journeyId, newTitle) {
    if (!newTitle || !newTitle.trim()) return false;
    const journey = state.journeys.find(j => j.id === journeyId);
    if (!journey) return false;
    if (!ensureCloudReadyForMutation()) return false;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const prevTitle = journey.title;
    const cleanTitle = newTitle.trim();
    const myRenameSeq = ++cloudMutationSeq;
    journeyRenameVersions.set(journeyId, myRenameSeq);

    journey.title = cleanTitle;
    if (journeyId === state.activeJourneyId) {
      FloatingIslandsEngine.updateProgressHud();
      FloatingIslandsEngine.updateJourneyOverview();
      updateJourneyProgress(false);
    }
    renderTasks();

    const applyRevert = () => {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      if (journeyRenameVersions.get(journeyId) !== myRenameSeq) return;
      const current = state.journeys.find(j => j.id === journeyId);
      if (current) current.title = prevTitle;
      if (journeyId === state.activeJourneyId) {
        FloatingIslandsEngine.updateProgressHud();
        FloatingIslandsEngine.updateJourneyOverview();
        updateJourneyProgress(false);
      }
      renderTasks();
    };

    enqueueCloudWrite(sessionEpoch, userId, async () => {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok) {
        if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
          applyRevert();
          handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not rename journey in database. Changes reverted.');
        }
        return { ok: false };
      }

      const { data, error } = await dbCtx.client
        .from('journeys')
        .update({ title: cleanTitle })
        .eq('id', journeyId)
        .eq('user_id', userId)
        .select('id')
        .maybeSingle();

      if ((error || !data) && isSameUserSession(sessionEpoch, userId)) {
        console.warn('Rename journey failed:', error ? error.message : 'Zero rows updated');
        applyRevert();
        showToast('Could not rename journey in database. Changes reverted.', 'error');
        return { ok: false };
      }
      return { ok: true };
    });

    return true;
  }

  function deleteJourney(journeyId) {
    const journey = state.journeys.find(j => j.id === journeyId);
    if (!journey) return;
    if (!ensureCloudReadyForMutation()) return;
    if (!confirm(`Are you sure you want to delete "${journey.title}" and its steps?`)) return;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const journeyIdx = state.journeys.findIndex(j => j.id === journeyId);
    const journeySnapshot = { ...journey };
    const removedTasks = state.tasks
      .map((t, idx) => ({ task: { ...t }, idx }))
      .filter(entry => entry.task.journeyId === journeyId);
    const prevActiveJourneyId = state.activeJourneyId;
    const wasActive = (prevActiveJourneyId === journeyId);
    const myDelSeq = ++cloudMutationSeq;
    journeyDeleteVersions.set(journeyId, myDelSeq);
    const mySelectionSeq = wasActive ? ++activeJourneySelectionVersion : activeJourneySelectionVersion;

    state.journeys = state.journeys.filter(j => j.id !== journeyId);
    state.tasks = state.tasks.filter(t => t.journeyId !== journeyId);
    if (wasActive) {
      state.activeJourneyId = state.journeys[0] ? state.journeys[0].id : null;
    }
    const nextActiveJourneyId = state.activeJourneyId;
    syncGlobalTaskAliases();

    if (FloatingIslandsEngine.dismissedJourneyIds) {
      FloatingIslandsEngine.dismissedJourneyIds.delete(journeyId);
    }
    if (FloatingIslandsEngine.dismissVictoryCelebration) {
      FloatingIslandsEngine.dismissVictoryCelebration();
    }
    updateJourneyProgress(false);
    renderTasks();

    const applyRevert = () => {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      if (journeyDeleteVersions.get(journeyId) !== myDelSeq) return;
      if (!state.journeys.some(j => j.id === journeySnapshot.id)) {
        const insertAt = Math.min(Math.max(journeyIdx, 0), state.journeys.length);
        state.journeys.splice(insertAt, 0, journeySnapshot);
      }
      removedTasks.forEach(entry => {
        if (!state.tasks.some(t => t.id === entry.task.id)) {
          const idx = Math.min(Math.max(entry.idx, 0), state.tasks.length);
          state.tasks.splice(idx, 0, entry.task);
        }
      });
      if (wasActive && activeJourneySelectionVersion === mySelectionSeq) {
        state.activeJourneyId = prevActiveJourneyId;
      }
      syncGlobalTaskAliases();
      updateJourneyProgress(false);
      renderTasks();
    };

    enqueueCloudWrite(sessionEpoch, userId, async () => {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok) {
        if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
          applyRevert();
          handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not delete journey from database. Changes reverted.');
        }
        return { ok: false };
      }

      const { client } = dbCtx;
      const { data: delRows, error: delErr } = await client
        .from('journeys')
        .delete()
        .eq('id', journeyId)
        .eq('user_id', userId)
        .select('id');

      if (delErr || !Array.isArray(delRows) || delRows.length === 0) {
        console.warn('Delete journey failed:', delErr ? delErr.message : 'Zero rows deleted');
        if (isSameUserSession(sessionEpoch, userId)) {
          applyRevert();
          showToast('Could not delete journey from database. Changes reverted.', 'error');
        }
        return { ok: false };
      }

      if (wasActive) {
        const { data: settingsData, error: settingsErr } = await persistUserSettingsPatch(
          client,
          userId,
          { active_journey_id: nextActiveJourneyId },
          'user_id, active_journey_id'
        );

        if ((settingsErr || !settingsData) && isSameUserSession(sessionEpoch, userId)) {
          console.warn('Could not update active_journey_id after delete:', settingsErr ? settingsErr.message : 'Zero rows updated');
          showToast('Journey deleted, but active journey selection could not be synced.', 'warning');
        }
      }
      return { ok: true };
    });
  }

  function toggleJourneyCollapse(journeyId) {
    const journey = state.journeys.find(j => j.id === journeyId);
    if (!journey) return;
    if (!ensureCloudReadyForMutation()) return;
    journey.isCollapsed = !journey.isCollapsed;
    renderTasks();
    persistJourneyCollapseState(journeyId, journey.isCollapsed);
  }

  function toggleQuickTasksCollapse() {
    if (!ensureCloudReadyForMutation()) return;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const prevCollapsed = Boolean(state.quickTasksCollapsed);
    const myQuickSeq = ++cloudMutationSeq;
    quickTasksCollapseVersion = myQuickSeq;

    state.quickTasksCollapsed = !prevCollapsed;
    applyQuickTasksCollapsedUi();

    const applyRevert = () => {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      if (quickTasksCollapseVersion !== myQuickSeq) return;
      state.quickTasksCollapsed = prevCollapsed;
      applyQuickTasksCollapsedUi();
    };

    enqueueCloudWrite(sessionEpoch, userId, async () => {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok) {
        if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
          applyRevert();
          handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not save Quick Tasks state.');
        }
        return { ok: false };
      }

      const { data, error } = await persistUserSettingsPatch(
        dbCtx.client,
        userId,
        { quick_tasks_collapsed: Boolean(state.quickTasksCollapsed) },
        'user_id, quick_tasks_collapsed'
      );

      if ((error || !data) && isSameUserSession(sessionEpoch, userId)) {
        console.warn('Failed to save quick_tasks_collapsed:', error ? error.message : 'Zero rows updated');
        applyRevert();
        showToast('Could not save Quick Tasks state.', 'error');
        return { ok: false };
      }
      return { ok: true };
    });
  }



  // Add Task Modal Controls
  function openAddTaskModal() {
    if (!dom.addTaskModal) return;
    if (dom.addTaskInput) dom.addTaskInput.value = '';
    if (dom.addTaskCategory) dom.addTaskCategory.value = 'learning';
    if (dom.addTaskPriority) dom.addTaskPriority.value = 'medium';
    if (dom.addTaskTime) dom.addTaskTime.value = '';
    if (dom.addTaskDeadline) dom.addTaskDeadline.value = '';

    if (window.addTaskCategoryDropdown) window.addTaskCategoryDropdown.syncFromSelect();
    if (window.addTaskPriorityDropdown) window.addTaskPriorityDropdown.syncFromSelect();
    if (window.addTaskDatePicker) window.addTaskDatePicker.syncFromInput();

    dom.addTaskModal.classList.add('show');
    dom.addTaskModal.setAttribute('aria-hidden', 'false');
    setTimeout(() => {
      if (dom.addTaskInput) dom.addTaskInput.focus();
    }, 50);
  }

  function closeAddTaskModal() {
    if (window.addTaskCategoryDropdown) window.addTaskCategoryDropdown.closeDropdown();
    if (window.addTaskPriorityDropdown) window.addTaskPriorityDropdown.closeDropdown();
    if (window.addTaskDatePicker) window.addTaskDatePicker.closeDatePicker();
    if (dom.addTaskModal) {
      dom.addTaskModal.classList.remove('show');
      dom.addTaskModal.setAttribute('aria-hidden', 'true');
    }
  }

  // Create Journey Step Editor State
  let currentCreateJourneySteps = [''];

  function renderCreateJourneySteps() {
    if (!dom.createJourneyStepsList) return;
    dom.createJourneyStepsList.innerHTML = '';

    if (dom.createJourneyStepCount) {
      const count = currentCreateJourneySteps.length;
      dom.createJourneyStepCount.textContent = count === 1 ? '1 step' : `${count} steps`;
    }

    currentCreateJourneySteps.forEach((stepTitle, idx) => {
      const row = document.createElement('div');
      row.className = 'journey-step-edit-row';
      row.innerHTML = `
        <span class="journey-step-number">${idx + 1}</span>
        <input type="text" class="modal-field-input journey-step-input" placeholder="e.g. Step ${idx + 1}" value="${escapeHtml(stepTitle)}" autocomplete="off">
        ${currentCreateJourneySteps.length > 1 ? `
          <button type="button" class="journey-step-remove-btn" title="Remove step" aria-label="Remove step ${idx + 1}">&times;</button>
        ` : ''}
      `;

      const input = row.querySelector('.journey-step-input');
      input.addEventListener('input', (e) => {
        currentCreateJourneySteps[idx] = e.target.value;
      });

      const removeBtn = row.querySelector('.journey-step-remove-btn');
      if (removeBtn) {
        removeBtn.addEventListener('click', () => {
          currentCreateJourneySteps.splice(idx, 1);
          renderCreateJourneySteps();
        });
      }

      dom.createJourneyStepsList.appendChild(row);
    });

    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons({ root: dom.createJourneyStepsList });
    }
  }

  function openCreateJourneyModal() {
    if (!dom.createJourneyModal) return;
    if (dom.newJourneyTitleInput) dom.newJourneyTitleInput.value = '';
    currentCreateJourneySteps = [''];
    renderCreateJourneySteps();

    dom.createJourneyModal.classList.add('show');
    dom.createJourneyModal.setAttribute('aria-hidden', 'false');
    setTimeout(() => {
      if (dom.newJourneyTitleInput) dom.newJourneyTitleInput.focus();
    }, 50);
  }

  function closeCreateJourneyModal() {
    if (dom.createJourneyModal) {
      dom.createJourneyModal.classList.remove('show');
      dom.createJourneyModal.setAttribute('aria-hidden', 'true');
    }
  }



    const FloatingIslandsEngine = {

    currentStepCount: 0,

    currentPlatforms: [],

    currentStep: 0,

    jumpAnimationId: null,

    isJumping: false,

    cameraX: 0,

    worldWidth: 950,

    viewportWidth: 950,

    viewportHeight: 380,

    victoryTimeoutId: null,

    hasTriggeredVictory: false,

    dismissedJourneyIds: new Set(),



    // Measures hero viewport dimensions

    updateDimensions() {

      const container = dom.floatingIslandsContainer || document.getElementById('floatingIslandsContainer') || dom.mountainHeroCard;

      if (container) {

        this.viewportWidth = container.clientWidth || 950;

        this.viewportHeight = container.clientHeight || 380;

      }

    },



    // Generates platform route with natural edge-to-edge gaps

    // Dynamically extends world when tasks increase and preserves balanced ascending route

    generatePlatforms(stepCount = 6) {

      this.updateDimensions();

      const W_v = Math.max(360, this.viewportWidth);

      const H_v = Math.max(260, this.viewportHeight);



      // A journey with N tasks has N jumps (step 0 to step N, total N+1 platforms: 0 to N)

      // When N = 0, provide a welcoming 2-step scenic route (0: Basecamp, 1: Summit)

      const count = stepCount === 0 ? 1 : Math.max(1, stepCount);

      const platforms = [];



      const isMobile = W_v < 600;



      // Restored island scale constraints & actual box widths:

      // Basecamp: 175px desktop, 110px mobile

      // Stepping stone: 115px desktop, 75px mobile

      // Forest Checkpoint: 145px desktop, 95px mobile

      // Summit Portal Castle: 220px desktop, 140px mobile

      const startW = isMobile ? 110 : 175;

      const stepW = isMobile ? 75 : 115;

      const checkpointW = isMobile ? 95 : 145;

      const finishW = isMobile ? 140 : 220;



      // Minimum edge-to-edge separation gap between adjacent island boxes

      const edgeGap = isMobile ? 18 : 28;



      const startMargin = isMobile ? 70 : 100;

      const endMargin = isMobile ? 80 : 120;



      function getPlatformWidth(i) {

        if (i === 0) return startW;

        if (i === count) return finishW;

        const isCheckpoint = (count <= 6 && i === Math.round(count / 2)) ||

                             (count > 6 && i % 5 === 0 && i !== count);

        if (isCheckpoint) return checkpointW;

        return stepW;

      }



      // Precalculate natural non-overlapping centers based on actual island widths + edgeGap

      const naturalX = [startMargin];

      for (let i = 1; i <= count; i++) {

        const prevW = getPlatformWidth(i - 1);

        const currW = getPlatformWidth(i);

        const dist = Math.round(prevW * 0.5 + edgeGap + currW * 0.5);

        naturalX.push(naturalX[i - 1] + dist);

      }



      const naturalSpan = naturalX[count] + endMargin;

      let worldWidth = naturalSpan;

      let getStepX;



      // If route comfortably fits within viewport (e.g. 1-3 steps), distribute proportionally across viewport

      if (naturalSpan <= W_v) {

        worldWidth = W_v;

        const available = W_v - startMargin - endMargin;

        const naturalDist = naturalX[count] - startMargin;

        const scale = naturalDist > 0 ? available / naturalDist : 1;

        getStepX = (i) => Math.round(startMargin + (naturalX[i] - startMargin) * scale);

      } else {

        // Horizontally extended world for larger journeys (5, 8, 12+ steps)

        worldWidth = naturalSpan;

        getStepX = (i) => naturalX[i];

      }



      this.worldWidth = Math.round(worldWidth);



      // Vertical placement along balanced ascending route:

      // Basecamp starts around 66% height.

      // Finish Portal Castle is at 48% height (spire & portal glow prominent and fully in view).

      // Stepping stones ascend gently from 64% to 48% with a gentle wave (amplitude ~4%).

      const yStartRatio = 0.66;

      const yEndRatio = 0.48;



      for (let i = 0; i <= count; i++) {

        const prog = count === 0 ? 0 : i / count;

        const worldX = getStepX(i);



        let type = 'step';

        let asset = 'assets/images/island-step.png';

        let surfaceRatio = 0.19; // Stepping stone: grassy top surface

        let anchorX = 0.50;

        let name = `Step ${i}`;

        let yRatio;



        if (i === 0) {

          type = 'start';

          asset = 'assets/images/island-start.png';

          surfaceRatio = 0.31; // Grassy surface ratio from Basecamp PNG asset

          anchorX = 0.50;

          name = 'Basecamp Island';

          yRatio = yStartRatio;

        } else if (i === count) {

          type = 'finish';

          asset = 'assets/images/island-finish.png';

          surfaceRatio = 0.535; // Natural grassy surface in front of portal gateway (53.5% from top)

          anchorX = 0.38; // Final-island-specific horizontal landing offset: grassy clearing to the left of portal steps

          name = 'Summit Sky Castle';

          yRatio = yEndRatio;

        } else {

          // Checkpoint placement: midpoint if <= 6 steps, every 5 steps if > 6

          const isCheckpoint = (count <= 6 && i === Math.round(count / 2)) ||

                               (count > 6 && i % 5 === 0 && i !== count);

          if (isCheckpoint) {

            type = 'checkpoint';

            asset = 'assets/images/island-checkpoint.png';

            surfaceRatio = 0.505; // Grassy clearing situated naturally between the two trees

            anchorX = 0.50;

            name = `Checkpoint • Step ${i}`;

          }



          // Gentle undulating wave along the ascent (amplitude ~4%, < 16px difference)

          const baseTrend = yStartRatio - prog * (yStartRatio - yEndRatio);

          const wave = Math.sin(i * 1.8) * 0.04;

          yRatio = Math.max(0.44, Math.min(0.68, baseTrend + wave));

        }



        const worldY = Math.round(H_v * yRatio);



        platforms.push({

          stepIndex: i,

          type,

          asset,

          worldX,

          worldY,

          surfaceRatio,

          anchorX,

          name

        });

      }



      return platforms;

    },



    // Calculates clamped cameraX so explorer stays around 35-45% of viewport

    // and never reveals empty space beyond world boundaries

    getClampedCameraX(explorerWorldX) {

      this.updateDimensions();

      const viewportWidth = Math.max(360, this.viewportWidth);

      const idealCameraX = explorerWorldX - 0.40 * viewportWidth;

      const maxCameraX = Math.max(0, this.worldWidth - viewportWidth);

      return Math.max(0, Math.min(maxCameraX, Math.round(idealCameraX)));

    },



    // Updates camera translation on islandsGameWorld

    setCameraX(camX) {

      const gameWorld = dom.islandsGameWorld || document.getElementById('islandsGameWorld');

      if (!gameWorld) return;

      this.cameraX = camX;

      gameWorld.style.transform = `translate3d(${-camX.toFixed(1)}px, 0, 0)`;

    },



    // Updates camera horizontal position for a given platform step index

    updateCameraForStep(stepIndex = 0) {

      if (!this.currentPlatforms || this.currentPlatforms.length === 0) return;

      const numericStep = Number.isFinite(Number(stepIndex)) ? Math.trunc(Number(stepIndex)) : 0;

      const clampedStep = Math.max(0, Math.min(numericStep, this.currentPlatforms.length - 1));

      const plat = this.currentPlatforms.find(p => p.stepIndex === clampedStep) || this.currentPlatforms[0];

      if (!plat) return;

      const targetCamX = this.getClampedCameraX(plat.worldX);

      this.setCameraX(targetCamX);

    },



    // Renders platforms into container with badges and tooltips

    renderScene(stepCount = 6) {

      const container = dom.islandsPlatformsContainer || document.getElementById('islandsPlatformsContainer');

      const gameWorld = dom.islandsGameWorld || document.getElementById('islandsGameWorld');

      if (!container || !gameWorld) return;



      this.currentStepCount = stepCount;

      const platforms = this.generatePlatforms(stepCount);

      this.currentPlatforms = platforms;



      // Extend game world layer horizontally

      gameWorld.style.width = `${this.worldWidth}px`;

      container.innerHTML = '';



      platforms.forEach((plat) => {

        const wrapper = document.createElement('div');

        wrapper.className = `island-platform island-platform-${plat.type}`;

        wrapper.dataset.step = plat.stepIndex;

        wrapper.dataset.type = plat.type;

        wrapper.title = plat.name;



        // Position in extended world coordinates

        wrapper.style.left = `${plat.worldX}px`;

        wrapper.style.top = `${plat.worldY}px`;

        wrapper.style.animationDelay = `${(plat.stepIndex % 8) * 0.4}s`;



        if (plat.type === 'finish') {

          const aurora = document.createElement('div');

          aurora.className = 'portal-aurora-glow';

          aurora.setAttribute('aria-hidden', 'true');

          wrapper.appendChild(aurora);

        }



        const img = document.createElement('img');

        img.src = plat.asset;

        img.alt = plat.name;

        img.className = 'island-img';

        img.draggable = false;

        wrapper.appendChild(img);



        // Numbered badge for task steps (>= 1)

        if (plat.stepIndex >= 1) {

          const badge = document.createElement('div');

          badge.className = 'island-badge neutral';

          badge.dataset.step = plat.stepIndex;

          badge.textContent = plat.stepIndex;

          wrapper.appendChild(badge);

        }



        // Compact tooltip

        const tooltip = document.createElement('div');

        tooltip.className = 'island-platform-tooltip';

        tooltip.setAttribute('role', 'tooltip');

        wrapper.appendChild(tooltip);



        // Keyboard focus and touch support

        wrapper.setAttribute('tabindex', '0');

        wrapper.addEventListener('click', (e) => {

          const wasActive = wrapper.classList.contains('active-tooltip');

          document.querySelectorAll('.island-platform.active-tooltip').forEach(el => el.classList.remove('active-tooltip'));

          if (!wasActive) wrapper.classList.add('active-tooltip');

        });



        container.appendChild(wrapper);

      });



      this.updatePlatformStates();

      this.updateProgressHud();

      this.updateJourneyOverview();

    },



    // Positions explorer so feet touch the landing surface of platform at stepIndex

    placeExplorerOnPlatform(stepIndex = 0) {

      if (this.jumpAnimationId) {

        cancelAnimationFrame(this.jumpAnimationId);

        this.jumpAnimationId = null;

      }

      this.isJumping = false;



      const explorerEl = dom.explorerCharacter || document.getElementById('explorerCharacter');

      if (!explorerEl || !this.currentPlatforms || this.currentPlatforms.length === 0) return;



      const clampedStep = Math.max(0, Math.min(stepIndex, this.currentPlatforms.length - 1));

      const plat = this.currentPlatforms.find(p => p.stepIndex === clampedStep) || this.currentPlatforms[0];

      if (!plat) return;



      const gameWorld = dom.islandsGameWorld || document.getElementById('islandsGameWorld') || dom.mountainHeroCard;

      if (!gameWorld) return;



      const platEl = gameWorld.querySelector(`.island-platform[data-step="${plat.stepIndex}"]`);

      if (platEl) {

        if (explorerEl.parentElement !== platEl) {

          platEl.appendChild(explorerEl);

        }

        const anchorX = plat.anchorX !== undefined ? plat.anchorX : 0.50;

        explorerEl.style.left = `${anchorX * 100}%`;

        explorerEl.style.top = `${plat.surfaceRatio * 100}%`;

        explorerEl.style.transform = 'translate(-50%, -100%)';

        explorerEl.classList.remove('jumping');

        explorerEl.classList.add('idle');

      }



      this.currentStep = clampedStep;



      // Update camera immediately to match explorer

      this.updateCameraForStep(clampedStep);

    },



    // Animate explorer jumping between platforms (Phase 2 Recovered Physics with Camera Sync)

    animateExplorerJump(fromStep, toStep, isJumpForward = true) {

      const explorerEl = dom.explorerCharacter || document.getElementById('explorerCharacter');

      const gameWorld = dom.islandsGameWorld || document.getElementById('islandsGameWorld');

      if (!explorerEl || !gameWorld || !this.currentPlatforms || this.currentPlatforms.length === 0) {

        this.placeExplorerOnPlatform(toStep);

        return;

      }



      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {

        this.placeExplorerOnPlatform(toStep);

        return;

      }



      const clampedToStep = Math.max(0, Math.min(toStep, this.currentPlatforms.length - 1));

      const destPlat = this.currentPlatforms.find(p => p.stepIndex === clampedToStep) || this.currentPlatforms[clampedToStep];

      const destPlatEl = gameWorld.querySelector(`.island-platform[data-step="${clampedToStep}"]`);



      if (!destPlat || !destPlatEl) {

        this.placeExplorerOnPlatform(clampedToStep);

        return;

      }



      if (this.currentStep === clampedToStep && !this.isJumping) {

        return;

      }



      if (this.jumpAnimationId) {

        cancelAnimationFrame(this.jumpAnimationId);

        this.jumpAnimationId = null;

      }



      // Calculate starting feet coordinates in world coordinates

      let startX, startY;

      if (this.isJumping && explorerEl.parentElement === gameWorld) {

        startX = parseFloat(explorerEl.style.left) || destPlat.worldX;

        startY = parseFloat(explorerEl.style.top) || destPlat.worldY;

      } else {

        const fromPlat = this.currentPlatforms.find(p => p.stepIndex === fromStep) || this.currentPlatforms[0];

        const fromPlatEl = gameWorld.querySelector(`.island-platform[data-step="${fromPlat.stepIndex}"]`);

        const fromW = fromPlatEl ? fromPlatEl.offsetWidth : 105;

        const fromH = fromPlatEl ? fromPlatEl.offsetHeight : 70;

        const fromAnchorX = fromPlat.anchorX !== undefined ? fromPlat.anchorX : 0.50;

        startX = fromPlat.worldX + fromW * (fromAnchorX - 0.50);

        startY = fromPlat.worldY - fromH * (0.50 - fromPlat.surfaceRatio);

      }



      // Destination coordinates in world coordinates

      const destW = destPlatEl.offsetWidth || 105;

      const destH = destPlatEl.offsetHeight || 70;

      const destAnchorX = destPlat.anchorX !== undefined ? destPlat.anchorX : 0.50;

      const targetX = destPlat.worldX + destW * (destAnchorX - 0.50);

      const targetY = destPlat.worldY - destH * (0.50 - destPlat.surfaceRatio);



      // Camera start and target

      const startCameraX = this.cameraX;

      const targetCameraX = this.getClampedCameraX(targetX);



      // Attach explorer directly to gameWorld during flight

      if (explorerEl.parentElement !== gameWorld) {

        gameWorld.appendChild(explorerEl);

      }



      this.isJumping = true;

      this.currentStep = clampedToStep;

      explorerEl.classList.remove('idle');

      explorerEl.classList.add('jumping');



      const duration = 1000;

      const dx = targetX - startX;



      // Parabolic arc height

      const yMinFeet = Math.min(startY, targetY);

      const naturalArc = Math.max(35, Math.min(80, Math.abs(dx) * 0.38));

      const maxAllowedArc = Math.max(20, yMinFeet - 50);

      const peakHeight = Math.min(naturalArc, maxAllowedArc);



      const startTime = performance.now();



      const animateFrame = (currentTime) => {

        const elapsed = currentTime - startTime;

        const progress = Math.min(1, elapsed / duration);



        let currentX = startX;

        let currentY = startY;

        let scaleX = 1;

        let scaleY = 1;

        let flightProgress = 0;



        if (progress < 0.12) {

          // 1. Anticipation: slight crouch before takeoff

          const pAnticipate = progress / 0.12;

          const crouch = Math.sin(pAnticipate * Math.PI) * 0.16;

          scaleX = 1 + crouch;

          scaleY = 1 - crouch;

          currentX = startX;

          currentY = startY;

          flightProgress = 0;

        } else if (progress < 0.88) {

          // 2, 3, 4: Takeoff, Mid-air parabolic arc, and Descent

          const flightP = (progress - 0.12) / 0.76;

          const smoothP = 3 * flightP * flightP - 2 * flightP * flightP * flightP;

          currentX = startX + dx * smoothP;



          const baseHeight = startY + (targetY - startY) * flightP;

          const arcOffset = 4 * peakHeight * flightP * (1 - flightP);

          currentY = baseHeight - arcOffset;

          flightProgress = smoothP;



          if (flightP < 0.15) {

            const tStretch = Math.sin((flightP / 0.15) * Math.PI) * 0.14;

            scaleX = 1 - tStretch;

            scaleY = 1 + tStretch;

          } else if (flightP > 0.85) {

            const dStretch = Math.sin(((flightP - 0.85) / 0.15) * Math.PI) * 0.08;

            scaleX = 1 - dStretch;

            scaleY = 1 + dStretch;

          } else {

            scaleX = 1;

            scaleY = 1;

          }

        } else {

          // 5. Landing: squash-and-stretch bounce on impact

          const landP = (progress - 0.88) / 0.12;

          currentX = targetX;

          currentY = targetY;

          flightProgress = 1;



          if (landP < 0.5) {

            const squash = Math.sin(landP * 2 * Math.PI) * 0.22;

            scaleX = 1 + squash;

            scaleY = 1 - squash;

          } else {

            const rebound = Math.sin((landP - 0.5) * 2 * Math.PI) * 0.08;

            scaleX = 1 - rebound;

            scaleY = 1 + rebound;

          }

        }



        explorerEl.style.left = `${currentX.toFixed(1)}px`;

        explorerEl.style.top = `${currentY.toFixed(1)}px`;

        explorerEl.style.transform = `translate(-50%, -100%) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;



        // Smoothly synchronize camera translation with explorer movement

        const curCamX = startCameraX + (targetCameraX - startCameraX) * flightProgress;

        this.setCameraX(curCamX);



        if (progress < 1) {

          this.jumpAnimationId = requestAnimationFrame(animateFrame);

        } else {

          this.jumpAnimationId = null;

          this.isJumping = false;

          this.setCameraX(targetCameraX);



          if (destPlatEl) {

            destPlatEl.appendChild(explorerEl);

            explorerEl.style.left = `${destAnchorX * 100}%`;

            explorerEl.style.top = `${destPlat.surfaceRatio * 100}%`;

            explorerEl.style.transform = 'translate(-50%, -100%)';

          }



          explorerEl.classList.remove('jumping');

          explorerEl.classList.add('idle');



          if (isJumpForward) {

            const activeSteps = (typeof getActiveJourneySteps === 'function') ? getActiveJourneySteps() : [];

            const allCompleted = activeSteps.length > 0 && activeSteps.every(t => t.completed);

            if (destPlat.type === 'finish' && allCompleted) {

              if (typeof triggerSparkleCelebration === 'function') triggerSparkleCelebration();

              FloatingIslandsEngine.triggerVictoryCelebration(activeSteps.length);

            } else {

              if (typeof triggerSparkleCelebration === 'function') triggerSparkleCelebration();

              showExplorerSpeechBubble();

            }

          } else {

            if (FloatingIslandsEngine.dismissVictoryCelebration) {

              FloatingIslandsEngine.dismissVictoryCelebration();

            }

          }

        }

      };



      this.jumpAnimationId = requestAnimationFrame(animateFrame);

    },



    // Small translucent HUD inside the game viewport (Recovered Step 1789)

    updateProgressHud() {

      const hudEl = document.getElementById('islandsProgressHud');

      if (!hudEl) return;



      const activeJourney = (typeof getActiveJourney === 'function') ? getActiveJourney() : null;

      const activeSteps = (typeof getActiveJourneySteps === 'function') ? getActiveJourneySteps() : [];



      const total = activeSteps.length;

      const completed = activeSteps.filter(t => t.completed).length;

      const progress = total > 0 ? completed / total : 0;

      const pct = Math.round(progress * 100);

      const remaining = Math.max(0, total - completed);

      const goalName = activeJourney ? activeJourney.title : "Today's Journey";



      const goalNameEl = document.getElementById('hudGoalName');

      const pctEl = document.getElementById('hudPercentage');

      const stepsEl = document.getElementById('hudStepsCount');

      const remainingEl = document.getElementById('hudRemainingSteps');

      const barEl = document.getElementById('hudProgressBar');

      const trackEl = document.getElementById('hudProgressTrack');



      if (goalNameEl) goalNameEl.textContent = goalName;

      if (pctEl) pctEl.textContent = `${pct}%`;

      if (stepsEl) stepsEl.textContent = `${completed} / ${total} steps`;

      if (remainingEl) remainingEl.textContent = `${remaining} remaining`;

      if (barEl) barEl.style.width = `${pct}%`;

      if (trackEl) trackEl.setAttribute('aria-valuenow', pct);

    },



    // Updates badge status, warm peach glow, and tooltip text (Recovered Step 1789)

    updatePlatformStates() {

      const container = dom.islandsPlatformsContainer || document.getElementById('islandsPlatformsContainer');

      if (!container || !this.currentPlatforms) return;



      const activeSteps = (typeof getActiveJourneySteps === 'function') ? getActiveJourneySteps() : [];

      const nextIncompleteIdx = activeSteps.findIndex(t => !t.completed);



      this.currentPlatforms.forEach((plat) => {

        const platEl = container.querySelector(`.island-platform[data-step="${plat.stepIndex}"]`);

        if (!platEl) return;



        const badge = platEl.querySelector('.island-badge');

        const tooltip = platEl.querySelector('.island-platform-tooltip');



        if (plat.stepIndex === 0) {

          platEl.classList.remove('platform-next-target', 'platform-completed');

          platEl.setAttribute('aria-label', 'Basecamp: Starting Point');

          if (tooltip) {

            tooltip.innerHTML = `

              <div class="tooltip-header">

                <span class="tooltip-step">Start</span>

                <span class="tooltip-status-pill status-pending">Basecamp</span>

              </div>

              <div class="tooltip-title">Adventure Basecamp</div>

            `;

          }

          return;

        }



        const taskIdx = plat.stepIndex - 1;

        const task = activeSteps[taskIdx];



        if (!task) {

          if (badge) {

            badge.className = 'island-badge neutral';

            badge.textContent = plat.stepIndex;

          }

          if (tooltip) {

            tooltip.innerHTML = `

              <div class="tooltip-header">

                <span class="tooltip-step">Step ${plat.stepIndex}</span>

                <span class="tooltip-status-pill status-pending">Scenic</span>

              </div>

              <div class="tooltip-title">${escapeHtml(plat.name)}</div>

            `;

          }

          return;

        }



        const isCompleted = !!task.completed;

        const isNextTarget = (taskIdx === nextIncompleteIdx);



        if (isCompleted) {

          platEl.classList.remove('platform-next-target', 'platform-neutral');

          platEl.classList.add('platform-completed');

          platEl.setAttribute('aria-label', `Step ${plat.stepIndex}: ${task.title} (Completed)`);

          if (badge) {

            badge.className = 'island-badge completed';

            badge.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><polyline points="20 6 9 17 4 12"></polyline></svg><span>${plat.stepIndex}</span>`;

            badge.title = `Step ${plat.stepIndex}: Completed`;

          }

          if (tooltip) {

            tooltip.innerHTML = `

              <div class="tooltip-header">

                <span class="tooltip-step">Step ${plat.stepIndex}</span>

                <span class="tooltip-status-pill status-completed">Completed</span>

              </div>

              <div class="tooltip-title">${escapeHtml(task.title)}</div>

            `;

          }

        } else if (isNextTarget) {

          platEl.classList.remove('platform-completed', 'platform-neutral');

          platEl.classList.add('platform-next-target');

          platEl.setAttribute('aria-label', `Step ${plat.stepIndex}: ${task.title} (Next Up)`);

          if (badge) {

            badge.className = 'island-badge next-target';

            badge.innerHTML = `<span>${plat.stepIndex}</span><svg class="badge-dir-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"><polyline points="9 6 15 12 9 18"></polyline></svg>`;

            badge.title = `Step ${plat.stepIndex}: Next Target`;

          }

          if (tooltip) {

            tooltip.innerHTML = `

              <div class="tooltip-header">

                <span class="tooltip-step">Step ${plat.stepIndex}</span>

                <span class="tooltip-status-pill status-next">Next Up &rarr;</span>

              </div>

              <div class="tooltip-title">${escapeHtml(task.title)}</div>

            `;

          }

        } else {

          platEl.classList.remove('platform-completed', 'platform-next-target');

          platEl.classList.add('platform-neutral');

          platEl.setAttribute('aria-label', `Step ${plat.stepIndex}: ${task.title} (Pending)`);

          if (badge) {

            badge.className = 'island-badge neutral';

            badge.innerHTML = `<span>${plat.stepIndex}</span>`;

            badge.title = `Step ${plat.stepIndex}: Pending`;

          }

          if (tooltip) {

            tooltip.innerHTML = `

              <div class="tooltip-header">

                <span class="tooltip-step">Step ${plat.stepIndex}</span>

                <span class="tooltip-status-pill status-pending">Pending</span>

              </div>

              <div class="tooltip-title">${escapeHtml(task.title)}</div>

            `;

          }

        }

      });

    },



    // Compact journey overview nodes (Recovered Step 1789)

    updateJourneyOverview() {

      const overviewEl = document.getElementById('islandsJourneyOverview');

      if (!overviewEl || !this.currentPlatforms || this.currentPlatforms.length === 0) return;



      const activeSteps = (typeof getActiveJourneySteps === 'function') ? getActiveJourneySteps() : [];

      const nextIncompleteIdx = activeSteps.findIndex(t => !t.completed);

      const currentStep = this.currentStep !== undefined ? this.currentStep : 0;



      overviewEl.innerHTML = '';



      this.currentPlatforms.forEach((plat) => {

        const btn = document.createElement('button');

        btn.type = 'button';

        btn.dataset.step = plat.stepIndex;



        if (plat.stepIndex === 0) {

          btn.className = 'journey-node node-start';

          if (currentStep === 0) btn.classList.add('node-current');

          btn.title = 'Basecamp (Start)';

          btn.setAttribute('aria-label', 'Basecamp (Start)');

          btn.textContent = '0';

        } else {

          const taskIdx = plat.stepIndex - 1;

          const task = activeSteps[taskIdx];

          const isCompleted = task ? !!task.completed : false;

          const isNextTarget = (taskIdx === nextIncompleteIdx);

          const taskTitle = task ? task.title : plat.name;



          btn.className = 'journey-node';

          if (isCompleted) {

            btn.classList.add('node-completed');

            btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><polyline points="20 6 9 17 4 12"></polyline></svg>`;

            btn.title = `Step ${plat.stepIndex}: ${taskTitle} (Completed)`;

            btn.setAttribute('aria-label', `Step ${plat.stepIndex}: ${taskTitle} (Completed)`);

          } else if (isNextTarget || (nextIncompleteIdx === -1 && plat.stepIndex === this.currentPlatforms.length - 1)) {

            btn.classList.add('node-current');

            btn.textContent = plat.stepIndex;

            btn.title = `Step ${plat.stepIndex}: ${taskTitle} (Next Up)`;

            btn.setAttribute('aria-label', `Step ${plat.stepIndex}: ${taskTitle} (Next Up)`);

          } else {

            btn.classList.add('node-pending');

            btn.textContent = plat.stepIndex;

            btn.title = `Step ${plat.stepIndex}: ${taskTitle} (Pending)`;

            btn.setAttribute('aria-label', `Step ${plat.stepIndex}: ${taskTitle} (Pending)`);

          }

        }



        btn.addEventListener('click', (e) => {

          e.stopPropagation();

          this.placeExplorerOnPlatform(plat.stepIndex);

        });



        overviewEl.appendChild(btn);

      });

    },



    // Shows victory banner statically without replaying celebration animations

    showVictoryBanner(totalSteps) {

      const banner = document.getElementById('islandsVictoryBanner');

      if (banner) {

        const bannerText = document.getElementById('victoryBannerText');

        if (bannerText) {

          bannerText.textContent = `All ${totalSteps} steps completed`;

        }

        banner.classList.remove('is-leaving');

        banner.classList.add('is-visible');

        banner.setAttribute('aria-hidden', 'false');

      }

    },



    // Triggers the celebratory victory sequence on the summit island (Recovered Step 2265)

    triggerVictoryCelebration(totalSteps) {

      if (this.victoryTimeoutId) {

        clearTimeout(this.victoryTimeoutId);

        this.victoryTimeoutId = null;

      }

      this.hasTriggeredVictory = true;



      const activeJourney = (typeof getActiveJourney === 'function') ? getActiveJourney() : null;

      if (activeJourney && this.dismissedJourneyIds) {

        this.dismissedJourneyIds.delete(activeJourney.id);

      }



      this.victoryTimeoutId = setTimeout(() => {

        this.victoryTimeoutId = null;

        const gameWorld = dom.islandsGameWorld || document.getElementById('islandsGameWorld');

        if (!gameWorld) return;



        const finishPlatEl = gameWorld.querySelector('.island-platform.island-platform-finish') ||

                             gameWorld.querySelector(`.island-platform[data-step="${this.currentStepCount}"]`);

        if (finishPlatEl) {

          finishPlatEl.classList.add('portal-victory-active');

          this.spawnVictoryParticles(finishPlatEl);

        }



        const explorerEl = dom.explorerCharacter || document.getElementById('explorerCharacter');

        if (explorerEl) {

          const imgEl = explorerEl.querySelector('.explorer-island-img');

          if (imgEl) {

            imgEl.classList.remove('victory-bounce');

            void imgEl.offsetWidth;

            imgEl.classList.add('victory-bounce');

            setTimeout(() => {

              if (imgEl) imgEl.classList.remove('victory-bounce');

            }, 1050);

          }

        }



        this.showVictoryBanner(totalSteps);

      }, 420);

    },



    // Dismisses celebration banner and restores idle summit state (Recovered Step 2265)

    dismissVictoryCelebration(bannerOnly = false, userDismissed = false) {

      if (this.victoryTimeoutId) {

        clearTimeout(this.victoryTimeoutId);

        this.victoryTimeoutId = null;

      }

      const banner = document.getElementById('islandsVictoryBanner');

      if (banner) {

        banner.classList.remove('is-visible');

        banner.setAttribute('aria-hidden', 'true');

      }

      if (userDismissed) {

        const activeJourney = (typeof getActiveJourney === 'function') ? getActiveJourney() : null;

        if (activeJourney && this.dismissedJourneyIds) {

          this.dismissedJourneyIds.add(activeJourney.id);

        }

      }

      if (!bannerOnly) {

        this.hasTriggeredVictory = false;

        const gameWorld = dom.islandsGameWorld || document.getElementById('islandsGameWorld');

        if (gameWorld) {

          const finishPlatEl = gameWorld.querySelector('.island-platform.island-platform-finish');

          if (finishPlatEl) {

            finishPlatEl.classList.remove('portal-victory-active');

            const particlesWrap = finishPlatEl.querySelector('.victory-particles-wrap');

            if (particlesWrap) particlesWrap.remove();

          }

        }

      }

    },



    // Spawns 16 floating golden particles gently ascending around the portal (Recovered Step 2265)

    spawnVictoryParticles(finishPlatEl) {

      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {

        return;

      }

      let wrap = finishPlatEl.querySelector('.victory-particles-wrap');

      if (wrap) wrap.remove();



      wrap = document.createElement('div');

      wrap.className = 'victory-particles-wrap';

      wrap.setAttribute('aria-hidden', 'true');



      const particles = [

        { left: '42%', top: '52%', dx: '-12px', dy: '-42px', delay: '0s', dur: '2.6s', size: '5px' },

        { left: '48%', top: '48%', dx: '10px', dy: '-52px', delay: '0.3s', dur: '2.8s', size: '6px' },

        { left: '55%', top: '45%', dx: '-8px', dy: '-48px', delay: '0.6s', dur: '2.4s', size: '4px' },

        { left: '62%', top: '42%', dx: '14px', dy: '-56px', delay: '0.2s', dur: '3.0s', size: '6px' },

        { left: '68%', top: '44%', dx: '-10px', dy: '-50px', delay: '0.8s', dur: '2.5s', size: '5px' },

        { left: '74%', top: '46%', dx: '12px', dy: '-46px', delay: '0.4s', dur: '2.7s', size: '4px' },

        { left: '38%', top: '56%', dx: '-14px', dy: '-38px', delay: '1.0s', dur: '2.9s', size: '5px' },

        { left: '45%', top: '54%', dx: '8px', dy: '-44px', delay: '0.5s', dur: '2.3s', size: '6px' },

        { left: '52%', top: '40%', dx: '-6px', dy: '-58px', delay: '1.2s', dur: '3.1s', size: '5px' },

        { left: '58%', top: '38%', dx: '16px', dy: '-62px', delay: '0.7s', dur: '2.6s', size: '7px' },

        { left: '65%', top: '36%', dx: '-12px', dy: '-54px', delay: '1.1s', dur: '2.8s', size: '4px' },

        { left: '70%', top: '40%', dx: '10px', dy: '-48px', delay: '0.9s', dur: '2.4s', size: '5px' },

        { left: '35%', top: '58%', dx: '-16px', dy: '-36px', delay: '1.4s', dur: '2.7s', size: '4px' },

        { left: '50%', top: '50%', dx: '-4px', dy: '-50px', delay: '1.3s', dur: '3.0s', size: '6px' },

        { left: '60%', top: '46%', dx: '14px', dy: '-44px', delay: '1.5s', dur: '2.5s', size: '5px' },

        { left: '78%', top: '50%', dx: '8px', dy: '-40px', delay: '1.6s', dur: '2.8s', size: '4px' }

      ];



      particles.forEach(p => {

        const pt = document.createElement('span');

        pt.className = 'victory-golden-particle';

        pt.style.left = p.left;

        pt.style.top = p.top;

        pt.style.setProperty('--dx', p.dx);

        pt.style.setProperty('--dy', p.dy);

        pt.style.setProperty('--dur', p.dur);

        pt.style.width = p.size;

        pt.style.height = p.size;

        pt.style.animationDelay = p.delay;

        wrap.appendChild(pt);

      });



      finishPlatEl.appendChild(wrap);

    }

  };







  // Compatibility helpers for existing handlers & resize



  function alignMilestonesToTrail() {



    FloatingIslandsEngine.placeExplorerOnPlatform(0);



  }







  function setExplorerPositionImmediate(ratio) {



    FloatingIslandsEngine.placeExplorerOnPlatform(0);



  }







  function getTrailPoint(ratio) {



    const pt = FloatingIslandsEngine.generatePlatforms(6)[0];



    return { x: pt.x, y: pt.y, percentX: pt.x, percentY: pt.y };



  }







  function updateTrailProgress(ratio) {



    // Preserved for future progress bar or trajectory lines



  }







  function animateExplorerMove(fromRatio, toRatio, isJumpForward = true) {



    FloatingIslandsEngine.placeExplorerOnPlatform(0);



  }







  function triggerSparkleCelebration() {



    if (!dom.explorerParticles) return;



    dom.explorerParticles.innerHTML = '';



    const colors = ['#ea580c', '#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#ffffff'];



    for (let i = 0; i < 16; i++) {



      const p = document.createElement('div');



      p.className = 'sparkle-particle';



      const angle = (i / 16) * 2 * Math.PI;



      const dist = 24 + Math.random() * 32;



      const tx = Math.cos(angle) * dist;



      const ty = Math.sin(angle) * dist - 10;



      const size = 4 + Math.random() * 5;



      const color = colors[Math.floor(Math.random() * colors.length)];



      p.style.setProperty('--tx', `${tx}px`);



      p.style.setProperty('--ty', `${ty}px`);



      p.style.width = `${size}px`;



      p.style.height = `${size}px`;



      p.style.backgroundColor = color;



      p.style.left = '0px';



      p.style.top = '0px';



      dom.explorerParticles.appendChild(p);



    }



    setTimeout(() => {



      if (dom.explorerParticles) dom.explorerParticles.innerHTML = '';



    }, 800);



  }







  function showExplorerSpeechBubble(customText) {



    if (!dom.explorerSpeechBubble) return;



    const motivationalMessages = [



      'Ready for the sky adventure! 🏝️',



      'The floating islands await! ✨',



      'One step closer to the sky castle! 🏰',



      'Small steps, giant leaps! 🌟',



      'Pure focus in the clouds! ☁️'



    ];



    const text = customText || motivationalMessages[Math.floor(Math.random() * motivationalMessages.length)];



    dom.explorerSpeechBubble.textContent = text;



    dom.explorerSpeechBubble.classList.add('visible');



    setTimeout(() => {



      if (dom.explorerSpeechBubble) {



        dom.explorerSpeechBubble.classList.remove('visible');



      }



    }, 2400);



  }







    function updateJourneyProgress(isInteractiveToggle = false, isJumpForward = true) {

    const activeJourney = getActiveJourney();

    const activeSteps = getActiveJourneySteps();

    const total = activeSteps.length;

    const completed = activeSteps.filter(t => t.completed).length;



    // Header journey subtext

    if (dom.journeyStatusSubtext) {

      if (!activeJourney) {

        dom.journeyStatusSubtext.textContent = 'Create your first journey to explore the floating islands.';

      } else if (total === 0) {

        dom.journeyStatusSubtext.textContent = `Add your first step to "${activeJourney.title}" to explore the floating islands.`;

      } else if (completed === total) {

        dom.journeyStatusSubtext.textContent = `Summit sky castle reached for "${activeJourney.title}"! Exceptional work.`;

      } else {

        const remaining = total - completed;

        dom.journeyStatusSubtext.textContent = `You're on step ${completed} of ${total} in "${activeJourney.title}" (${remaining} remaining to summit).`;

      }

    }



    const requiredStepCount = total > 0 ? total : 0;

    if (!FloatingIslandsEngine.currentPlatforms || FloatingIslandsEngine.currentPlatforms.length === 0 || FloatingIslandsEngine.currentStepCount !== requiredStepCount) {

      FloatingIslandsEngine.renderScene(requiredStepCount);

    }

    FloatingIslandsEngine.updatePlatformStates();

    FloatingIslandsEngine.updateProgressHud();

    FloatingIslandsEngine.updateJourneyOverview();



    const targetStep = total === 0 ? 0 : Math.min(completed, FloatingIslandsEngine.currentPlatforms.length - 1);

    const currentStep = FloatingIslandsEngine.currentStep !== undefined ? FloatingIslandsEngine.currentStep : 0;



    const isComplete = total > 0 && completed === total;



    if (!isComplete) {

      if (FloatingIslandsEngine.dismissVictoryCelebration) {

        FloatingIslandsEngine.dismissVictoryCelebration();

      }

    } else if (!isInteractiveToggle) {

      // Keep banner visible while active journey remains 100% complete (without replaying animations)

      const isDismissed = activeJourney && FloatingIslandsEngine.dismissedJourneyIds && FloatingIslandsEngine.dismissedJourneyIds.has(activeJourney.id);

      if (!isDismissed && FloatingIslandsEngine.showVictoryBanner) {

        FloatingIslandsEngine.showVictoryBanner(total);

      }

    }



    if (isInteractiveToggle && currentStep !== targetStep) {

      FloatingIslandsEngine.animateExplorerJump(currentStep, targetStep, isJumpForward);

    } else {

      FloatingIslandsEngine.placeExplorerOnPlatform(targetStep);

    }

  }



  function getDeadlineInfo(deadlineStr, isCompleted = false) {
    if (!deadlineStr || typeof deadlineStr !== 'string') return null;
    const parts = deadlineStr.trim().split('-');
    if (parts.length !== 3) return null;

    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    if (isNaN(year) || isNaN(month) || isNaN(day)) return null;

    const deadlineDate = new Date(year, month, day);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const diffMs = deadlineDate.getTime() - today.getTime();
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const formattedDate = (year === now.getFullYear())
      ? `${monthNames[month]} ${day}`
      : `${monthNames[month]} ${day}, ${year}`;

    if (isCompleted) {
      return {
        type: 'completed',
        label: `Due ${formattedDate}`,
        className: 'deadline-completed',
        diffDays
      };
    }

    if (diffDays < 0) {
      const absDays = Math.abs(diffDays);
      return {
        type: 'overdue',
        label: absDays === 1 ? 'Overdue by 1 day' : `Overdue by ${absDays} days`,
        className: 'deadline-overdue',
        diffDays
      };
    }

    if (diffDays === 0) {
      return {
        type: 'today',
        label: 'Due today',
        className: 'deadline-today',
        diffDays
      };
    }

    if (diffDays === 1) {
      return {
        type: 'tomorrow',
        label: 'Due tomorrow',
        className: 'deadline-upcoming',
        diffDays
      };
    }

    return {
      type: 'upcoming',
      label: `Due ${formattedDate}`,
      className: 'deadline-upcoming',
      diffDays
    };
  }

  function normalizePriority(val) {
    if (!val || typeof val !== 'string') return 'medium';
    const clean = val.trim().toLowerCase();
    if (clean === 'high') return 'high';
    if (clean === 'low') return 'low';
    if (clean === 'med' || clean === 'medium') return 'medium';
    return 'medium';
  }
  window.normalizePriority = normalizePriority;

  function sortQuickTasks(tasks) {
    if (!Array.isArray(tasks)) return [];

    const priorityRank = {
      high: 1,
      medium: 2,
      low: 3
    };

    // Use stable sort with original indices
    const indexed = tasks.map((task, originalIndex) => ({ task, originalIndex }));

    indexed.sort((a, b) => {
      const taskA = a.task;
      const taskB = b.task;

      // 1. Incomplete before completed (completed tasks at the bottom, regardless of priority)
      const compA = taskA.completed ? 1 : 0;
      const compB = taskB.completed ? 1 : 0;
      if (compA !== compB) return compA - compB;

      // 2. Priority: HIGH (1) -> MEDIUM (2) -> LOW (3)
      const prioA = normalizePriority(taskA.priority);
      const prioB = normalizePriority(taskB.priority);
      const rankA = priorityRank[prioA] || 2;
      const rankB = priorityRank[prioB] || 2;
      if (rankA !== rankB) return rankA - rankB;

      // 3. Within same priority:
      // a) Earliest deadline first
      // b) Tasks without deadlines after tasks with deadlines
      const hasDLA = Boolean(taskA.deadline && String(taskA.deadline).trim());
      const hasDLB = Boolean(taskB.deadline && String(taskB.deadline).trim());
      if (hasDLA && !hasDLB) return -1;
      if (!hasDLA && hasDLB) return 1;
      if (hasDLA && hasDLB) {
        const dlCompare = String(taskA.deadline).trim().localeCompare(String(taskB.deadline).trim());
        if (dlCompare !== 0) return dlCompare;
      }

      // 4. Stable sort: preserve original order
      return a.originalIndex - b.originalIndex;
    });

    return indexed.map(item => item.task);
  }
  window.sortQuickTasks = sortQuickTasks;

  function renderTaskRowHtml(task, isNextStep = false) {
    const cleanPrio = normalizePriority(task.priority);
    const priorityClass = `priority-${cleanPrio}`;
    const dlInfo = getDeadlineInfo(task.deadline, !!task.completed);
    const prioLabels = {
      high: 'High priority',
      medium: 'Medium priority',
      low: 'Low priority'
    };
    const prioLabel = prioLabels[cleanPrio] || 'Medium priority';

    return `
      <li class="task-item ${priorityClass} ${task.completed ? 'completed' : ''} ${isNextStep ? 'is-next-step' : ''}" data-id="${task.id}">
        <div class="task-item-left">
          <button type="button" class="task-check-circle-btn ${task.completed ? 'checked' : ''}" data-id="${task.id}" aria-label="${task.completed ? 'Mark step incomplete (Completed)' : (isNextStep ? 'Mark step complete (Next Up)' : 'Mark step complete (Pending)')}">
            <i data-lucide="check" class="check-tick-icon"></i>
          </button>
          <div class="task-info" data-id="${task.id}" title="${escapeHtml(task.title)}">
            <span class="task-text" title="${escapeHtml(task.title)}">${escapeHtml(task.title)}</span>
            <div class="task-meta-group">
              <span class="task-meta-priority priority-text-${cleanPrio}">${prioLabel}</span>${dlInfo ? `<span class="task-meta-deadline-wrap"><span class="task-meta-dot" aria-hidden="true">&middot;</span><span class="task-meta-deadline ${dlInfo.className}">${escapeHtml(dlInfo.label)}</span></span>` : ''}
            </div>
          </div>
        </div>
        <div class="task-actions">
          <button type="button" class="task-action-btn edit-task-btn" data-id="${task.id}" title="Edit task" aria-label="Edit task">
            <i data-lucide="pencil"></i>
          </button>
          <button type="button" class="task-action-btn delete-task-btn" data-id="${task.id}" title="Delete task" aria-label="Delete task">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      </li>
    `;
  }



  function isJourneyCompleted(journey) {
    if (!journey) return false;
    const steps = getJourneyStepsOrdered(journey.id);
    if (steps.length === 0) return false;
    return steps.every(t => !!t.completed);
  }
  window.isJourneyCompleted = isJourneyCompleted;

  function createJourneyCardElement(journey, isCompletedSection = false) {
    const isActive = (journey.id === state.activeJourneyId);
    const steps = getJourneyStepsOrdered(journey.id);
    const firstIncompleteIdx = steps.findIndex(t => !t.completed);
    const completedCount = steps.filter(t => t.completed).length;
    const pct = steps.length > 0 ? Math.round((completedCount / steps.length) * 100) : 0;

    const card = document.createElement('div');
    card.className = `journey-card ${isCompletedSection ? 'journey-card-completed' : ''} ${isActive ? 'is-active' : ''}`.trim();
    card.dataset.journeyId = journey.id;

    const stepsHtml = steps.length === 0
      ? `<div class="journey-empty-steps">No steps yet. Add your first step below.</div>`
      : steps.map((s, sIdx) => renderTaskRowHtml(s, !isCompletedSection && isActive && sIdx === firstIncompleteIdx)).join('');

    const titlePrefixHtml = isCompletedSection
      ? `<span class="journey-completed-check" aria-hidden="true"><i data-lucide="check-circle"></i></span>`
      : '';

    const statusHtml = isCompletedSection
      ? `<div class="journey-completed-meta" data-journey-id="${journey.id}">
           <span class="journey-completed-status">${completedCount}/${steps.length} completed</span>
         </div>`
      : `<div class="journey-progress-row" data-journey-id="${journey.id}">
           <div class="journey-progress-bar-track">
             <div class="journey-progress-bar-fill" style="width: ${pct}%;"></div>
           </div>
           <span class="journey-progress-label">${completedCount} of ${steps.length} completed</span>
         </div>`;

    card.innerHTML = `
      <div class="journey-header" data-journey-id="${journey.id}" role="button" tabindex="0" aria-expanded="${!journey.isCollapsed}">
        <div class="journey-header-top">
          <div class="journey-title-wrap">
            ${titlePrefixHtml}
            <span class="journey-title" data-journey-id="${journey.id}" title="${escapeHtml(journey.title)}">${escapeHtml(journey.title)}</span>
          </div>
          <div class="journey-header-actions">
            <button type="button" class="journey-action-btn rename-journey-btn" data-journey-id="${journey.id}" title="Rename journey" aria-label="Rename journey">
              <i data-lucide="pencil"></i>
            </button>
            <button type="button" class="journey-action-btn add-step-btn" data-journey-id="${journey.id}" title="Add step" aria-label="Add step">
              <i data-lucide="plus"></i>
            </button>
            <button type="button" class="journey-action-btn delete delete-journey-btn" data-journey-id="${journey.id}" title="Delete journey" aria-label="Delete journey">
              <i data-lucide="trash-2"></i>
            </button>
            <button type="button" class="journey-action-btn toggle-journey-btn" data-journey-id="${journey.id}" aria-label="${journey.isCollapsed ? 'Expand steps' : 'Collapse steps'}">
              <i data-lucide="${journey.isCollapsed ? 'chevron-right' : 'chevron-down'}"></i>
            </button>
          </div>
        </div>
        ${statusHtml}
      </div>
      <div class="journey-steps-container ${journey.isCollapsed ? 'collapsed' : ''}" data-journey-id="${journey.id}">
        <ul class="journey-step-list" data-journey-id="${journey.id}">
          ${stepsHtml}
        </ul>
        <form class="step-inline-form" data-journey-id="${journey.id}">
          <input type="text" class="step-inline-input" placeholder="+ Add step to ${escapeHtml(journey.title)}..." required autocomplete="off">
          <button type="submit" class="step-inline-submit-btn">Add</button>
        </form>
      </div>
    `;

    return card;
  }

  function renderTasks(skipProgress = false) {

    // 1. Render My Journeys (Ongoing prominently + Completed collapsible)

    if (dom.journeysList) {

      dom.journeysList.innerHTML = '';

      const allJourneys = Array.isArray(state.journeys) ? state.journeys : [];
      const ongoingJourneys = allJourneys.filter(j => !isJourneyCompleted(j));
      const completedJourneys = allJourneys.filter(j => isJourneyCompleted(j));

      if (ongoingJourneys.length === 0) {
        const emptyBox = document.createElement('div');
        emptyBox.className = 'journey-empty-state';
        emptyBox.innerHTML = `
          <p>Ready for your next adventure?</p>
          <button type="button" class="btn-sub-action" id="emptyJourneysCreateBtn">
            <i data-lucide="plus"></i>
            <span>Create Journey</span>
          </button>
        `;
        dom.journeysList.appendChild(emptyBox);
      } else {
        ongoingJourneys.forEach(journey => {
          dom.journeysList.appendChild(createJourneyCardElement(journey, false));
        });
      }

      if (completedJourneys.length > 0) {
        const isCompCollapsed = state.completedJourneysCollapsed !== false;
        const completedSection = document.createElement('div');
        completedSection.className = 'completed-journeys-section';
        completedSection.id = 'completedJourneysSection';

        const toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'completed-journeys-toggle';
        toggleBtn.id = 'completedJourneysToggle';
        toggleBtn.setAttribute('aria-expanded', isCompCollapsed ? 'false' : 'true');
        toggleBtn.setAttribute('aria-controls', 'completedJourneysList');
        toggleBtn.innerHTML = `
          <span class="completed-journeys-toggle-left">
            <i data-lucide="check-circle" class="completed-journeys-icon" aria-hidden="true"></i>
            <span>Completed journeys (${completedJourneys.length})</span>
          </span>
          <i data-lucide="${isCompCollapsed ? 'chevron-right' : 'chevron-down'}" class="completed-journeys-chevron" aria-hidden="true"></i>
        `;

        const listEl = document.createElement('div');
        listEl.className = `completed-journeys-list ${isCompCollapsed ? 'collapsed' : ''}`.trim();
        listEl.id = 'completedJourneysList';

        completedJourneys.forEach(journey => {
          listEl.appendChild(createJourneyCardElement(journey, true));
        });

        completedSection.appendChild(toggleBtn);
        completedSection.appendChild(listEl);
        dom.journeysList.appendChild(completedSection);
      }

    }



    // 2. Render Standalone Quick Tasks

    if (dom.taskList) {

      dom.taskList.innerHTML = '';

      const quickTasks = state.tasks.filter(t => !t.journeyId);

      const quickCompleted = quickTasks.filter(t => t.completed).length;



      if (dom.quickTasksCount) {

        dom.quickTasksCount.textContent = `${quickCompleted}/${quickTasks.length}`;

      }



      if (dom.quickTasksBody) {

        dom.quickTasksBody.classList.toggle('collapsed', !!state.quickTasksCollapsed);

      }



      const chevron = document.getElementById('quickTasksChevron');

      if (chevron) {

        chevron.setAttribute('data-lucide', state.quickTasksCollapsed ? 'chevron-right' : 'chevron-down');

      }



      const sortedQuickTasks = sortQuickTasks(quickTasks);

      if (sortedQuickTasks.length === 0) {

        dom.taskList.innerHTML = `

          <li class="quick-empty-state">

            No standalone quick tasks. Add one using the form above.

          </li>

        `;

      } else {

        sortedQuickTasks.forEach(task => {

          dom.taskList.insertAdjacentHTML('beforeend', renderTaskRowHtml(task));

        });

      }

    }



    // 3. Header badge

    const totalAll = state.tasks.length;

    const completedAll = state.tasks.filter(t => t.completed).length;

    if (dom.taskHeaderCount) {

      dom.taskHeaderCount.textContent = `${completedAll} of ${totalAll} completed`;

    }



    refreshIcons();



    if (!skipProgress) {

      updateJourneyProgress(false);

    }

    if (typeof reconcileAiPlanAddedStates === 'function') {
      reconcileAiPlanAddedStates();
    }

  }



  function handleTaskToggle(taskId) {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;
    if (inFlightTaskToggleIds.has(taskId)) return;
    if (!ensureCloudReadyForMutation()) return;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const prevCompleted = Boolean(task.completed);
    const prevCompletedAt = task.completedAt || null;
    const prevCompletedDate = task.completedDate || null;
    const existingComp = Array.isArray(state.analytics && state.analytics.taskCompletions)
      ? state.analytics.taskCompletions.find(tc => tc && tc.id === taskId)
      : null;
    const prevCompletionEntry = existingComp ? { ...existingComp } : null;

    const myToggleSeq = ++cloudMutationSeq;
    taskCompletionVersions.set(taskId, myToggleSeq);

    const nextCompleted = !prevCompleted;
    const isJumpForward = nextCompleted;
    const todayStr = DateUtils.getLocalDateString();

    task.completed = nextCompleted;
    if (nextCompleted) {
      task.completedAt = new Date().toISOString();
      task.completedDate = todayStr;
      if (!Array.isArray(state.analytics.taskCompletions)) {
        state.analytics.taskCompletions = [];
      }
      state.analytics.taskCompletions = state.analytics.taskCompletions.filter(tc => tc.id !== task.id);
      state.analytics.taskCompletions.push({
        id: task.id,
        title: task.title,
        date: todayStr,
        timestamp: Date.now()
      });
    } else {
      task.completedAt = null;
      task.completedDate = null;
      if (Array.isArray(state.analytics.taskCompletions)) {
        state.analytics.taskCompletions = state.analytics.taskCompletions.filter(tc => tc.id !== task.id);
      }
    }

    const activeJourney = getActiveJourney();
    const isActiveJourneyTask = activeJourney && task.journeyId === activeJourney.id;

    if (isActiveJourneyTask) {
      if (task.completed) {
        const activeSteps = getActiveJourneySteps();
        const taskStep = activeSteps.findIndex(t => t.id === taskId) + 1;
        if (taskStep > 0 && FloatingIslandsEngine.triggerPlatformSparkles) {
          FloatingIslandsEngine.triggerPlatformSparkles(taskStep);
        }
      } else {
        if (FloatingIslandsEngine.dismissedJourneyIds && task.journeyId) {
          FloatingIslandsEngine.dismissedJourneyIds.delete(task.journeyId);
        }
        if (FloatingIslandsEngine.dismissVictoryCelebration) {
          FloatingIslandsEngine.dismissVictoryCelebration();
        }
      }
      updateJourneyProgress(true, isJumpForward);
    }

    renderTasks(true);
    renderWeeklyAnalytics();

    const applyRevert = () => {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      if (taskCompletionVersions.get(taskId) !== myToggleSeq) return;

      const liveTask = state.tasks.find(t => t.id === taskId);
      if (liveTask) {
        liveTask.completed = prevCompleted;
        liveTask.completedAt = prevCompletedAt;
        liveTask.completedDate = prevCompletedDate;
      }

      if (!Array.isArray(state.analytics.taskCompletions)) {
        state.analytics.taskCompletions = [];
      }
      // Revert ONLY this taskId's completion record, preserving unrelated completions
      state.analytics.taskCompletions = state.analytics.taskCompletions.filter(tc => tc && tc.id !== taskId);
      if (prevCompleted) {
        state.analytics.taskCompletions.push(prevCompletionEntry || {
          id: taskId,
          title: liveTask ? liveTask.title : task.title,
          date: prevCompletedDate || todayStr,
          timestamp: prevCompletedAt ? new Date(prevCompletedAt).getTime() : Date.now()
        });
      }

      const liveActive = getActiveJourney();
      if (liveActive && liveTask && liveTask.journeyId === liveActive.id) {
        updateJourneyProgress(false);
      }
      renderTasks(true);
      renderWeeklyAnalytics();
    };

    inFlightTaskToggleIds.add(taskId);
    enqueueCloudWrite(sessionEpoch, userId, async () => {
      try {
        const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
        if (!dbCtx.ok) {
          if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
            applyRevert();
            handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not update task completion in database. Changes reverted.');
          }
          return { ok: false };
        }

        const { data, error } = await dbCtx.client.rpc('set_task_completion', {
          p_task_id: taskId,
          p_completed: nextCompleted,
          p_completed_date: todayStr
        });

        if (!isSameUserSession(sessionEpoch, userId)) return { ok: false, reason: 'session_changed' };

        const rpcRow = Array.isArray(data) ? data[0] : data;
        if (error || !rpcRow) {
          console.warn('set_task_completion RPC failed:', error ? error.message : 'No row returned');
          applyRevert();
          showToast('Could not update task completion in database. Changes reverted.', 'error');
          return { ok: false };
        }

        const liveTask = state.tasks.find(t => t.id === taskId);
        if (liveTask && taskCompletionVersions.get(taskId) === myToggleSeq) {
          liveTask.completed = Boolean(rpcRow.completed);
          liveTask.completedAt = rpcRow.completed_at || null;
          liveTask.completedDate = rpcRow.completed_date ? String(rpcRow.completed_date).slice(0, 10) : null;
        }
        return { ok: true };
      } finally {
        if (isSameUserSession(sessionEpoch, userId)) {
          inFlightTaskToggleIds.delete(taskId);
        }
      }
    });
  }



  window.handleTaskToggle = handleTaskToggle;

  window.renderTasks = renderTasks;
  window.openAiJourneyPreviewModal = openAiJourneyPreviewModal;

  window.appState = state;

  window.triggerLandingBurst = (typeof triggerLandingBurst !== 'undefined') ? triggerLandingBurst : (typeof triggerSparkleCelebration !== 'undefined' ? triggerSparkleCelebration : () => {});

  window.showExplorerSpeechBubble = showExplorerSpeechBubble;

  window.updateJourneyProgress = updateJourneyProgress;

  window.selectActiveJourney = selectActiveJourney;

  window.handleJourneyHeaderClick = handleJourneyHeaderClick;

  window.createNewJourney = createNewJourney;

  window.renameJourney = renameJourney;

  window.deleteJourney = deleteJourney;

  window.toggleJourneyCollapse = toggleJourneyCollapse;

  window.getActiveJourney = getActiveJourney;

  window.getActiveJourneySteps = getActiveJourneySteps;

  window.FloatingIslandsEngine = FloatingIslandsEngine;



  function addNewTask(title, category = 'coding', time = '12:00 PM', priority = 'medium', journeyId = null, deadline = null) {
    if (!title || !title.trim()) return null;
    if (!ensureCloudReadyForMutation()) return null;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const validTaskCats = ['learning', 'coding', 'work', 'personal', 'health', 'fitness', 'reading', 'planning', 'creativity', 'finance', 'wellness'];
    const finalCategory = (category && (validTaskCats.includes(category) || CATEGORIES[category])) ? category : normalizeCategory(category);
    const cleanTitle = title.trim();
    const cleanTime = (time && typeof time === 'string' && time.trim()) ? time.trim() : 'Anytime';
    const cleanPriority = normalizePriority(priority);
    const normalizedJourneyId = journeyId || null;
    const cleanDeadline = normalizeDeadlineDate(deadline);
    const newId = generateUuid();
    const sortOrder = getNextTaskSortOrder(normalizedJourneyId);

    const newTask = {
      id: newId,
      clientId: newId,
      title: cleanTitle,
      category: finalCategory,
      time: cleanTime,
      priority: cleanPriority,
      completed: false,
      completedAt: null,
      completedDate: null,
      journeyId: normalizedJourneyId,
      deadline: cleanDeadline,
      sortOrder
    };

    state.tasks.push(newTask);
    syncGlobalTaskAliases();

    if (normalizedJourneyId && normalizedJourneyId === state.activeJourneyId) {
      updateJourneyProgress(false);
    }
    renderTasks();

    const applyRevert = () => {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      state.tasks = state.tasks.filter(t => t.id !== newId);
      syncGlobalTaskAliases();
      if (normalizedJourneyId && normalizedJourneyId === state.activeJourneyId) {
        updateJourneyProgress(false);
      }
      renderTasks();
    };

    const persistPromise = enqueueCloudWrite(sessionEpoch, userId, async () => {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok) {
        if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
          applyRevert();
          handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not save task to database. Changes reverted.');
        }
        return { ok: false, reason: dbCtx.reason };
      }

      const { data, error } = await dbCtx.client
        .from('tasks')
        .insert({
          id: newId,
          user_id: userId,
          client_id: newId,
          journey_id: normalizedJourneyId,
          title: cleanTitle,
          category: finalCategory,
          scheduled_time_label: cleanTime,
          priority: cleanPriority,
          deadline: cleanDeadline,
          completed: false,
          sort_order: sortOrder
        })
        .select()
        .single();

      if (!isSameUserSession(sessionEpoch, userId)) return { ok: false, reason: 'session_changed' };

      if (error || !data) {
        console.warn('Task insert failed:', error ? error.message : 'No row returned');
        applyRevert();
        showToast('Could not save task to database. Changes reverted.', 'error');
        return { ok: false, reason: 'task_insert_failed' };
      }

      const liveTask = state.tasks.find(t => t.id === newId);
      if (liveTask) liveTask.createdAt = data.created_at || liveTask.createdAt;
      return { ok: true, task: liveTask || newTask };
    });

    Object.defineProperty(newTask, '_persistPromise', {
      value: persistPromise,
      enumerable: false,
      configurable: true
    });

    return newTask;
  }

  window.addNewTask = addNewTask;

  function addAiStepsToExistingJourney(journey, entries, options = {}) {
    if (!journey || !journey.id) return null;
    if (!ensureCloudReadyForMutation()) return null;

    const normalizedEntries = (Array.isArray(entries) ? entries : [])
      .map(entry => {
        if (!entry) return null;
        const cleanTitle = String(entry.title || '').trim();
        if (!cleanTitle) return null;
        const validTaskCats = ['learning', 'coding', 'work', 'personal', 'health', 'fitness', 'reading', 'planning', 'creativity', 'finance', 'wellness'];
        const rawCat = entry.category || 'coding';
        const finalCategory = (rawCat && (validTaskCats.includes(rawCat) || CATEGORIES[rawCat])) ? rawCat : normalizeCategory(rawCat);
        const cleanTime = (entry.time && typeof entry.time === 'string' && entry.time.trim()) ? entry.time.trim() : 'Today';
        const cleanPriority = normalizePriority(entry.priority || 'medium');
        const stepIdx = Number.isFinite(entry.stepIdx) ? entry.stepIdx : null;
        return {
          title: cleanTitle,
          category: finalCategory,
          time: cleanTime,
          priority: cleanPriority,
          stepIdx
        };
      })
      .filter(Boolean);

    if (normalizedEntries.length === 0) return null;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const sourcePlan = options.sourcePlan || null;
    const activateJourney = Boolean(options.activateJourney);
    const prevActiveJourneyId = state.activeJourneyId;
    const mySelectionSeq = activateJourney ? ++activeJourneySelectionVersion : activeJourneySelectionVersion;

    const existingSteps = getJourneyStepsOrdered(journey.id);
    const layout = computeOrderedAiJourneyLayout(existingSteps, normalizedEntries, sourcePlan);

    const existingSortUpdates = [];
    layout.forEach(item => {
      if (item.kind === 'existing' && item.task) {
        const prevSortOrder = Number.isFinite(item.task.sortOrder) ? item.task.sortOrder : null;
        if (prevSortOrder !== item.targetSortOrder) {
          existingSortUpdates.push({
            task: item.task,
            id: item.task.id,
            prevSortOrder,
            nextSortOrder: item.targetSortOrder
          });
        }
      }
    });

    const newTasks = [];
    layout.forEach(item => {
      if (item.kind !== 'new' || !item.entry) return;
      const newId = generateUuid();
      newTasks.push({
        id: newId,
        clientId: newId,
        title: item.entry.title,
        category: item.entry.category,
        time: item.entry.time,
        priority: item.entry.priority,
        completed: false,
        completedAt: null,
        completedDate: null,
        journeyId: journey.id,
        deadline: null,
        sortOrder: item.targetSortOrder
      });
    });

    if (newTasks.length === 0) return null;

    // Apply optimistic in-memory reordering + additions
    existingSortUpdates.forEach(u => {
      u.task.sortOrder = u.nextSortOrder;
    });
    newTasks.forEach(t => state.tasks.push(t));
    if (activateJourney) {
      state.activeJourneyId = journey.id;
    }
    syncGlobalTaskAliases();

    if (activateJourney && FloatingIslandsEngine.dismissVictoryCelebration) {
      FloatingIslandsEngine.dismissVictoryCelebration();
    }
    if (journey.id === state.activeJourneyId) {
      updateJourneyProgress(false);
    }
    renderTasks();
    if (activateJourney && state.activeJourneyId === journey.id && FloatingIslandsEngine.renderJourneyScene) {
      FloatingIslandsEngine.renderJourneyScene(journey.id);
    }

    const newTaskIds = new Set(newTasks.map(t => t.id));

    const applyRevert = () => {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      state.tasks = state.tasks.filter(t => !newTaskIds.has(t.id));
      existingSortUpdates.forEach(u => {
        if (u.prevSortOrder !== null) {
          u.task.sortOrder = u.prevSortOrder;
        }
      });
      if (activateJourney && activeJourneySelectionVersion === mySelectionSeq && state.activeJourneyId === journey.id) {
        state.activeJourneyId = state.journeys.some(j => j.id === prevActiveJourneyId)
          ? prevActiveJourneyId
          : (state.journeys[0] ? state.journeys[0].id : null);
      }
      syncGlobalTaskAliases();
      updateJourneyProgress(false);
      renderTasks();
    };

    const persistPromise = enqueueCloudWrite(sessionEpoch, userId, async () => {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok) {
        if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
          applyRevert();
          handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not save journey step to database. Changes reverted.');
        }
        return { ok: false, reason: dbCtx.reason };
      }

      const { client } = dbCtx;

      // 1. Update sort_order on existing steps if re-sequencing was needed (non-destructive)
      if (existingSortUpdates.length > 0) {
        const updateResults = await Promise.all(
          existingSortUpdates.map(u =>
            client
              .from('tasks')
              .update({ sort_order: u.nextSortOrder })
              .eq('id', u.id)
              .eq('user_id', userId)
              .select('id')
              .maybeSingle()
          )
        );
        const updateFailed = updateResults.some(r => !r || r.error);
        if (updateFailed) {
          await Promise.all(
            existingSortUpdates
              .filter((_, idx) => updateResults[idx] && !updateResults[idx].error && updateResults[idx].data && existingSortUpdates[idx].prevSortOrder !== null)
              .map(u =>
                client
                  .from('tasks')
                  .update({ sort_order: u.prevSortOrder })
                  .eq('id', u.id)
                  .eq('user_id', userId)
              )
          );
          if (isSameUserSession(sessionEpoch, userId)) {
            applyRevert();
            showToast('Could not update journey step order in database. Changes reverted.', 'error');
          }
          return { ok: false, reason: 'sort_order_update_failed' };
        }
      }

      // 2. Insert new step(s) with target sort_order values
      const insertPayload = newTasks.map(nt => ({
        id: nt.id,
        user_id: userId,
        client_id: nt.clientId,
        journey_id: journey.id,
        title: nt.title,
        category: nt.category,
        scheduled_time_label: nt.time,
        priority: nt.priority,
        deadline: null,
        completed: false,
        sort_order: nt.sortOrder
      }));

      const { data: insertedRows, error: insertErr } = await client
        .from('tasks')
        .insert(insertPayload)
        .select();

      const insertedAll = !insertErr && Array.isArray(insertedRows) && insertedRows.length === insertPayload.length;
      if (!insertedAll) {
        console.warn('Journey step insert failed:', insertErr ? insertErr.message : 'Incomplete step insert');
        if (existingSortUpdates.length > 0) {
          await Promise.all(
            existingSortUpdates
              .filter(u => u.prevSortOrder !== null)
              .map(u =>
                client
                  .from('tasks')
                  .update({ sort_order: u.prevSortOrder })
                  .eq('id', u.id)
                  .eq('user_id', userId)
              )
          );
        }
        if (isSameUserSession(sessionEpoch, userId)) {
          applyRevert();
          showToast('Could not save journey step to database. Changes reverted.', 'error');
        }
        return { ok: false, reason: 'step_insert_failed' };
      }

      if (isSameUserSession(sessionEpoch, userId)) {
        const createdAtById = new Map((insertedRows || []).map(r => [r.id, r.created_at]));
        newTasks.forEach(nt => {
          const liveTask = state.tasks.find(t => t.id === nt.id);
          const createdAt = createdAtById.get(nt.id);
          if (liveTask && createdAt) {
            liveTask.createdAt = createdAt;
          }
        });
      }

      let activeSettingSaved = true;
      if (activateJourney) {
        const { data: settingsData, error: settingsErr } = await persistUserSettingsPatch(
          client,
          userId,
          { active_journey_id: journey.id },
          'user_id, active_journey_id'
        );
        activeSettingSaved = !settingsErr && Boolean(settingsData);
      }

      return { ok: true, tasks: newTasks, activeSettingSaved };
    });

    return { tasks: newTasks, persistPromise };
  }

  function handleTaskDelete(taskId) {
    const taskIdx = state.tasks.findIndex(t => t.id === taskId);
    if (taskIdx === -1) return;
    if (!ensureCloudReadyForMutation()) return;
    const taskSnapshot = { ...state.tasks[taskIdx] };

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const wasActiveJourneyStep = taskSnapshot.journeyId && taskSnapshot.journeyId === state.activeJourneyId;
    const myDelSeq = ++cloudMutationSeq;
    taskDeleteVersions.set(taskId, myDelSeq);

    state.tasks = state.tasks.filter(t => t.id !== taskId);
    syncGlobalTaskAliases();

    if (wasActiveJourneyStep) {
      updateJourneyProgress(false);
    }
    renderTasks();

    const applyRevert = () => {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      if (taskDeleteVersions.get(taskId) !== myDelSeq) return;
      if (taskSnapshot.journeyId && !state.journeys.some(j => j.id === taskSnapshot.journeyId)) {
        return;
      }
      if (!state.tasks.some(t => t.id === taskSnapshot.id)) {
        const insertAt = Math.min(Math.max(taskIdx, 0), state.tasks.length);
        state.tasks.splice(insertAt, 0, taskSnapshot);
      }
      syncGlobalTaskAliases();
      if (wasActiveJourneyStep) {
        updateJourneyProgress(false);
      }
      renderTasks();
    };

    enqueueCloudWrite(sessionEpoch, userId, async () => {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok) {
        if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
          applyRevert();
          handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not delete task from database. Changes reverted.');
        }
        return { ok: false };
      }

      const { data: delRows, error } = await dbCtx.client
        .from('tasks')
        .delete()
        .eq('id', taskId)
        .eq('user_id', userId)
        .select('id');

      if ((error || !Array.isArray(delRows) || delRows.length === 0) && isSameUserSession(sessionEpoch, userId)) {
        console.warn('Task delete failed:', error ? error.message : 'Zero rows deleted');
        applyRevert();
        showToast('Could not delete task from database. Changes reverted.', 'error');
        return { ok: false };
      }
      return { ok: true };
    });
  }







  function openEditTaskModal(taskId) {



    const task = state.tasks.find(t => t.id === taskId);



    if (!task || !dom.editTaskModal) return;







    dom.editTaskId.value = task.id;



    dom.editTaskInput.value = task.title || '';



    dom.editTaskCategory.value = task.category || 'coding';



    const prio = normalizePriority(task.priority);
    if (dom.editTaskPriority) dom.editTaskPriority.value = prio;

    dom.editTaskTime.value = task.time || '';
    if (dom.editTaskDeadline) dom.editTaskDeadline.value = task.deadline || '';

    if (window.editTaskCategoryDropdown) window.editTaskCategoryDropdown.syncFromSelect();
    if (window.editTaskPriorityDropdown) window.editTaskPriorityDropdown.syncFromSelect();
    if (window.editTaskDatePicker) window.editTaskDatePicker.syncFromInput();

    dom.editTaskModal.classList.add('show');



    dom.editTaskModal.setAttribute('aria-hidden', 'false');



    setTimeout(() => {



      if (dom.editTaskInput) {



        dom.editTaskInput.focus();



        dom.editTaskInput.select();



      }



    }, 50);



  }







  function closeEditTaskModal() {
    if (window.editTaskCategoryDropdown) window.editTaskCategoryDropdown.closeDropdown();
    if (window.editTaskPriorityDropdown) window.editTaskPriorityDropdown.closeDropdown();
    if (window.editTaskDatePicker) window.editTaskDatePicker.closeDatePicker();

    if (dom.editTaskModal) {
      dom.editTaskModal.classList.remove('show');
      dom.editTaskModal.setAttribute('aria-hidden', 'true');
    }
  }

  window.openEditTaskModal = openEditTaskModal;
  window.closeEditTaskModal = closeEditTaskModal;
  window.openAddTaskModal = openAddTaskModal;
  window.closeAddTaskModal = closeAddTaskModal;
  window.saveEditedTask = saveEditedTask;

  function saveEditedTask() {
    const id = dom.editTaskId.value;
    const task = state.tasks.find(t => t.id === id);
    if (!task) return;

    const newTitle = dom.editTaskInput.value.trim();
    if (!newTitle) {
      showToast('Task title cannot be empty', 'warning');
      if (dom.editTaskInput) dom.editTaskInput.focus();
      return;
    }
    if (!ensureCloudReadyForMutation()) return;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const prevFields = {
      title: task.title,
      category: task.category,
      priority: task.priority,
      time: task.time,
      deadline: task.deadline
    };
    const myEditSeq = ++cloudMutationSeq;
    taskEditVersions.set(id, myEditSeq);

    const nextCategory = dom.editTaskCategory ? dom.editTaskCategory.value : (task.category || 'coding');
    const nextPriority = dom.editTaskPriority ? normalizePriority(dom.editTaskPriority.value) : normalizePriority(task.priority);
    const nextTime = dom.editTaskTime.value.trim() || 'Today';
    const nextDeadline = normalizeDeadlineDate((dom.editTaskDeadline && dom.editTaskDeadline.value.trim()) || '');

    // Update only the edited fields; strictly preserve completion status & creation metadata
    task.title = newTitle;
    task.category = nextCategory;
    task.priority = nextPriority;
    task.time = nextTime;
    task.deadline = nextDeadline;

    renderTasks();
    closeEditTaskModal();

    const applyRevert = () => {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      if (taskEditVersions.get(id) !== myEditSeq) return;
      const liveTask = state.tasks.find(t => t.id === id);
      if (liveTask) {
        Object.assign(liveTask, prevFields);
      }
      renderTasks();
    };

    enqueueCloudWrite(sessionEpoch, userId, async () => {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok) {
        if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
          applyRevert();
          handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not update task in database. Changes reverted.');
        }
        return { ok: false };
      }

      const { data, error } = await dbCtx.client
        .from('tasks')
        .update({
          title: newTitle,
          category: nextCategory,
          priority: nextPriority,
          scheduled_time_label: nextTime,
          deadline: nextDeadline
        })
        .eq('id', id)
        .eq('user_id', userId)
        .select('id')
        .maybeSingle();

      if ((error || !data) && isSameUserSession(sessionEpoch, userId)) {
        console.warn('Task update failed:', error ? error.message : 'Zero rows updated');
        applyRevert();
        showToast('Could not update task in database. Changes reverted.', 'error');
        return { ok: false };
      }
      return { ok: true };
    });
  }







  // ==========================================================================



  // 8. Customizable Focus Timer (Pomodoro, Deep Work, Custom with Synth Chime)



  // ==========================================================================







  function getDurationForMode(mode) {



    if (mode === 'pomodoro') return 1500; // 25 mins



    if (mode === 'deepwork') return 3000; // 50 mins



    if (mode === 'custom') return (state.timer.customMinutes || 45) * 60;



    return 1500;



  }







  function updateDocumentTitle() {

    if (state.timer.isCompleted) {

      document.title = '✓ Focus Complete • Waylo';

    } else if (state.timer.isRunning) {

      document.title = `${formatTimeDigits(state.timer.remaining)} • Waylo Focus`;

    } else if (!state.timer.isRunning && state.timer.remaining < state.timer.duration && state.timer.remaining > 0) {

      document.title = `Paused ${formatTimeDigits(state.timer.remaining)} • Waylo`;

    } else {

      document.title = 'Waylo';

    }

  }



  function setCustomBarOpen(isOpen) {
    state.timer.isCustomBarOpen = !!isOpen;
    if (dom.customTimerBar) {
      dom.customTimerBar.style.display = state.timer.isCustomBarOpen ? 'flex' : 'none';
    }
    if (state.timer.isCustomBarOpen && dom.customMinutesInput) {
      dom.customMinutesInput.value = state.timer.customMinutes;
    }
    const customPill = document.getElementById('modeCustom');
    if (customPill) {
      customPill.setAttribute('aria-expanded', state.timer.isCustomBarOpen ? 'true' : 'false');
    }
  }

  function setTimerMode(mode) {
    // Clicking Custom when already active opens the duration controls without resetting or interrupting a running timer
    if (mode === 'custom' && state.timer.mode === 'custom') {
      setCustomBarOpen(true);
      if (dom.customMinutesInput) {
        dom.customMinutesInput.focus();
        dom.customMinutesInput.select();
      }
      return;
    }

    state.timer.mode = mode;

    const newDur = getDurationForMode(mode);

    state.timer.duration = newDur;

    state.timer.remaining = newDur;
    state.timer.currentSessionClientId = null;

    if (state.timer.isRunning) {
      clearInterval(state.timer.intervalId);
      state.timer.isRunning = false;
      if (dom.timerStartBtn) dom.timerStartBtn.textContent = 'Start';
    }

    // Open custom input bar when switching into Custom mode; hide automatically for Pomodoro/Deep Work
    setCustomBarOpen(mode === 'custom');

    dom.modePills.forEach(pill => {
      pill.classList.toggle('active', pill.dataset.mode === mode);
      pill.setAttribute('aria-selected', pill.dataset.mode === mode ? 'true' : 'false');
    });

    updateTimerDisplay();
  }

  function setCustomTimerDuration(minutes) {
    const parsed = parseInt(minutes, 10);

    if (isNaN(parsed) || parsed < 1 || parsed > 180) {
      showToast('Please enter focus duration between 1 and 180 minutes', 'warning');
      return;
    }

    state.timer.customMinutes = parsed;

    if (state.timer.mode === 'custom' && !state.timer.isRunning) {
      state.timer.duration = parsed * 60;
      state.timer.remaining = parsed * 60;
      updateTimerDisplay();
    }

    // Hide the Minutes bar only after a valid duration is applied
    setCustomBarOpen(false);
  }







  function formatTimeDigits(seconds) {



    const mins = Math.floor(seconds / 60);



    const secs = seconds % 60;



    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;



  }







  function updateTimerDisplay() {

    updateDocumentTitle();



    if (dom.timerDisplay) {



      dom.timerDisplay.textContent = formatTimeDigits(state.timer.remaining);



    }



    // Preserve underlying focus/break session state; show "Break time" outside circle only during Pomodoro break
    if (dom.timerBreakLabel) {
      const isBreakSession = (state.timer.mode === 'pomodoro' && (state.timer.phase === 'break' || state.timer.isBreak === true));
      dom.timerBreakLabel.textContent = 'Break time';
      dom.timerBreakLabel.style.display = isBreakSession ? 'inline-block' : 'none';
    }



    if (dom.timerRingProgress) {



      const totalCircumference = 578;



      const progressRatio = state.timer.duration > 0 ? (state.timer.duration - state.timer.remaining) / state.timer.duration : 0;



      dom.timerRingProgress.style.strokeDashoffset = totalCircumference * (1 - progressRatio);



    }



  }







  function startTimer() {

    if (state.timer.isRunning) return;

    if (state.timer.remaining <= 0) {
      state.timer.remaining = state.timer.duration || getDurationForMode(state.timer.mode);
      state.timer.isCompleted = false;
    }

    if (!state.timer.currentSessionClientId) {
      state.timer.currentSessionClientId = generateUuid();
    }

    state.timer.isRunning = true;



    state.timer.targetEndTime = Date.now() + state.timer.remaining * 1000;







    if (dom.timerStartBtn) {



      dom.timerStartBtn.textContent = 'Pause';



      dom.timerStartBtn.classList.add('running');



    }







    state.timer.intervalId = setInterval(() => {



      const now = Date.now();



      const leftMs = state.timer.targetEndTime - now;



      state.timer.remaining = Math.max(0, Math.ceil(leftMs / 1000));



      updateTimerDisplay();







      if (state.timer.remaining <= 0) {



        timerFinished();



      }



    }, 250);







    updateTimerDisplay();



  }







  function pauseTimer() {



    if (!state.timer.isRunning) return;



    clearInterval(state.timer.intervalId);



    state.timer.isRunning = false;



    if (dom.timerStartBtn) {



      dom.timerStartBtn.textContent = 'Resume';



      dom.timerStartBtn.classList.remove('running');



    }



    updateTimerDisplay();



  }







  function resetTimer() {

    state.timer.isCompleted = false;

    updateDocumentTitle();



    if (state.timer.isRunning) {



      clearInterval(state.timer.intervalId);



      state.timer.isRunning = false;



    }



    state.timer.remaining = state.timer.duration;
    state.timer.currentSessionClientId = null;



    if (dom.timerStartBtn) {



      dom.timerStartBtn.textContent = 'Start';



      dom.timerStartBtn.classList.remove('running');



    }



    updateTimerDisplay();



  }







  // Melodic Web Audio synthesizer chime on session completion



  function playTimerChime() {



    try {



      const AudioContext = window.AudioContext || window.webkitAudioContext;



      if (!AudioContext) return;



      const ctx = new AudioContext();



      const now = ctx.currentTime;







      // Bell Tone 1: D5 (587.33 Hz)



      const osc1 = ctx.createOscillator();



      const gain1 = ctx.createGain();



      osc1.type = 'sine';



      osc1.frequency.setValueAtTime(587.33, now);



      gain1.gain.setValueAtTime(0, now);



      gain1.gain.linearRampToValueAtTime(0.3, now + 0.05);



      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.9);



      osc1.connect(gain1);



      gain1.connect(ctx.destination);



      osc1.start(now);



      osc1.stop(now + 0.9);







      // Bell Tone 2: A5 (880.00 Hz)



      const osc2 = ctx.createOscillator();



      const gain2 = ctx.createGain();



      osc2.type = 'sine';



      osc2.frequency.setValueAtTime(880, now + 0.28);



      gain2.gain.setValueAtTime(0, now + 0.28);



      gain2.gain.linearRampToValueAtTime(0.35, now + 0.33);



      gain2.gain.exponentialRampToValueAtTime(0.001, now + 1.3);



      osc2.connect(gain2);



      gain2.connect(ctx.destination);



      osc2.start(now + 0.28);



      osc2.stop(now + 1.3);



    } catch (e) {



      console.warn('Web Audio chime unavailable:', e);



    }



  }







  function timerFinished() {
    clearInterval(state.timer.intervalId);
    const wasActiveOrFreshRun =
      Boolean(state.timer.isRunning) ||
      state.timer.remaining > 0 ||
      Boolean(state.timer.currentSessionClientId);

    state.timer.isRunning = false;
    state.timer.remaining = 0;

    updateTimerDisplay();

    if (dom.timerStartBtn) {
      dom.timerStartBtn.textContent = 'Start';
      dom.timerStartBtn.classList.remove('running');
    }

    if (!wasActiveOrFreshRun) {
      return;
    }







    // Play pleasant chime



    playTimerChime();







    // Browser Notification if permitted



    if ('Notification' in window && Notification.permission === 'granted') {



      try {



        new Notification('Focus Session Complete! 🎯', {



          body: 'Great job staying in deep focus! Take a mindful breath or stretch.',



          icon: 'assets/images/explorer.png'



        });



      } catch (e) {}



    }







    const isBreakSession = (
      state.timer.mode === 'pomodoro' &&
      (state.timer.phase === 'break' || state.timer.isBreak === true)
    );

    const sessionClientId = state.timer.currentSessionClientId || generateUuid();
    state.timer.currentSessionClientId = null;

    // Record focused minutes in analytics & persist to Supabase focus_sessions
    const rawDuration = Number(state.timer.duration) || 0;
    const focusedMinutes = rawDuration > 0
      ? Math.max(1, Math.min(1440, Math.round(rawDuration / 60)))
      : 0;
    const sessionMode = normalizeFocusMode(state.timer.mode);
    const todayStr = DateUtils.getLocalDateString();
    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;

    if (!isBreakSession && focusedMinutes > 0 && isSameUserSession(sessionEpoch, userId)) {
      if (!recordedFocusClientIds.has(sessionClientId)) {
        recordedFocusClientIds.add(sessionClientId);
        if (!state.analytics || typeof state.analytics !== 'object') {
          state.analytics = { focusSessions: [], taskCompletions: [] };
        }
        if (!Array.isArray(state.analytics.focusSessions)) {
          state.analytics.focusSessions = [];
        }

        const sessionRecord = {
          id: sessionClientId,
          clientId: sessionClientId,
          date: todayStr,
          minutes: focusedMinutes,
          mode: sessionMode,
          pendingSync: true,
          syncFailed: false,
          createdAt: new Date().toISOString()
        };

        state.analytics.focusSessions.push(sessionRecord);
        renderWeeklyAnalytics();

        if (isSameUserSession(sessionEpoch, userId)) {
          upsertPendingFocusQueueItem(userId, sessionRecord, { attempts: 0, nextRetryAt: 0 });
        }

        if (cloudLoadState === 'error' || (!cloudTasksReady && cloudLoadState !== 'loading')) {
          sessionRecord.pendingSync = false;
          sessionRecord.syncFailed = true;
          upsertPendingFocusQueueItem(userId, sessionRecord, {
            attempts: 1,
            nextRetryAt: Date.now() + computeRetryBackoffMs(1),
            lastError: 'sync_unavailable'
          });
          showToast('Focus time recorded and queued locally, but database sync is currently unavailable.', 'error');
        } else {
          enqueueCloudWrite(sessionEpoch, userId, () =>
            persistFocusSessionToDb(sessionRecord, sessionEpoch, userId)
          );
        }
      }
    } else {
      renderWeeklyAnalytics();
    }

  }

  window.setTimerMode = setTimerMode;
  window.setCustomTimerDuration = setCustomTimerDuration;
  window.startTimer = startTimer;
  window.pauseTimer = pauseTimer;
  window.resetTimer = resetTimer;
  window.timerFinished = timerFinished;







  // ==========================================================================



  // 9. Real Weekly Analytics Controller (Monday–Sunday Activity Bars)



  // ==========================================================================







  // ==========================================================================

  // ==========================================================================

  // 9. Functional 7-Day Weekly Activity Controller (Sky & Stone Palette)

  // ==========================================================================



  // Modular Analytics Data Access Layer
  const AnalyticsService = {
    // Calculates daily stats for a specific date (YYYY-MM-DD)
    getDailyStats(dateStr) {
      if (!dateStr) {
        return { tasks: 0, taskTitles: [], focusMinutes: 0, habits: 0 };
      }

      // 1. Tasks completed on dateStr (deduplicated by task ID)
      const dayTasksList = [];
      const seenTaskIds = new Set();
      const completions = (state.analytics && Array.isArray(state.analytics.taskCompletions))
        ? state.analytics.taskCompletions
        : [];

      completions.forEach(tc => {
        if (tc && tc.date === dateStr) {
          const key = tc.id || tc.title;
          if (key && seenTaskIds.has(key)) return;
          if (key) seenTaskIds.add(key);
          dayTasksList.push(tc);
        }
      });

      const tasksCount = dayTasksList.length;
      const taskTitles = dayTasksList.map(tc => tc.title).filter(Boolean);

      // 2. Focus minutes on dateStr (deduplicated by client/session ID when available)
      const focusSessions = (state.analytics && Array.isArray(state.analytics.focusSessions))
        ? state.analytics.focusSessions
        : [];
      const seenFocusIds = new Set();

      const focusMinutes = focusSessions.reduce((sum, fs) => {
        if (!fs || fs.date !== dateStr) return sum;
        const fKey = fs.clientId || fs.id;
        if (fKey) {
          if (seenFocusIds.has(fKey)) return sum;
          seenFocusIds.add(fKey);
        }
        return sum + Math.max(0, Math.round(Number(fs.minutes) || 0));
      }, 0);

      // 3. Habits kept on dateStr (from habit completionHistory)
      const habits = Array.isArray(state.habits) ? state.habits : [];
      const habitsCount = habits.filter(h =>
        h && Array.isArray(h.completionHistory) && h.completionHistory.includes(dateStr)
      ).length;

      return {
        tasks: tasksCount,
        taskTitles: taskTitles,
        focusMinutes: focusMinutes,
        habits: habitsCount
      };
    },

    // Returns detailed recorded activity items for a specific date (YYYY-MM-DD)
    getDailyDetails(dateStr) {
      if (!dateStr) {
        return { tasks: [], habits: [], focusSessions: [], focusMinutes: 0 };
      }

      const dayTasksList = [];
      const seenTaskIds = new Set();
      const completions = (state.analytics && Array.isArray(state.analytics.taskCompletions))
        ? state.analytics.taskCompletions
        : [];

      completions.forEach(tc => {
        if (tc && tc.date === dateStr) {
          const key = tc.id || tc.title;
          if (key && seenTaskIds.has(key)) return;
          if (key) seenTaskIds.add(key);
          dayTasksList.push({
            id: tc.id || '',
            title: tc.title || 'Untitled Task',
            timestamp: tc.timestamp || null
          });
        }
      });

      const habits = Array.isArray(state.habits) ? state.habits : [];
      const completedHabits = habits.filter(h =>
        h && Array.isArray(h.completionHistory) && h.completionHistory.includes(dateStr)
      ).map(h => ({
        id: h.id || '',
        name: h.name || 'Unnamed Habit',
        category: h.category || 'wellness',
        frequency: h.frequency || 'daily'
      }));

      const allSessions = (state.analytics && Array.isArray(state.analytics.focusSessions))
        ? state.analytics.focusSessions
        : [];
      const seenFocusIds = new Set();
      const daySessions = [];
      allSessions.forEach(fs => {
        if (!fs || fs.date !== dateStr || !(Number(fs.minutes) > 0)) return;
        const fKey = fs.clientId || fs.id;
        if (fKey) {
          if (seenFocusIds.has(fKey)) return;
          seenFocusIds.add(fKey);
        }
        daySessions.push({
          id: fs.id || null,
          clientId: fs.clientId || null,
          mode: fs.mode || null,
          date: fs.date,
          minutes: Math.round(Number(fs.minutes) || 0)
        });
      });

      const focusMinutes = daySessions.reduce((sum, fs) => sum + fs.minutes, 0);

      return {
        tasks: dayTasksList,
        habits: completedHabits,
        focusSessions: daySessions,
        focusMinutes: focusMinutes
      };
    },

    // Finds earliest local YYYY-MM-DD date present in task completions, focus sessions, or habit logs
    getEarliestRecordedDate() {
      const todayStr = DateUtils.getLocalDateString();
      let earliest = null;
      const consider = (raw) => {
        const clean = normalizeDeadlineDate(raw);
        if (!clean || clean > todayStr) return;
        if (!earliest || clean < earliest) {
          earliest = clean;
        }
      };

      const completions = (state.analytics && Array.isArray(state.analytics.taskCompletions))
        ? state.analytics.taskCompletions
        : [];
      completions.forEach(tc => { if (tc) consider(tc.date); });

      const focusSessions = (state.analytics && Array.isArray(state.analytics.focusSessions))
        ? state.analytics.focusSessions
        : [];
      focusSessions.forEach(fs => {
        if (fs && Number(fs.minutes) > 0) consider(fs.date);
      });

      const habitsList = Array.isArray(state.habits) ? state.habits : [];
      habitsList.forEach(h => {
        if (h && Array.isArray(h.completionHistory)) {
          h.completionHistory.forEach(consider);
        }
      });

      return earliest;
    },

    // Returns minimum selectable week offset (<= 0) based on earliest recorded historical activity
    getMinWeekOffset(baseDate = new Date()) {
      const earliest = this.getEarliestRecordedDate();
      if (!earliest) return 0;
      return Math.min(0, DateUtils.getWeekOffsetForDate(earliest, baseDate));
    },

    // Computes recorded activity totals across a 7-day Monday–Sunday week (never fabricates data)
    getWeeklySummary(weekDays, todayStr = DateUtils.getLocalDateString()) {
      if (!Array.isArray(weekDays)) {
        return { totalTasks: 0, totalFocusMinutes: 0, totalHabits: 0, hasAnyActivity: false };
      }
      let totalTasks = 0;
      let totalFocusMinutes = 0;
      let totalHabits = 0;

      weekDays.forEach(d => {
        if (!d || !d.dateString || d.dateString > todayStr) return;
        const stats = this.getDailyStats(d.dateString);
        totalTasks += stats.tasks;
        totalFocusMinutes += stats.focusMinutes;
        totalHabits += stats.habits;
      });

      return {
        totalTasks,
        totalFocusMinutes,
        totalHabits,
        hasAnyActivity: (totalTasks > 0 || totalFocusMinutes > 0 || totalHabits > 0)
      };
    },

    // Formats focus duration cleanly: e.g. "0m", "25m", "1h", "1h 25m"
    formatFocusTime(minutes) {
      const m = Math.max(0, Math.round(Number(minutes) || 0));
      if (m === 0) return '0m';
      const hours = Math.floor(m / 60);
      const mins = m % 60;
      if (hours > 0 && mins > 0) return `${hours}h ${mins}m`;
      if (hours > 0 && mins === 0) return `${hours}h`;
      return `${mins}m`;
    }
  };



  // Default metric: 'tasks' | 'focus' | 'habits'

  if (!state.selectedWeeklyMetric) {

    state.selectedWeeklyMetric = 'tasks';

  }



  function renderWeeklyAnalytics() {

    const now = new Date();

    const todayStr = DateUtils.getLocalDateString(now);

    const minOffset = AnalyticsService.getMinWeekOffset(now);

    let weekOffset = Number.isFinite(Number(state.selectedWeekOffset))

      ? Math.trunc(Number(state.selectedWeekOffset))

      : 0;

    if (weekOffset > 0) weekOffset = 0;

    if (weekOffset < minOffset) weekOffset = minOffset;

    state.selectedWeekOffset = weekOffset;

    const weekDays = DateUtils.getWeekDaysByOffset(weekOffset, now);

    const selectedMetric = state.selectedWeeklyMetric || 'tasks';



    // 1. Update Header Title, Week Range Badge & Navigation Controls

    if (dom.weeklyCardTitle) {

      dom.weeklyCardTitle.textContent = weekOffset === 0 ? 'This Week' : 'Weekly';

    }

    if (dom.weeklyRangeBadge) {

      dom.weeklyRangeBadge.textContent = DateUtils.formatWeekRangeLabel(weekDays, now.getFullYear());

    }

    if (dom.weeklyPrevBtn) {

      const atEarliest = weekOffset <= minOffset;

      dom.weeklyPrevBtn.disabled = atEarliest;

      dom.weeklyPrevBtn.setAttribute('aria-disabled', atEarliest ? 'true' : 'false');

      dom.weeklyPrevBtn.title = atEarliest ? 'No earlier recorded activity' : 'Previous week';

    }

    if (dom.weeklyNextBtn) {

      const atCurrent = weekOffset >= 0;

      dom.weeklyNextBtn.disabled = atCurrent;

      dom.weeklyNextBtn.setAttribute('aria-disabled', atCurrent ? 'true' : 'false');

      dom.weeklyNextBtn.title = atCurrent ? 'Already on current week' : 'Next week';

    }

    if (dom.weeklyThisWeekBtn) {

      dom.weeklyThisWeekBtn.hidden = (weekOffset === 0);

    }



    // 2. Update Metric Selector Tabs

    const metricTabs = document.querySelectorAll('.weekly-metric-selector .metric-tab, .weekly-metric-tabs .metric-tab');

    metricTabs.forEach(tab => {

      const isActive = tab.dataset.metric === selectedMetric;

      tab.classList.toggle('active', isActive);

      tab.setAttribute('aria-selected', isActive ? 'true' : 'false');

    });



    // 3. Gather Daily Data for each of the 7 Days using AnalyticsService

    const dailyData = weekDays.map(d => {

      const ds = d.dateString;

      const isFuture = ds > todayStr;

      const stats = AnalyticsService.getDailyStats(ds);



      return {

        ...d,

        tasks: isFuture ? 0 : stats.tasks,

        taskTitles: isFuture ? [] : stats.taskTitles,

        focusMinutes: isFuture ? 0 : stats.focusMinutes,

        habits: isFuture ? 0 : stats.habits,

        isFuture: isFuture

      };

    });



    const weekSummary = AnalyticsService.getWeeklySummary(weekDays, todayStr);

    if (dom.weeklyWeekTotals) {

      const taskNoun = weekSummary.totalTasks === 1 ? 'task' : 'tasks';

      const habitNoun = weekSummary.totalHabits === 1 ? 'habit' : 'habits';

      dom.weeklyWeekTotals.textContent =

        `Week: ${weekSummary.totalTasks} ${taskNoun} · ${AnalyticsService.formatFocusTime(weekSummary.totalFocusMinutes)} · ${weekSummary.totalHabits} ${habitNoun}`;

    }



    // Ensure selectedWeeklyDay belongs to the displayed week

    const isSelectedInWeek = weekDays.some(d => d.dateString === state.selectedWeeklyDay);

    if (!state.selectedWeeklyDay || !isSelectedInWeek) {

      if (weekOffset === 0) {

        state.selectedWeeklyDay = todayStr;

      } else {

        const activeDays = dailyData.filter(d => !d.isFuture && (d.tasks > 0 || d.focusMinutes > 0 || d.habits > 0));

        const fallbackDay = activeDays.length > 0 ? activeDays[activeDays.length - 1] : dailyData[0];

        state.selectedWeeklyDay = fallbackDay ? fallbackDay.dateString : todayStr;

      }

    }



    // 4. Consistent Scale Normalization for selected metric

    let maxMetricVal = 1;

    if (selectedMetric === 'tasks') {

      maxMetricVal = Math.max(...dailyData.map(d => d.tasks), 1);

    } else if (selectedMetric === 'focus') {

      maxMetricVal = Math.max(...dailyData.map(d => d.focusMinutes), 1);

    } else if (selectedMetric === 'habits') {

      maxMetricVal = Math.max(...dailyData.map(d => d.habits), 1);

    }



    // 5. Render 7-day Bar Columns

    if (dom.weeklyBarChart) {

      dom.weeklyBarChart.innerHTML = '';

      dom.weeklyBarChart.className = `weekly-barchart metric-${selectedMetric}${weekSummary.hasAnyActivity ? '' : ' is-empty-week'}`;



      dailyData.forEach(day => {

        const col = document.createElement('div');

        const isSelected = state.selectedWeeklyDay === day.dateString;

        col.className = `barchart-col ${day.isToday ? 'active-today' : ''} ${isSelected ? 'selected' : ''} ${day.isFuture ? 'is-future' : ''}`;

        col.dataset.date = day.dateString;

        col.setAttribute('role', 'button');

        col.setAttribute('tabindex', day.isFuture ? '-1' : '0');



        const focusStr = `${AnalyticsService.formatFocusTime(day.focusMinutes)} focus`;

        const dayTitle = `${day.fullName || day.name}, ${day.monthName} ${day.dayOfMonth}${day.isToday ? ' (Today)' : ''}: ${day.tasks} tasks, ${focusStr}, ${day.habits} habits`;

        col.title = dayTitle;

        col.setAttribute('aria-label', dayTitle);



        // Value text above bar

        let valDisplay = '';

        let metricVal = 0;

        if (!day.isFuture) {

          if (selectedMetric === 'tasks') {

            metricVal = day.tasks;

            valDisplay = String(day.tasks);

          } else if (selectedMetric === 'focus') {

            metricVal = day.focusMinutes;

            valDisplay = `${day.focusMinutes}m`;

          } else if (selectedMetric === 'habits') {

            metricVal = day.habits;

            valDisplay = String(day.habits);

          }

        }



        // Fill height calculation

        let heightPercent = 0;

        if (!day.isFuture && metricVal > 0) {

          heightPercent = Math.max(14, Math.round((metricVal / maxMetricVal) * 100));

        }



        col.innerHTML = `

          <span class="bar-val-label">${valDisplay}</span>

          <div class="bar-track">

            <div class="bar-fill" style="height: ${heightPercent}%;"></div>

          </div>

          <span class="day-label">${day.name}</span>

        `;



        if (!day.isFuture) {

          const selectDay = () => {

            state.selectedWeeklyDay = day.dateString;

            dom.weeklyBarChart.querySelectorAll('.barchart-col').forEach(c => {

              c.classList.toggle('selected', c.dataset.date === day.dateString);

            });

            updateWeeklyDayDetail(day);

          };



          col.addEventListener('click', selectDay);

          col.addEventListener('keydown', (e) => {

            if (e.key === 'Enter' || e.key === ' ') {

              e.preventDefault();

              selectDay();

            }

          });

        }



        dom.weeklyBarChart.appendChild(col);

      });



      if (!weekSummary.hasAnyActivity) {

        const emptyEl = document.createElement('div');

        emptyEl.className = 'weekly-empty-state';

        emptyEl.id = 'weeklyEmptyState';

        emptyEl.setAttribute('role', 'status');

        emptyEl.innerHTML = '<i data-lucide="calendar-off" aria-hidden="true"></i><span>No activity recorded for this week</span>';

        dom.weeklyBarChart.appendChild(emptyEl);

        refreshIcons();

      }

    }



    // 6. Update Daily Activity Details & Daily Summary Counters

    const currentSelected = dailyData.find(d => d.dateString === state.selectedWeeklyDay) ||

                            dailyData.find(d => d.isToday) ||

                            dailyData[0];

    updateWeeklyDayDetail(currentSelected);

  }



  function updateWeeklyDayDetail(dayInput) {

    if (!dayInput) return;

    let day = dayInput;
    if (typeof dayInput === 'string') {
      const stats = AnalyticsService.getDailyStats(dayInput);
      const todayStr = DateUtils.getLocalDateString();
      const parts = dayInput.split('-').map(Number);
      const dObj = new Date(parts[0], parts[1] - 1, parts[2]);
      day = {
        date: dObj,
        dateString: dayInput,
        isToday: dayInput === todayStr,
        isFuture: dayInput > todayStr,
        tasks: stats.tasks,
        taskTitles: stats.taskTitles,
        focusMinutes: stats.focusMinutes,
        habits: stats.habits
      };
    } else if (day.tasks === undefined) {
      const stats = AnalyticsService.getDailyStats(day.dateString);
      day = { ...day, ...stats };
    }



    // Full Date Heading (e.g. "Wednesday, October 28, 2026")

    if (dom.weeklyDetailDate) {

      const fullDate = (day.date instanceof Date) ? day.date.toLocaleDateString('en-US', {

        weekday: 'long',

        month: 'short',

        day: 'numeric',

        year: 'numeric'

      }) : (day.dateString || '');

      dom.weeklyDetailDate.textContent = fullDate;

    }



    // Today Indicator Pill

    if (dom.weeklyDetailTodayPill) {

      dom.weeklyDetailTodayPill.classList.toggle('visible', !!day.isToday);

    }



    // Activity Counts (Middle Detail Card)

    if (dom.weeklyDetailTasksCount) {

      dom.weeklyDetailTasksCount.textContent = `${day.tasks || 0} task${day.tasks === 1 ? '' : 's'}`;

    }

    if (dom.weeklyDetailFocusCount) {

      dom.weeklyDetailFocusCount.textContent = `${AnalyticsService.formatFocusTime(day.focusMinutes || 0)} focus`;

    }

    if (dom.weeklyDetailHabitsCount) {

      dom.weeklyDetailHabitsCount.textContent = `${day.habits || 0} habit${day.habits === 1 ? '' : 's'}`;

    }



    // Bottom Three Daily Summary Counters (Daily Stats for Selected Day)

    if (dom.statTasksDone) {

      dom.statTasksDone.textContent = String(day.tasks || 0);

    }

    if (dom.statFocusTime) {

      dom.statFocusTime.textContent = AnalyticsService.formatFocusTime(day.focusMinutes || 0);

    }

    if (dom.statHabitsMet) {

      dom.statHabitsMet.textContent = String(day.habits || 0);

    }



    // If Daily Activity modal is open, keep it synced to selected day
    if (dom.dailyActivityModal && dom.dailyActivityModal.classList.contains('show')) {
      renderDailyActivityModal(day.dateString);
    }

  }

  let lastDailyActivityOpener = null;

  function renderDailyActivityModal(dateStr) {
    if (!dateStr) return;

    const todayStr = DateUtils.getLocalDateString();
    const parts = dateStr.split('-').map(Number);
    const dateObj = (parts.length === 3 && !parts.some(isNaN)) ? new Date(parts[0], parts[1] - 1, parts[2]) : null;
    const formattedDate = dateObj ? dateObj.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }) : dateStr;
    const isToday = dateStr === todayStr;

    if (dom.dailyActivityDateText) {
      dom.dailyActivityDateText.textContent = formattedDate;
    }
    if (dom.dailyActivityTodayBadge) {
      dom.dailyActivityTodayBadge.classList.toggle('visible', isToday);
    }

    const details = AnalyticsService.getDailyDetails(dateStr);

    if (dom.dailyActivityTaskCount) {
      dom.dailyActivityTaskCount.textContent = String(details.tasks.length);
    }
    if (dom.dailyActivityFocusTime) {
      dom.dailyActivityFocusTime.textContent = AnalyticsService.formatFocusTime(details.focusMinutes);
    }
    if (dom.dailyActivityHabitCount) {
      dom.dailyActivityHabitCount.textContent = String(details.habits.length);
    }

    if (!dom.dailyActivityBody) return;
    dom.dailyActivityBody.innerHTML = '';

    const hasTasks = details.tasks.length > 0;
    const hasHabits = details.habits.length > 0;
    const hasFocus = details.focusSessions.length > 0;

    if (!hasTasks && !hasHabits && !hasFocus) {
      const emptyBox = document.createElement('div');
      emptyBox.className = 'daily-activity-empty';
      emptyBox.innerHTML = `
        <div class="daily-activity-empty-icon"><i data-lucide="calendar-off"></i></div>
        <p class="daily-activity-empty-title">No recorded activity</p>
        <p class="daily-activity-empty-desc">${dateStr > todayStr ? 'This is a future date.' : 'Completed tasks, habits, and focus sessions for this day will appear here.'}</p>
      `;
      dom.dailyActivityBody.appendChild(emptyBox);
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons({ root: dom.dailyActivityModal });
      }
      return;
    }

    // 1. Completed Tasks Section (Clean vertical rows with small teal checkmarks)
    const tasksSection = document.createElement('section');
    tasksSection.className = 'daily-activity-section';
    tasksSection.innerHTML = `
      <div class="daily-section-header">
        <h4 class="daily-section-title">Completed Tasks</h4>
        <span class="daily-section-count">${details.tasks.length}</span>
      </div>
    `;
    const tasksList = document.createElement('ul');
    tasksList.className = 'daily-activity-list';
    if (hasTasks) {
      details.tasks.forEach(tc => {
        const li = document.createElement('li');
        li.className = 'activity-row activity-task-row';
        let timeHtml = '';
        if (tc.timestamp && !isNaN(tc.timestamp)) {
          const tStr = new Date(tc.timestamp).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
          timeHtml = `<span class="activity-row-meta">${escapeHtml(tStr)}</span>`;
        }
        li.innerHTML = `
          <span class="activity-teal-check" aria-hidden="true"><i data-lucide="check"></i></span>
          <span class="activity-row-title">${escapeHtml(tc.title)}</span>
          ${timeHtml}
        `;
        tasksList.appendChild(li);
      });
    } else {
      const emptyLi = document.createElement('li');
      emptyLi.className = 'activity-row-empty';
      emptyLi.textContent = 'No completed tasks recorded for this day.';
      tasksList.appendChild(emptyLi);
    }
    tasksSection.appendChild(tasksList);
    dom.dailyActivityBody.appendChild(tasksSection);

    // 2. Completed Habits Section (where recorded)
    if (hasHabits) {
      const habitsSection = document.createElement('section');
      habitsSection.className = 'daily-activity-section';
      habitsSection.innerHTML = `
        <div class="daily-section-header">
          <h4 class="daily-section-title">Completed Habits</h4>
          <span class="daily-section-count">${details.habits.length}</span>
        </div>
      `;
      const habitsList = document.createElement('ul');
      habitsList.className = 'daily-activity-list';
      details.habits.forEach(h => {
        const li = document.createElement('li');
        li.className = 'activity-row activity-habit-row';
        li.innerHTML = `
          <span class="activity-teal-check" aria-hidden="true"><i data-lucide="check"></i></span>
          <span class="activity-row-title">${escapeHtml(h.name)}</span>
          <span class="activity-row-pill">${escapeHtml(h.category)}</span>
        `;
        habitsList.appendChild(li);
      });
      habitsSection.appendChild(habitsList);
      dom.dailyActivityBody.appendChild(habitsSection);
    }

    // 3. Focus Sessions Section (where recorded)
    if (hasFocus) {
      const focusSection = document.createElement('section');
      focusSection.className = 'daily-activity-section';
      focusSection.innerHTML = `
        <div class="daily-section-header">
          <h4 class="daily-section-title">Focus Sessions</h4>
          <span class="daily-section-count">${AnalyticsService.formatFocusTime(details.focusMinutes)}</span>
        </div>
      `;
      const focusList = document.createElement('ul');
      focusList.className = 'daily-activity-list';
      details.focusSessions.forEach((fs, idx) => {
        const li = document.createElement('li');
        li.className = 'activity-row activity-focus-row';
        li.innerHTML = `
          <span class="activity-focus-icon" aria-hidden="true"><i data-lucide="clock"></i></span>
          <span class="activity-row-title">Focus Session ${details.focusSessions.length > 1 ? idx + 1 : ''}</span>
          <span class="activity-row-meta">${escapeHtml(AnalyticsService.formatFocusTime(fs.minutes))}</span>
        `;
        focusList.appendChild(li);
      });
      focusSection.appendChild(focusList);
      dom.dailyActivityBody.appendChild(focusSection);
    }

    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons({ root: dom.dailyActivityModal });
    }
  }

  function openDailyActivityModal(dateStr = null) {
    if (!dom.dailyActivityModal) return;
    lastDailyActivityOpener = document.activeElement;
    const targetDate = dateStr || state.selectedWeeklyDay || DateUtils.getLocalDateString();
    renderDailyActivityModal(targetDate);
    dom.dailyActivityModal.classList.add('show');
    dom.dailyActivityModal.setAttribute('aria-hidden', 'false');
    if (dom.closeDailyActivityBtn) {
      setTimeout(() => dom.closeDailyActivityBtn.focus(), 40);
    }
  }

  function closeDailyActivityModal() {
    if (!dom.dailyActivityModal) return;
    dom.dailyActivityModal.classList.remove('show');
    dom.dailyActivityModal.setAttribute('aria-hidden', 'true');
    if (lastDailyActivityOpener && typeof lastDailyActivityOpener.focus === 'function' && document.body.contains(lastDailyActivityOpener)) {
      lastDailyActivityOpener.focus();
    }
    lastDailyActivityOpener = null;
  }



  // Setup metric switcher tab clicks & historical week navigation

  function initWeeklyMetricSelector() {

    const selector = document.querySelector('.weekly-metric-selector, .weekly-metric-tabs');

    if (selector) {

      selector.addEventListener('click', (e) => {

        const tab = e.target.closest('.metric-tab');

        if (!tab || !tab.dataset.metric) return;

        const metric = tab.dataset.metric;

        if (state.selectedWeeklyMetric === metric) return;

        state.selectedWeeklyMetric = metric;

        renderWeeklyAnalytics();

      });

    }

    if (dom.weeklyPrevBtn) {

      dom.weeklyPrevBtn.addEventListener('click', () => {

        const minOffset = AnalyticsService.getMinWeekOffset();

        const currentOffset = Number.isFinite(Number(state.selectedWeekOffset))

          ? Math.trunc(Number(state.selectedWeekOffset))

          : 0;

        if (currentOffset <= minOffset) return;

        state.selectedWeekOffset = currentOffset - 1;

        state.selectedWeeklyDay = null;

        renderWeeklyAnalytics();

      });

    }

    if (dom.weeklyNextBtn) {

      dom.weeklyNextBtn.addEventListener('click', () => {

        const currentOffset = Number.isFinite(Number(state.selectedWeekOffset))

          ? Math.trunc(Number(state.selectedWeekOffset))

          : 0;

        if (currentOffset >= 0) return;

        state.selectedWeekOffset = currentOffset + 1;

        state.selectedWeeklyDay = state.selectedWeekOffset === 0 ? DateUtils.getLocalDateString() : null;

        renderWeeklyAnalytics();

      });

    }

    if (dom.weeklyThisWeekBtn) {

      dom.weeklyThisWeekBtn.addEventListener('click', () => {

        state.selectedWeekOffset = 0;

        state.selectedWeeklyDay = DateUtils.getLocalDateString();

        renderWeeklyAnalytics();

      });

    }

  }



  window.STORAGE_KEYS = STORAGE_KEYS;

  window.saveData = saveData;

  window.DateUtils = DateUtils;

  window.AnalyticsService = AnalyticsService;

  window.renderWeeklyAnalytics = renderWeeklyAnalytics;

  window.updateWeeklyDayDetail = updateWeeklyDayDetail;

  window.initWeeklyMetricSelector = initWeeklyMetricSelector;

  window.openDailyActivityModal = openDailyActivityModal;

  window.closeDailyActivityModal = closeDailyActivityModal;



  // 10. Habits Controller (Add, Edit, Delete, Daily Reset & Accurate Streaks)

  // ==========================================================================



  function isHabitScheduledOnDate(habit, dateObj) {

    const day = dateObj.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat

    const freq = (habit.frequency || 'daily').toLowerCase();



    if (freq === 'daily') return true;

    if (freq === 'weekdays') return day >= 1 && day <= 5;

    if (freq === 'weekends') return day === 0 || day === 6;



    if (Array.isArray(habit.days)) {

      return habit.days.includes(day);

    }

    return true;

  }



  function getPreviousScheduledDate(habit, fromDate) {

    const d = new Date(fromDate);

    d.setHours(0, 0, 0, 0);

    // Look back up to 30 days for previous scheduled day

    for (let i = 0; i < 30; i++) {

      d.setDate(d.getDate() - 1);

      if (isHabitScheduledOnDate(habit, d)) {

        return d;

      }

    }

    return null;

  }



  /**

   * Calculates current streak accurately from completionHistory.

   * - Completing on a scheduled day increases streak.

   * - Missing a scheduled day breaks the streak once that day has ended in local timezone.

   * - If today is incomplete but previous scheduled day was completed, preserves existing streak until today ends.

   * - For habits scheduled on selected weekdays, only scheduled days count.

   * - Returns 0 after a missed scheduled day until next completion.

   */

  function getEffectiveHabitStreak(habit, referenceDate = new Date()) {
    if (!habit) return 0;
    const todayStr = DateUtils.getLocalDateString(referenceDate);
    if (
      Number.isFinite(habit.currentStreak) &&
      habit.currentStreakDate === todayStr &&
      habit.currentStreakFrequency === habit.frequency
    ) {
      return Math.max(0, Math.round(habit.currentStreak));
    }
    return calculateHabitStreak(habit, referenceDate);
  }

  function calculateHabitStreak(habit, referenceDate = new Date()) {

    if (!Array.isArray(habit.completionHistory) || habit.completionHistory.length === 0) {

      return 0;

    }



    const historySet = new Set(habit.completionHistory);

    const today = new Date(referenceDate);

    today.setHours(0, 0, 0, 0);

    const todayStr = DateUtils.getLocalDateString(today);



    const isScheduledToday = isHabitScheduledOnDate(habit, today);

    const isCompletedToday = historySet.has(todayStr);



    let streak = 0;



    if (isScheduledToday && isCompletedToday) {

      // Completed today: count today and walk backwards through previous scheduled days

      streak = 1;

      let prev = getPreviousScheduledDate(habit, today);

      while (prev) {

        const prevStr = DateUtils.getLocalDateString(prev);

        if (historySet.has(prevStr)) {

          streak++;

          prev = getPreviousScheduledDate(habit, prev);

        } else {

          break;

        }

      }

    } else {

      // Today is incomplete, or today is a non-scheduled rest day.

      // Do not reset a streak until the missed day has ended: check the previous scheduled day

      let prev = getPreviousScheduledDate(habit, today);

      if (!prev) return 0;



      const prevStr = DateUtils.getLocalDateString(prev);

      if (!historySet.has(prevStr)) {

        // The previous scheduled day was missed! Streak is broken.

        return 0;

      }



      // Previous scheduled day was completed: preserve streak from it

      while (prev) {

        const prevStr = DateUtils.getLocalDateString(prev);

        if (historySet.has(prevStr)) {

          streak++;

          prev = getPreviousScheduledDate(habit, prev);

        } else {

          break;

        }

      }

    }



    return streak;

  }



  /**

   * Calculates all-time longest streak from historical completion dates.

   */

  function calculateLongestStreak(habit) {

    if (!Array.isArray(habit.completionHistory) || habit.completionHistory.length === 0) {

      return habit.longestStreak || 0;

    }

    const historySet = new Set(habit.completionHistory);

    const dates = Array.from(historySet).filter(Boolean).sort();

    if (dates.length === 0) return habit.longestStreak || 0;



    let maxStreak = 0;

    let currentRun = 0;



    const firstDate = DateUtils.parseLocalDateString(dates[0]);

    const lastDate = DateUtils.parseLocalDateString(dates[dates.length - 1]);

    const curr = new Date(firstDate);



    while (curr <= lastDate) {

      if (isHabitScheduledOnDate(habit, curr)) {

        const str = DateUtils.getLocalDateString(curr);

        if (historySet.has(str)) {

          currentRun++;

          if (currentRun > maxStreak) maxStreak = currentRun;

        } else {

          currentRun = 0;

        }

      }

      curr.setDate(curr.getDate() + 1);

    }



    return Math.max(maxStreak, habit.longestStreak || 0);

  }



  function renderHabits() {

    if (!dom.habitsList) return;

    dom.habitsList.innerHTML = '';



    const todayDate = new Date();

    todayDate.setHours(0, 0, 0, 0);

    const todayStr = DateUtils.getLocalDateString(todayDate);



    // Filter habits scheduled for today

    const scheduledHabits = state.habits.filter(h => isHabitScheduledOnDate(h, todayDate));

    const totalScheduled = scheduledHabits.length;

    const completedScheduled = scheduledHabits.filter(h =>

      Array.isArray(h.completionHistory) && h.completionHistory.includes(todayStr)

    ).length;



    // Update count pill

    if (dom.habitsCountLabel) {

      dom.habitsCountLabel.textContent = `${completedScheduled}/${totalScheduled} today`;

    }



    // Small lavender progress bar for today's completion

    const progressPercent = totalScheduled > 0 ? Math.round((completedScheduled / totalScheduled) * 100) : (state.habits.length > 0 ? 0 : 100);

    if (dom.habitsProgressBar) {

      dom.habitsProgressBar.style.width = `${progressPercent}%`;

    }

    if (dom.habitsProgressPercent) {

      dom.habitsProgressPercent.textContent = `${progressPercent}%`;

    }



    if (state.habits.length === 0) {

      dom.habitsList.innerHTML = `

        <li class="habit-empty-state">

          <p>No habits tracked yet. Tap <strong>+</strong> or <strong>✨ AI Suggest</strong> to build your routine.</p>

        </li>

      `;

      return;

    }



    state.habits.forEach(habit => {

      const li = document.createElement('li');

      li.className = 'habit-row';

      li.dataset.id = habit.id;



      const isChecked = Array.isArray(habit.completionHistory) && habit.completionHistory.includes(todayStr);

      const isScheduled = isHabitScheduledOnDate(habit, todayDate);

      const streak = getEffectiveHabitStreak(habit, todayDate);

      const longest = Math.max(habit.longestStreak || 0, streak, calculateLongestStreak(habit));

      habit.longestStreak = longest;



      const catMeta = CATEGORIES[habit.category] || CATEGORIES.other;



      let freqLabel = habit.frequency || 'Daily';

      if (freqLabel === 'weekdays') freqLabel = 'Mon–Fri';

      else if (freqLabel === 'weekends') freqLabel = 'Sat–Sun';

      else if (freqLabel === 'daily') freqLabel = 'Daily';



      li.innerHTML = `
        <div class="habit-left">
          <input type="checkbox" class="habit-toggle" data-id="${habit.id}" ${isChecked ? 'checked' : ''} aria-label="Toggle ${escapeHtml(habit.name)}">
          <span class="habit-name ${isChecked ? 'completed' : ''}" title="${escapeHtml(habit.name)}">${escapeHtml(habit.name)}</span>
          ${streak > 0 
            ? `<span class="habit-streak-badge" title="Current streak: ${streak} day${streak > 1 ? 's' : ''}">🔥 ${streak}d</span>` 
            : `<span class="habit-streak-badge zero" title="No active streak">0d</span>`}
          ${habit.justRestarted ? `<span class="habit-fresh-start-tag" title="Streak started anew">A fresh start 🌱</span>` : ''}
        </div>
        <div class="habit-right">
          <div class="task-actions habit-actions">
            <button type="button" class="task-action-btn edit-habit-btn" data-id="${habit.id}" title="Edit habit" aria-label="Edit habit">
              <i data-lucide="pencil"></i>
            </button>
            <button type="button" class="task-action-btn delete-habit-btn" data-id="${habit.id}" title="Delete habit" aria-label="Delete habit">
              <i data-lucide="trash-2"></i>
            </button>
          </div>
        </div>
      `;

      dom.habitsList.appendChild(li);

    });



    refreshIcons();

    if (typeof reconcileAiPlanAddedStates === 'function') {
      reconcileAiPlanAddedStates();
    }

  }



  function handleHabitToggle(habitId) {
    const habit = state.habits.find(h => h.id === habitId);
    if (!habit) return;
    if (inFlightHabitToggleIds.has(habitId)) return;
    if (!ensureCloudReadyForMutation()) return;

    if (!Array.isArray(habit.completionHistory)) {
      habit.completionHistory = [];
    }

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const prevHistory = habit.completionHistory.slice();
    const prevLongestStreak = Math.max(0, Number(habit.longestStreak) || 0);
    const prevCurrentStreak = Number.isFinite(habit.currentStreak) ? habit.currentStreak : undefined;
    const prevCurrentStreakDate = habit.currentStreakDate;
    const prevCurrentStreakFrequency = habit.currentStreakFrequency;
    const prevUpdatedAt = habit.updatedAt || null;
    const prevJustRestarted = Boolean(habit.justRestarted);

    const myToggleSeq = ++cloudMutationSeq;
    habitCompletionVersions.set(habitId, myToggleSeq);

    const todayDate = new Date();
    todayDate.setHours(0, 0, 0, 0);
    const todayStr = DateUtils.getLocalDateString(todayDate);
    const wasCompleted = prevHistory.includes(todayStr);
    const nextCompleted = !wasCompleted;

    const streakBefore = getEffectiveHabitStreak(habit, todayDate);

    if (nextCompleted) {
      habit.completionHistory = [...new Set([...prevHistory, todayStr])].sort();
      const streakAfter = calculateHabitStreak(habit, todayDate);
      habit.currentStreak = streakAfter;
      habit.currentStreakDate = todayStr;
      habit.currentStreakFrequency = habit.frequency;
      habit.longestStreak = Math.max(prevLongestStreak, streakAfter, calculateLongestStreak(habit));
      if (streakBefore === 0 && streakAfter === 1) {
        habit.justRestarted = true;
      } else {
        delete habit.justRestarted;
      }
    } else {
      habit.completionHistory = prevHistory.filter(d => d !== todayStr);
      delete habit.justRestarted;
      const streakAfter = calculateHabitStreak(habit, todayDate);
      habit.currentStreak = streakAfter;
      habit.currentStreakDate = todayStr;
      habit.currentStreakFrequency = habit.frequency;
      habit.longestStreak = Math.max(prevLongestStreak, streakAfter, calculateLongestStreak(habit));
    }

    renderHabits();
    renderWeeklyAnalytics();
    evaluateNotifications();

    const applyCompletionRevert = () => {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      if (habitCompletionVersions.get(habitId) !== myToggleSeq) return;
      const liveHabit = state.habits.find(h => h.id === habitId);
      if (!liveHabit) return;

      liveHabit.completionHistory = prevHistory.slice();
      liveHabit.longestStreak = prevLongestStreak;
      liveHabit.updatedAt = prevUpdatedAt;
      if (prevCurrentStreak !== undefined) {
        liveHabit.currentStreak = prevCurrentStreak;
        liveHabit.currentStreakDate = prevCurrentStreakDate;
        liveHabit.currentStreakFrequency = prevCurrentStreakFrequency;
      } else {
        delete liveHabit.currentStreak;
        delete liveHabit.currentStreakDate;
        delete liveHabit.currentStreakFrequency;
      }
      if (prevJustRestarted) {
        liveHabit.justRestarted = true;
      } else {
        delete liveHabit.justRestarted;
      }
      renderHabits();
      renderWeeklyAnalytics();
      evaluateNotifications();
    };

    inFlightHabitToggleIds.add(habitId);
    enqueueCloudWrite(sessionEpoch, userId, async () => {
      try {
        const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
        if (!dbCtx.ok) {
          if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
            applyCompletionRevert();
            handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not update habit completion in database. Changes reverted.');
          }
          return { ok: false };
        }

        const { data, error } = await dbCtx.client.rpc('set_habit_completion', {
          p_habit_id: habitId,
          p_completed: nextCompleted,
          p_completed_date: todayStr
        });

        if (!isSameUserSession(sessionEpoch, userId)) return { ok: false, reason: 'session_changed' };

        const rpcRow = Array.isArray(data) ? data[0] : data;
        if (
          error ||
          !rpcRow ||
          typeof rpcRow.completed !== 'boolean' ||
          (rpcRow.habit_id && rpcRow.habit_id !== habitId)
        ) {
          console.warn('set_habit_completion RPC failed:', error ? error.message : 'Invalid RPC response');
          applyCompletionRevert();
          showToast('Could not update habit completion in database. Changes reverted.', 'error');
          return { ok: false };
        }

        const liveHabit = state.habits.find(h => h.id === habitId);
        if (liveHabit && habitCompletionVersions.get(habitId) === myToggleSeq) {
          const confirmedCompleted = Boolean(rpcRow.completed);
          const confirmedDate = rpcRow.completed_date
            ? String(rpcRow.completed_date).slice(0, 10)
            : todayStr;
          const cleanHistory = Array.isArray(liveHabit.completionHistory)
            ? liveHabit.completionHistory.filter(d => d && d !== confirmedDate)
            : [];
          if (confirmedCompleted) {
            cleanHistory.push(confirmedDate);
          }
          liveHabit.completionHistory = [...new Set(cleanHistory)].sort();

          const confirmedCurrentStreak = Number.isFinite(Number(rpcRow.current_streak))
            ? Math.max(0, Math.round(Number(rpcRow.current_streak)))
            : calculateHabitStreak(liveHabit, todayDate);
          const confirmedLongestStreak = Number.isFinite(Number(rpcRow.longest_streak))
            ? Math.max(0, Math.round(Number(rpcRow.longest_streak)))
            : prevLongestStreak;

          liveHabit.currentStreak = confirmedCurrentStreak;
          liveHabit.currentStreakDate = confirmedDate;
          liveHabit.currentStreakFrequency = liveHabit.frequency;
          liveHabit.longestStreak = confirmedLongestStreak;
          if (rpcRow.updated_at) {
            liveHabit.updatedAt = rpcRow.updated_at;
          }

          if (confirmedCompleted && streakBefore === 0 && confirmedCurrentStreak === 1) {
            liveHabit.justRestarted = true;
          } else {
            delete liveHabit.justRestarted;
          }

          renderHabits();
          renderWeeklyAnalytics();
          evaluateNotifications();
        }

        return { ok: true };
      } finally {
        if (isSameUserSession(sessionEpoch, userId)) {
          inFlightHabitToggleIds.delete(habitId);
        }
      }
    });
  }

  function createHabitsBatch(items) {
    if (!Array.isArray(items) || items.length === 0) return null;
    if (!ensureCloudReadyForMutation()) return null;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    let nextSortOrder = getNextHabitSortOrder();

    const createdHabits = [];
    items.forEach(item => {
      const cleanName = item && item.name ? String(item.name).trim() : '';
      if (!cleanName) return;
      const newId = generateUuid();
      const newHabit = {
        id: newId,
        clientId: newId,
        name: cleanName,
        category: normalizeCategory(item.category),
        frequency: normalizeHabitFrequency(item.frequency),
        completionHistory: [],
        longestStreak: 0,
        sortOrder: nextSortOrder++
      };
      state.habits.push(newHabit);
      createdHabits.push(newHabit);
    });

    if (createdHabits.length === 0) return null;

    syncGlobalTaskAliases();
    renderHabits();
    renderWeeklyAnalytics();

    const createdIds = new Set(createdHabits.map(h => h.id));

    const applyRevert = () => {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      state.habits = state.habits.filter(h => !createdIds.has(h.id));
      syncGlobalTaskAliases();
      renderHabits();
      renderWeeklyAnalytics();
    };

    const payload = createdHabits.map(h => ({
      id: h.id,
      user_id: userId,
      client_id: h.clientId,
      name: h.name,
      category: h.category,
      frequency: h.frequency,
      longest_streak: 0,
      sort_order: h.sortOrder
    }));

    const persistPromise = enqueueCloudWrite(sessionEpoch, userId, async () => {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok) {
        if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
          applyRevert();
          handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not save habits to database. Changes reverted.');
        }
        return { ok: false, reason: dbCtx.reason };
      }

      const { data: insertedRows, error: insertErr } = await dbCtx.client
        .from('habits')
        .insert(payload)
        .select('id, created_at');

      if (!isSameUserSession(sessionEpoch, userId)) return { ok: false, reason: 'session_changed' };

      const allInserted = !insertErr && Array.isArray(insertedRows) && insertedRows.length === payload.length;
      if (!allInserted) {
        console.warn('Habit insert failed:', insertErr ? insertErr.message : 'Incomplete habit insert');

        if (Array.isArray(insertedRows) && insertedRows.length > 0) {
          // Best-effort cleanup if multi-row insert partially succeeded
          for (const row of insertedRows) {
            await dbCtx.client.from('habits').delete().eq('id', row.id).eq('user_id', userId).select('id');
          }
        }

        if (isSameUserSession(sessionEpoch, userId)) {
          applyRevert();
          showToast(
            createdHabits.length > 1
              ? 'Could not save habits to database. Changes reverted.'
              : 'Could not save habit to database. Changes reverted.',
            'error'
          );
        }
        return { ok: false, reason: 'habit_insert_failed' };
      }

      insertedRows.forEach(row => {
        const liveHabit = state.habits.find(h => h.id === row.id);
        if (liveHabit && row.created_at) liveHabit.createdAt = row.created_at;
      });
      return { ok: true, habits: createdHabits };
    });

    return { habits: createdHabits, persistPromise };
  }

  function addNewHabit(name, category = 'fitness', frequency = 'daily') {
    if (!name || !name.trim()) return null;
    const res = createHabitsBatch([{ name: name.trim(), category, frequency }]);
    return res && res.habits && res.habits[0] ? res.habits[0] : null;
  }

  function openEditHabitModal(habitId = null) {
    if (!dom.habitModal) return;
    const titleEl = document.getElementById('habitModalTitle');

    if (habitId) {
      const habit = state.habits.find(h => h.id === habitId);
      if (!habit) return;
      if (titleEl) titleEl.textContent = 'Edit Habit';
      dom.modalHabitId.value = habit.id;
      dom.modalHabitName.value = habit.name;
      dom.modalHabitCategory.value = habit.category;
      dom.modalHabitFrequency.value = habit.frequency || 'daily';
    } else {
      if (titleEl) titleEl.textContent = 'Add Habit';
      dom.modalHabitId.value = '';
      dom.modalHabitName.value = '';
      dom.modalHabitCategory.value = 'wellness';
      dom.modalHabitFrequency.value = 'daily';
    }

    if (window.modalHabitCategoryDropdown) {
      window.modalHabitCategoryDropdown.syncFromSelect();
    }
    if (window.modalHabitFrequencyDropdown) {
      window.modalHabitFrequencyDropdown.syncFromSelect();
    }

    dom.habitModal.classList.add('show');
    dom.habitModal.setAttribute('aria-hidden', 'false');
    dom.modalHabitName.focus();
  }

  function closeHabitModal() {
    if (dom.habitModal) {
      dom.habitModal.classList.remove('show');
      dom.habitModal.setAttribute('aria-hidden', 'true');
    }
    if (window.modalHabitCategoryDropdown) {
      window.modalHabitCategoryDropdown.closeDropdown();
    }
    if (window.modalHabitFrequencyDropdown) {
      window.modalHabitFrequencyDropdown.closeDropdown();
    }
  }

  function saveEditedHabit() {
    const id = dom.modalHabitId ? dom.modalHabitId.value.trim() : '';
    const name = dom.modalHabitName ? dom.modalHabitName.value.trim() : '';
    if (!name) return false;
    if (!ensureCloudReadyForMutation()) return false;

    const cat = normalizeCategory(dom.modalHabitCategory ? dom.modalHabitCategory.value : 'wellness');
    const freq = normalizeHabitFrequency(dom.modalHabitFrequency ? dom.modalHabitFrequency.value : 'daily');

    if (id) {
      const habit = state.habits.find(h => h.id === id);
      if (habit) {
        const userId = window.__wayloActiveUserId;
        const sessionEpoch = window.__wayloSessionEpoch || 0;
        const prevFields = {
          name: habit.name,
          category: habit.category,
          frequency: habit.frequency
        };
        const myEditSeq = ++cloudMutationSeq;
        habitEditVersions.set(id, myEditSeq);

        habit.name = name;
        habit.category = cat;
        habit.frequency = freq;
        renderHabits();
        renderWeeklyAnalytics();
        closeHabitModal();

        const applyRevert = () => {
          if (!isSameUserSession(sessionEpoch, userId)) return;
          if (habitEditVersions.get(id) !== myEditSeq) return;
          const liveHabit = state.habits.find(h => h.id === id);
          if (liveHabit) {
            Object.assign(liveHabit, prevFields);
          }
          renderHabits();
          renderWeeklyAnalytics();
        };

        enqueueCloudWrite(sessionEpoch, userId, async () => {
          const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
          if (!dbCtx.ok) {
            if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
              applyRevert();
              handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not update habit in database. Changes reverted.');
            }
            return { ok: false };
          }

          const { data, error } = await dbCtx.client
            .from('habits')
            .update({
              name,
              category: cat,
              frequency: freq
            })
            .eq('id', id)
            .eq('user_id', userId)
            .select('id')
            .maybeSingle();

          if ((error || !data) && isSameUserSession(sessionEpoch, userId)) {
            console.warn('Habit update failed:', error ? error.message : 'Zero rows updated');
            applyRevert();
            showToast('Could not update habit in database. Changes reverted.', 'error');
            return { ok: false };
          }
          return { ok: true };
        });

        return true;
      }
    }

    const created = addNewHabit(name, cat, freq);
    if (created) {
      closeHabitModal();
      return true;
    }
    return false;
  }

  function handleHabitDelete(habitId) {
    const habitIdx = state.habits.findIndex(h => h.id === habitId);
    if (habitIdx === -1) return;
    if (!ensureCloudReadyForMutation()) return;

    const rawHabit = state.habits[habitIdx];
    const habitSnapshot = {
      ...rawHabit,
      completionHistory: Array.isArray(rawHabit.completionHistory) ? rawHabit.completionHistory.slice() : []
    };

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const myDelSeq = ++cloudMutationSeq;
    habitDeleteVersions.set(habitId, myDelSeq);

    state.habits = state.habits.filter(h => h.id !== habitId);
    syncGlobalTaskAliases();

    renderHabits();
    renderWeeklyAnalytics();
    evaluateNotifications();

    const applyRevert = () => {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      if (habitDeleteVersions.get(habitId) !== myDelSeq) return;
      if (!state.habits.some(h => h.id === habitSnapshot.id)) {
        const insertAt = Math.min(Math.max(habitIdx, 0), state.habits.length);
        state.habits.splice(insertAt, 0, habitSnapshot);
      }
      syncGlobalTaskAliases();
      renderHabits();
      renderWeeklyAnalytics();
      evaluateNotifications();
    };

    enqueueCloudWrite(sessionEpoch, userId, async () => {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok) {
        if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
          applyRevert();
          handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not delete habit from database. Changes reverted.');
        }
        return { ok: false };
      }

      const { data: delRows, error } = await dbCtx.client
        .from('habits')
        .delete()
        .eq('id', habitId)
        .eq('user_id', userId)
        .select('id');

      if ((error || !Array.isArray(delRows) || delRows.length === 0) && isSameUserSession(sessionEpoch, userId)) {
        console.warn('Habit delete failed:', error ? error.message : 'Zero rows deleted');
        applyRevert();
        showToast('Could not delete habit from database. Changes reverted.', 'error');
        return { ok: false };
      }
      return { ok: true };
    });
  }



  window.calculateHabitStreak = calculateHabitStreak;

  window.calculateLongestStreak = calculateLongestStreak;

  window.isHabitScheduledOnDate = isHabitScheduledOnDate;

  window.renderHabits = renderHabits;

  window.openEditHabitModal = openEditHabitModal;
  window.openAddHabitModal = () => openEditHabitModal(null);
  window.openHabitModal = openEditHabitModal;

  window.closeHabitModal = closeHabitModal;

  window.saveEditedHabit = saveEditedHabit;

  window.handleHabitDelete = handleHabitDelete;

  window.handleHabitToggle = handleHabitToggle;

  window.addNewHabit = addNewHabit;
  window.openAiHabitPreviewModal = openAiHabitPreviewModal;
  window.saveHabitData = () => {};









  // ==========================================================================



  // 11. UNSTUCK AI Chatbox (Task Breakdown & Habit Suggestions)



  // ==========================================================================







  // Preset plans for intelligent parsing in Demo Mode



  const AI_KNOWLEDGE_BASE = {



    exam: [



      { title: 'Isolate top 3 high-weight exam topics', category: 'study', duration: '25 min' },



      { title: 'Create chapter summary & formula sheet', category: 'study', duration: '40 min' },



      { title: 'Solve 5 past paper practice problems', category: 'coding', duration: '45 min' },



      { title: 'Hydration & 10-minute mindful walk', category: 'self-care', duration: '15 min' },



      { title: 'Final flashcard active recall & sleep cutoff', category: 'planning', duration: '20 min' }



    ],



    coding: [



      { title: 'Define API schema & core data structures', category: 'coding', duration: '30 min' },



      { title: 'Implement primary CRUD endpoints & logic', category: 'coding', duration: '50 min' },



      { title: 'Write unit tests for edge cases', category: 'coding', duration: '35 min' },



      { title: 'Stretch, hydrate & take screen break', category: 'fitness', duration: '15 min' },



      { title: 'Git commit & create pull request', category: 'work', duration: '20 min' }



    ],



    habits: [



      { name: '10-Minute Morning Reading', category: 'reading', frequency: 'daily', desc: 'Read non-fiction before looking at digital screens.' },



      { name: 'Daily Water Hydration (2L)', category: 'health', frequency: 'daily', desc: 'Keep a water flask at your desk throughout work.' },



      { name: 'Single-Task Focus Block', category: 'work', frequency: 'weekdays', desc: 'No multitasking for the first 45 minutes of the day.' },



      { name: 'Evening Digital Screen Curfew', category: 'self-care', frequency: 'daily', desc: 'Turn off screens 45 minutes before sleep.' }



    ]



  };







  function appendChatMessage(sender, htmlContent, rawText = null, metadata = null) {
    const activeConv = getActiveConversation();
    const msgId = (metadata && metadata.msgId) ? String(metadata.msgId) : generateUuid();
    const msgOrder = (metadata && Number.isFinite(metadata.messageOrder))
      ? metadata.messageOrder
      : getNextAiMessageOrder(activeConv);
    const shouldPersist = !(metadata && metadata.skipCloudPersist === true);

    const msg = {
      msgId,
      clientMsgId: msgId,
      sender,
      html: htmlContent,
      text: rawText !== null ? rawText : stripHtmlToText(htmlContent),
      timestamp: Date.now(),
      messageOrder: msgOrder,
      pendingSync: Boolean(shouldPersist && window.__wayloActiveUserId && cloudTasksReady),
      syncFailed: false
    };

    if (metadata && typeof metadata === 'object') {
      Object.assign(msg, metadata);
      delete msg.skipCloudPersist;
    }
    msg.msgId = msgId;
    msg.clientMsgId = msg.clientMsgId || msgId;
    msg.messageOrder = msgOrder;

    if (activeConv) {
      msg.convId = activeConv.id;
      activeConv.messages.push(msg);
      activeConv.updatedAt = Date.now();
      state.chatMessages = activeConv.messages;
    } else {
      state.chatMessages.push(msg);
    }

    renderAiChatbox();
    renderMyChatsList();
    renderCurrentChatTitle();

    if (shouldPersist && activeConv && window.__wayloActiveUserId && cloudTasksReady && !deletedAiConversationIds.has(activeConv.id)) {
      const userId = window.__wayloActiveUserId;
      const sessionEpoch = window.__wayloSessionEpoch || 0;
      upsertPendingAiMsgQueueItem(userId, activeConv, msg, { attempts: 0, nextRetryAt: 0 });
      enqueueCloudWrite(sessionEpoch, userId, () =>
        persistAiMessageToDb(activeConv, msg, sessionEpoch, userId, { touchConversation: true })
      );
    }

    return msg;
  }







  function renderAiChatbox() {



    if (!dom.cardAiChatMessages) return;



    dom.cardAiChatMessages.innerHTML = '';







    if (!state.chatMessages || state.chatMessages.length === 0) {

      const emptyDiv = document.createElement('div');

      emptyDiv.className = 'ai-empty-state';

      emptyDiv.innerHTML = `

        <div class="ai-empty-icon-wrap" aria-hidden="true">

          <i data-lucide="sparkles"></i>

        </div>

        <h4 class="ai-empty-title">A little help goes a long way.</h4>

        <p class="ai-empty-desc">Turn big goals into small steps, build better habits, or figure out where to begin.</p>

        

        <div class="ai-empty-suggestions-grid" role="group" aria-label="Suggested AI prompts">

          <button type="button" class="ai-suggestion-card" data-ai-action="plan-journey" aria-label="Plan a Journey: Break a goal into steps">

            <div class="ai-suggestion-icon" aria-hidden="true">

              <i data-lucide="compass"></i>

            </div>

            <div class="ai-suggestion-text">

              <span class="ai-suggestion-title">Plan a Journey</span>

              <span class="ai-suggestion-sub">Break a goal into steps.</span>

            </div>

          </button>



          <button type="button" class="ai-suggestion-card" data-ai-action="build-habit" aria-label="Build a Habit: Create a daily routine">

            <div class="ai-suggestion-icon" aria-hidden="true">

              <i data-lucide="repeat"></i>

            </div>

            <div class="ai-suggestion-text">

              <span class="ai-suggestion-title">Build a Habit</span>

              <span class="ai-suggestion-sub">Create a daily routine.</span>

            </div>

          </button>



          <button type="button" class="ai-suggestion-card" data-ai-action="plan-day" aria-label="Plan My Day: Organize your priorities">

            <div class="ai-suggestion-icon" aria-hidden="true">

              <i data-lucide="calendar"></i>

            </div>

            <div class="ai-suggestion-text">

              <span class="ai-suggestion-title">Plan My Day</span>

              <span class="ai-suggestion-sub">Organize your priorities.</span>

            </div>

          </button>



          <button type="button" class="ai-suggestion-card" data-ai-action="feeling-stuck" aria-label="I'm Feeling Stuck: Find a starting point">

            <div class="ai-suggestion-icon" aria-hidden="true">

              <i data-lucide="lightbulb"></i>

            </div>

            <div class="ai-suggestion-text">

              <span class="ai-suggestion-title">I'm Feeling Stuck</span>

              <span class="ai-suggestion-sub">Find a starting point.</span>

            </div>

          </button>

        </div>

      `;

      dom.cardAiChatMessages.appendChild(emptyDiv);

    } else {



      state.chatMessages.forEach((msg, idx) => {



        const msgDiv = document.createElement('div');



        msgDiv.className = `ai-msg ${msg.sender}`;



        msgDiv.innerHTML = `<div class="ai-msg-bubble">${msg.html}</div>`;



        dom.cardAiChatMessages.appendChild(msgDiv);



      });



    }







    refreshIcons();



    dom.cardAiChatMessages.scrollTop = dom.cardAiChatMessages.scrollHeight;







    // Sync with modal if open



    if (dom.aiChatMessages) {



      dom.aiChatMessages.innerHTML = dom.cardAiChatMessages.innerHTML;



      refreshIcons();



      dom.aiChatMessages.scrollTop = dom.aiChatMessages.scrollHeight;



    }

    [dom.cardAiChatMessages, dom.aiChatMessages].forEach(container => {
      if (container) {
        container.querySelectorAll('.ai-retry-btn').forEach(btn => {
          btn.disabled = !!state.isAiLoading;
        });
      }
    });

    if (typeof reconcileAiPlanAddedStates === 'function') {
      reconcileAiPlanAddedStates();
    }

  }







  function formatAiReply(rawText) {



    if (!rawText) return '';



    let text = rawText.replace(/\n/g, '\n').trim();







    // Escape HTML characters to prevent XSS



    text = text



      .replace(/&/g, '&amp;')



      .replace(/</g, '&lt;')



      .replace(/>/g, '&gt;');







    // Inline markdown formatting



    text = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');



    text = text.replace(/__(.+?)__/g, '<strong>$1</strong>');



    text = text.replace(/`([^`\n]+)`/g, '<code style="background: rgba(147, 115, 200, 0.12); color: #704da8; padding: 1px 5px; border-radius: 4px; font-size: 0.85em; font-family: monospace;">$1</code>');



    text = text.replace(/(^|[^\*])\*([^\*\n]+)\*([^\*]|$)/g, '$1<em>$2</em>$3');



    text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\)]+)\)/g, (_m, label, url) => {
      const safeUrl = String(url).replace(/"/g, '%22').replace(/'/g, '%27');
      return `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="color: #9373c8; text-decoration: underline;">${label}</a>`;
    });







    const lines = text.split('\n');



    let html = '';



    let inUl = false;



    let inOl = false;



    let currentP = [];







    function flushP() {



      if (currentP.length > 0) {



        html += `<p style="margin: 0 0 6px 0;">${currentP.join('<br>')}</p>`;



        currentP = [];



      }



    }







    function flushList() {



      if (inUl) {



        html += '</ul>';



        inUl = false;



      }



      if (inOl) {



        html += '</ol>';



        inOl = false;



      }



    }







    for (let i = 0; i < lines.length; i++) {



      const line = lines[i].trim();







      if (!line) {



        flushP();



        flushList();



        continue;



      }







      if (line === '---') {



        flushP();



        flushList();



        html += '<hr style="border: none; border-top: 1px solid var(--border-subtle, rgba(0,0,0,0.1)); margin: 10px 0;">';



        continue;



      }







      const h3Match = line.match(/^###\s+(.+)$/);



      if (h3Match) {



        flushP();



        flushList();



        html += `<h4 style="margin: 8px 0 4px 0; font-size: 0.92rem; font-weight: 700; color: var(--text-dark, #2E4057);">${h3Match[1]}</h4>`;



        continue;



      }







      const h2Match = line.match(/^##\s+(.+)$/);



      if (h2Match) {



        flushP();



        flushList();



        html += `<h3 style="margin: 10px 0 6px 0; font-size: 0.98rem; font-weight: 700; color: var(--text-dark, #2E4057);">${h2Match[1]}</h3>`;



        continue;



      }







      const ulMatch = line.match(/^[\*\-\•]\s+(.+)$/);



      if (ulMatch) {



        flushP();



        if (inOl) flushList();



        if (!inUl) {



          html += '<ul style="margin: 4px 0 8px 18px; padding: 0;">';



          inUl = true;



        }



        html += `<li style="margin-bottom: 3px;">${ulMatch[1]}</li>`;



        continue;



      }







      const olMatch = line.match(/^\d+\.\s+(.+)$/);



      if (olMatch) {



        flushP();



        if (inUl) flushList();



        if (!inOl) {



          html += '<ol style="margin: 4px 0 8px 18px; padding: 0;">';



          inOl = true;



        }



        html += `<li style="margin-bottom: 3px;">${olMatch[1]}</li>`;



        continue;



      }







      flushList();



      currentP.push(line);



    }







    flushP();



    flushList();







    return html;



  }







  function setAiLoading(isLoading) {



    state.isAiLoading = !!isLoading;







    if (dom.cardAiChatInput) dom.cardAiChatInput.disabled = state.isAiLoading;



    if (dom.aiChatInput) dom.aiChatInput.disabled = state.isAiLoading;



    if (dom.cardAiSendBtn) dom.cardAiSendBtn.disabled = state.isAiLoading;



    if (dom.modalAiSendBtn) dom.modalAiSendBtn.disabled = state.isAiLoading;







    const opacity = state.isAiLoading ? '0.5' : '1';



    const cursor = state.isAiLoading ? 'not-allowed' : 'pointer';



    if (dom.cardAiSendBtn) {



      dom.cardAiSendBtn.style.opacity = opacity;



      dom.cardAiSendBtn.style.cursor = cursor;



    }



    if (dom.modalAiSendBtn) {
      dom.modalAiSendBtn.style.opacity = opacity;
      dom.modalAiSendBtn.style.cursor = cursor;
    }

    [dom.cardAiChatMessages, dom.aiChatMessages].forEach(container => {
      if (container) {
        container.querySelectorAll('.ai-retry-btn').forEach(btn => {
          btn.disabled = state.isAiLoading;
        });
      }
    });

  }

  function removeAiTypingIndicator(convId = null, typingId = null) {

    const active = convId ? state.conversations.find(c => c.id === convId) : getActiveConversation();

    const msgs = active ? active.messages : state.chatMessages;

    if (!Array.isArray(msgs) || msgs.length === 0) return;

    const beforeLen = msgs.length;
    const filtered = msgs.filter(m => {
      if (!m) return false;
      if (typingId) return m.typingId !== typingId;
      return !m.isTyping && !(m.html && m.html.includes('ai-typing-indicator'));
    });

    if (filtered.length !== beforeLen) {
      if (active) {
        active.messages = filtered;
        saveConversations();
      } else {
        state.chatMessages = filtered;
      }

      if (!convId || convId === state.activeConversationId) {
        state.chatMessages = filtered;
        renderAiChatbox();
      }
    }

  }







  let currentPreviewHabitPlan = null;

  let isSavingHabits = false;



  function isNonGenerationConversationalIntent(p) {
    if (!p) return false;
    if (/\b(suicid|self[- ]?harm|hurt\s+myself|kill\s+myself|end\s+(my\s+life|it\s+all)|not\s+safe\s+with\s+myself|don'?t\s+feel\s+safe|unsafe\s+with\s+myself)\b/i.test(p) || (/^(do\s+you\s+remember|what(?:'s|\s+is|\s+are)\s+my\b|what\s+should\s+i\s+prioritize|what\s+did\s+i\s+accomplish|which\b.*\b(pending|completed|active|current|habit|habits|journey|task|tasks|deadlines?)\b|how\s+many\b|how\s+much\s+focus|help\s+me\s+finish\s+my\s+current\s+journey)/i.test(p) && !/\b(create|make|build|generate|suggest|recommend|turn|convert)\b/i.test(p))) {
      return true;
    }
    if (/\b(don'?t|do\s+not|stop|not\s+looking\s+for|skip|never)\b.{0,30}\b(advice|plan|plans|journey|journeys|habit|habits|routine|routines|steps)\b/i.test(p)) {
      return true;
    }
    if (/\b(just\s+want\s+(someone\s+to\s+listen|to\s+talk|to\s+vent)|don'?t\s+want\s+advice)\b/i.test(p)) {
      return true;
    }
    if (/\b(completed|finished|done\s+with|celebrat(?:e|ing))\b.{0,20}\bjourney\b/i.test(p)) {
      return true;
    }
    return false;
  }

  function isSimpleGreetingOrAck(p) {
    if (!p) return false;
    const trimmed = p.trim().toLowerCase();
    return /^(hi|hello|hey|hiya|good\s+(?:morning|afternoon|evening)|thanks?|thank\s+you(?:\s+(?:so\s+much|a\s+lot))?|cool|nice|awesome|got\s+it|never\s*mind|cancel|no\s+thanks?)[.!?]*$/i.test(trimmed)
      || /^(?:thanks|thank\s+you)\b/i.test(trimmed) && !/\b(add|make|turn|convert|more|another|habit|habits|journey|suggest)\b/i.test(trimmed);
  }

  function countStructuredListItemsInText(text) {
    if (!text) return 0;
    const lines = String(text).split(/\r?\n/);
    let count = 0;
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (/^(?:\d{1,2}[\.\)]|[-*•])\s+\S+/.test(line)) {
        count += 1;
      }
    }
    return count;
  }

  function getAiConversationIntentContext(history) {
    const ctx = {
      pendingClarification: null,
      pendingOffer: null,
      latestDomain: null,
      latestListCount: 0,
      hasRecentSuggestions: false
    };
    if (!Array.isArray(history) || history.length === 0) return ctx;

    let lastAssistant = '';
    for (let i = history.length - 1; i >= 0; i--) {
      const item = history[i];
      if (!item || !item.content) continue;
      if (item.role !== 'user') {
        lastAssistant = String(item.content).trim();
        break;
      }
    }

    const lastLower = lastAssistant.toLowerCase();
    if (lastLower) {
      if (
        lastLower.includes('what area of your daily routine would you like to build habits for') ||
        lastLower.includes('which habits would you like me to add') ||
        (/\b(which|what|share|tell me)\b.{0,45}\bhabits?\b/i.test(lastLower) && /\?\s*$/.test(lastLower))
      ) {
        ctx.pendingClarification = 'habit';
      } else if (
        lastLower.includes('what goal or project would you like to break down') ||
        (/\b(which|what|share|tell me)\b.{0,45}\b(goal|project|journey)\b/i.test(lastLower) && /\?\s*$/.test(lastLower))
      ) {
        ctx.pendingClarification = 'journey';
      }

      if (/\b(?:would\s+you\s+like\s+me\s+to|want\s+me\s+to|shall\s+i)\b.{0,60}\bhabits?\b/i.test(lastLower)) {
        ctx.pendingOffer = 'habit';
      } else if (/\b(?:would\s+you\s+like\s+me\s+to|want\s+me\s+to|shall\s+i)\b.{0,60}\bjourney\b/i.test(lastLower)) {
        ctx.pendingOffer = 'journey';
      }
    }

    const recentSlice = history.slice(-10);
    for (let i = recentSlice.length - 1; i >= 0; i--) {
      const item = recentSlice[i];
      if (!item || !item.content) continue;
      const text = String(item.content).trim();
      const lower = text.toLowerCase();
      const listItems = item.role !== 'user' ? countStructuredListItemsInText(text) : 0;

      if (!ctx.hasRecentSuggestions && listItems > 0) {
        ctx.hasRecentSuggestions = true;
        ctx.latestListCount = listItems;
      }

      if (!ctx.latestDomain) {
        if (lower.startsWith('proposed habits:')) {
          ctx.latestDomain = 'habit';
        } else if (lower.startsWith('proposed journey:')) {
          ctx.latestDomain = 'journey';
        } else if (/\b(habit|habits|morning\s+routine|evening\s+routine|daily\s+routine|study\s+routine|sleep\s+routine)\b/i.test(lower)) {
          ctx.latestDomain = 'habit';
        } else if (/\b(journey|roadmap|step-by-step\s+plan|study\s+plan)\b/i.test(lower) || (listItems >= 2 && /\b(step\s+\d|day\s+\d)\b/i.test(lower))) {
          ctx.latestDomain = 'journey';
        }
      }

      if (ctx.latestDomain && ctx.hasRecentSuggestions) break;
    }

    return ctx;
  }

  function isContextualSelectionOrAddPhrase(p) {
    if (!p) return false;
    return /\b(?:add|save|keep|include|select|use|pick|give\s+me|show\s+me|make|turn|convert)\b.{0,45}\b(?:these|those|them|this(?:\s+plan|\s+one|\s+journey)?|that(?:\s+plan|\s+one)?|all(?:\s+of\s+(?:them|these|those))?|both|first\s+(?:\d+|one|two|three|four|five|couple)|last\s+(?:\d+|one|two|three)|(?:the\s+)?add\s+(?:option|options|button|buttons|card|cards)|interactive\s+(?:card|cards|buttons?))\b/i.test(p)
      || /\b(?:add|keep|pick|select)\s+(?:number\s+|#\s*)?(?:1|2|3|4|5|one|two|three)\b(?:\s*(?:,|and|&)\s*(?:number\s+|#\s*)?(?:1|2|3|4|5|one|two|three))*/i.test(p)
      || /\bgive\s+me\s+(?:the\s+)?add\s+(?:option|options|button|buttons|cards?)\b/i.test(p)
      || /\bmake\s+(?:these|those|them)\s+(?:my\s+|into\s+)?habits?\b/i.test(p);
  }

  function isContextualMoreSuggestionsPhrase(p) {
    if (!p) return false;
    if (/^(?:tell\s+me\s+more|what\s+more|why|explain|how\s+does)\b/i.test(p) && !/\bhabits?\b/i.test(p)) {
      return false;
    }
    return /\b(?:suggest|give\s+me|show\s+me|need|want|another|try|recommend)\b.{0,30}\b(?:more|another|others?|different\s+ones?)\b/i.test(p)
      || /^(?:give\s+me\s+|suggest\s+|need\s+|want\s+)?(?:\d+|one|two|three|four|five|a\s+few|a\s+couple(?:\s+of)?|some)?\s*more(?:\s+(?:habits?|options?|ideas?|suggestions?|please))?[.!?]*$/i.test(p)
      || /^(?:another|other)\s+(?:\d+|one|two|three|four|five|few|couple)(?:\s+(?:habits?|options?|ideas?|suggestions?))?[.!?]*$/i.test(p);
  }

  function isAffirmativeActionConfirmation(p) {
    if (!p) return false;
    return /^(?:yes|yeah|yep|yup|sure|please|yes\s+please|sure thing|sounds\s+good|do\s+it|go\s+ahead|let'?s\s+do\s+that|ok(?:ay)?,?\s+(?:yes|please|add\s+(?:them|these|those)|do\s+that))[.!?]*$/i.test(p.trim());
  }

  function resolveRequestedHabitCount(prompt, history = []) {
    const clean = String(prompt || '').trim();
    const wordToNum = {
      one: 1, two: 2, both: 2, couple: 2, three: 3, few: 3,
      four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10
    };

    const digitHabitMatch = clean.match(/\b([1-9]|10)\s+(?:daily\s+)?habits\b/i);
    if (digitHabitMatch) return parseInt(digitHabitMatch[1], 10);

    const subsetCountMatch = clean.match(/\b(?:first|last)\s+(\d+|one|two|three|four|five)\b/i);
    if (subsetCountMatch) {
      const token = subsetCountMatch[1].toLowerCase();
      return /^\d+$/.test(token) ? Math.max(1, Math.min(10, parseInt(token, 10))) : (wordToNum[token] || 2);
    }

    const moreMatch = clean.match(/\b(\d+|one|two|three|four|five|six)\s+more\b/i);
    if (moreMatch) {
      const token = moreMatch[1].toLowerCase();
      return /^\d+$/.test(token) ? Math.max(1, Math.min(10, parseInt(token, 10))) : (wordToNum[token] || 3);
    }

    if (/\bboth\b/i.test(clean)) return 2;

    const indexMatches = clean.match(/\b(?:number\s+|#\s*)?([1-5])\b/g);
    if (indexMatches && /\b(?:add|keep|pick|select)\b/i.test(clean)) {
      return Math.max(1, Math.min(10, indexMatches.length));
    }

    if (Array.isArray(history) && history.length > 0 && /\b(?:all(?:\s+of\s+them)?|these|those|them|add\s+option)\b/i.test(clean)) {
      let recentItems = 0;
      for (let i = history.length - 1; i >= 0; i--) {
        const item = history[i];
        if (!item || item.role === 'user' || !item.content) continue;
        const c = countStructuredListItemsInText(item.content);
        if (c > 0) {
          recentItems += c;
          if (i - 2 >= 0 && /\bmore\b/i.test(String(history[i - 1]?.content || ''))) {
            continue;
          }
          break;
        }
      }
      if (recentItems > 0) return Math.max(1, Math.min(10, recentItems));
    }

    return 3;
  }

  function isHabitIntent(prompt, history = []) {

    if (!prompt) return false;

    const p = prompt.trim().toLowerCase();

    if (isNonGenerationConversationalIntent(p)) {
      return false;
    }

    if (isSimpleGreetingOrAck(p)) {
      return false;
    }



    // Explicit chips / buttons

    if (/^suggest\s+habits/i.test(p) || /^suggest\s+\d+\s+powerful\s+habits/i.test(p)) {

      return true;

    }



    // Question filter: if it starts with "what is", "why is", "explain", "tell me about"

    if (/^(what|why|how\s+does|how\s+can\s+one|explain|tell\s+me\s+about)\b/i.test(p) && !/\b(for|to|give|suggest|create|add|make|turn)\b/i.test(p)) {

      return false;

    }



    // "Create/make/suggest/recommend/give me/build/design/plan/generate/add [N] [daily] habits/routine"

    if (/\b(create|make|suggest|recommend|give\s+me|build|design|plan|generate|add|keep|save|set\s*up|start|turn|convert)\b.*\b(habit|habits|daily\s+routine|morning\s+routine|evening\s+routine|study\s+routine|sleep\s+routine)\b/i.test(p)) {

      return true;

    }



    // Concise routine/habit topic request (e.g. "morning routine habits", "some focus habits")
    if (/^(?:(?:my|some|a\s+few|more|daily|new)\s+)*\b(?:morning|evening|night|nighttime|sleep|study|focus|deep\s+work|work|fitness|workout|health|wellness|mindfulness|daily)\s+(?:routine\s+)?habits?\b[.!?]*$/i.test(p)) {

      return true;

    }



    // "habits to/for..." or "habits for exam preparation"

    if (/\b(habit|habits|daily\s+habits)\s+(for|to|on)\b/i.test(p)) {

      return true;

    }



    // "help me build a (consistent) study routine / habit"

    if (/help\s+me\s+build\b.*\b(routine|habit|habits)\b/i.test(p)) {

      return true;

    }



    // Multi-turn contextual habit routing
    const ctx = getAiConversationIntentContext(history);
    const explicitJourneyRequest = /\bjourney\b/i.test(p) || /\bbreak\s+down\b.*\bgoal\b/i.test(p);

    if (!explicitJourneyRequest && Array.isArray(history) && history.length > 0) {
      // Reply right after Waylo asked what habits/routine area to build
      if (ctx.pendingClarification === 'habit' && p.length <= 160 && !/\?$/.test(p)) {
        return true;
      }

      // Affirmative reply right after Waylo offered to create/add habits
      if (ctx.pendingOffer === 'habit' && isAffirmativeActionConfirmation(p)) {
        return true;
      }

      // Contextual add / select / convert / "add option" follow-ups while discussing habits
      if ((ctx.latestDomain === 'habit' || ctx.pendingClarification === 'habit') &&
          (isContextualSelectionOrAddPhrase(p) || isContextualMoreSuggestionsPhrase(p))) {
        return true;
      }

      // Explicit conversational habit conversion phrases even when prior context was general
      if (/\b(?:make|turn|convert|add)\b.{0,25}\b(?:these|those|them)\b.{0,20}\bhabits?\b/i.test(p) ||
          /\bgive\s+me\s+(?:the\s+)?add\s+(?:option|options|button|buttons|cards?)\b/i.test(p) && ctx.latestDomain !== 'journey') {
        return true;
      }
    }



    return false;

  }



  function normalizeComparableAiItemText(value) {
    return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function formatAiJourneyStepTitle(step) {
    if (!step) return '';
    const title = String(step.title || '').trim();
    const desc = String(step.description || '').trim();
    if (!title) return desc;
    return desc ? `${title} - ${desc}` : title;
  }

  function findSavedHabitForAiItem(habit) {
    const targetName = normalizeComparableAiItemText(habit && habit.name);
    if (!targetName || !Array.isArray(state.habits)) return null;
    return state.habits.find(h => h && normalizeComparableAiItemText(h.name) === targetName) || null;
  }

  function isAiHabitSavedInDashboard(habit) {
    return Boolean(findSavedHabitForAiItem(habit));
  }

  function findSavedJourneyForAiPlan(plan) {
    if (!plan || !Array.isArray(state.journeys)) return null;
    if (plan.createdJourneyId) {
      const byId = state.journeys.find(j => j && j.id === plan.createdJourneyId);
      if (byId) return byId;
    }
    const targetTitle = normalizeComparableAiItemText(plan.title);
    if (!targetTitle) return null;
    return state.journeys.find(j => j && normalizeComparableAiItemText(j.title) === targetTitle) || null;
  }

  function findSavedJourneyStepForAiItem(plan, step) {
    if (!step || !Array.isArray(state.tasks)) return null;
    const rawTitle = normalizeComparableAiItemText(step.title);
    const fullTitle = normalizeComparableAiItemText(formatAiJourneyStepTitle(step));
    if (!rawTitle && !fullTitle) return null;

    const targetJourney = findSavedJourneyForAiPlan(plan);
    if (!targetJourney) return null;

    return state.tasks.find(t => {
      if (!t || t.journeyId !== targetJourney.id) return false;
      const tNorm = normalizeComparableAiItemText(t.title);
      return (rawTitle && tNorm === rawTitle) || (fullTitle && tNorm === fullTitle);
    }) || null;
  }

  function isAiJourneyStepSavedInDashboard(plan, step) {
    return Boolean(findSavedJourneyStepForAiItem(plan, step));
  }

  function syncAiPlanButtonUi(btn, row, { added, busy }) {
    if (!btn) return;
    if (busy) {
      btn.textContent = 'Adding...';
      btn.disabled = true;
      btn.setAttribute('aria-disabled', 'true');
      btn.classList.remove('added');
      if (row) row.classList.remove('selected');
      return;
    }
    btn.textContent = added ? 'Added ✓' : '+ Add';
    btn.disabled = Boolean(added);
    btn.setAttribute('aria-disabled', added ? 'true' : 'false');
    btn.classList.toggle('added', Boolean(added));
    if (row) row.classList.toggle('selected', Boolean(added));
  }

  function reconcileAiPlanAddedStates() {
    const containers = [dom.cardAiChatMessages, dom.aiChatMessages].filter(Boolean);
    if (containers.length === 0) return;

    containers.forEach(container => {
      container.querySelectorAll('.ai-habit-plan[data-habit-plan-id]').forEach(card => {
        const planId = card.dataset.habitPlanId;
        const plan = state.aiGeneratedHabitPlans && state.aiGeneratedHabitPlans[planId];
        if (!plan || !Array.isArray(plan.habits)) return;

        let savedCount = 0;
        card.querySelectorAll('.ai-habit-toggle-draft-btn[data-habit-idx]').forEach(btn => {
          const idx = parseInt(btn.dataset.habitIdx, 10);
          const habit = plan.habits[idx];
          if (!habit) return;
          const row = btn.closest('.ai-habit-suggestion-row');
          const flightKey = `${planId}:${idx}`;
          if (inFlightAiHabitAdds.has(flightKey)) {
            syncAiPlanButtonUi(btn, row, { added: false, busy: true });
            return;
          }
          const isSaved = isAiHabitSavedInDashboard(habit);
          habit.selected = isSaved;
          if (isSaved) savedCount++;
          syncAiPlanButtonUi(btn, row, { added: isSaved, busy: false });
        });

        card.querySelectorAll(`.ai-habit-review-draft-btn[data-plan-id="${planId}"]`).forEach(reviewBtn => {
          reviewBtn.style.display = 'none';
        });

        const allSaved = plan.habits.length > 0 && savedCount === plan.habits.length;
        card.querySelectorAll(`.ai-habit-add-all-btn[data-plan-id="${planId}"]`).forEach(addAllBtn => {
          addAllBtn.disabled = allSaved;
          addAllBtn.textContent = allSaved ? 'All Added ✓' : '+ Add All as Habits';
        });
      });

      container.querySelectorAll('.ai-journey-plan[data-plan-id]').forEach(card => {
        const planId = card.dataset.planId;
        const plan = state.aiGeneratedPlans && state.aiGeneratedPlans[planId];
        if (!plan || !Array.isArray(plan.steps)) return;

        let savedCount = 0;
        card.querySelectorAll('.ai-journey-step-add-btn[data-step-idx]').forEach(btn => {
          const idx = parseInt(btn.dataset.stepIdx, 10);
          const step = plan.steps[idx];
          if (!step) return;
          const row = btn.closest('.ai-journey-step-row');
          const flightKey = `${planId}:${idx}`;
          if (inFlightAiJourneyStepAdds.has(flightKey)) {
            syncAiPlanButtonUi(btn, row, { added: false, busy: true });
            return;
          }
          const isSaved = isAiJourneyStepSavedInDashboard(plan, step);
          step.selected = isSaved;
          if (isSaved) savedCount++;
          syncAiPlanButtonUi(btn, row, { added: isSaved, busy: false });
        });

        card.querySelectorAll(`.ai-journey-review-draft-btn[data-plan-id="${planId}"]`).forEach(reviewBtn => {
          reviewBtn.style.display = 'none';
        });

        const allSaved = plan.steps.length > 0 && savedCount === plan.steps.length;
        card.querySelectorAll(`.ai-journey-add-all-btn[data-plan-id="${planId}"]`).forEach(addAllBtn => {
          addAllBtn.disabled = allSaved;
          addAllBtn.textContent = allSaved ? 'All Added ✓' : '+ Add All as Journey';
        });
      });
    });
  }

  window.reconcileAiPlanAddedStates = reconcileAiPlanAddedStates;

  function renderStructuredHabitPlanHtml(planId, habits, goal) {
    const safePlanId = escapeHtml(planId);
    let rowsHtml = '';
    let savedCount = 0;

    habits.forEach((habit, idx) => {
      const catKey = normalizeCategory(habit.category || 'wellness');
      const catMeta = CATEGORIES[catKey] || CATEGORIES.other;
      let freqLabel = habit.frequency || 'daily';
      if (freqLabel === 'weekdays') freqLabel = 'Mon–Fri';
      else if (freqLabel === 'weekends') freqLabel = 'Sat–Sun';
      else freqLabel = 'Daily';

      const isSaved = isAiHabitSavedInDashboard(habit);
      habit.selected = isSaved;
      if (isSaved) savedCount++;

      rowsHtml += `
        <div class="ai-habit-suggestion-row${isSaved ? ' selected' : ''}" data-plan-id="${safePlanId}" data-habit-idx="${idx}">
          <div class="ai-habit-suggestion-left">
            <span class="ai-habit-suggestion-name">${escapeHtml(habit.name)}</span>
            <div class="ai-habit-suggestion-meta">
              <span class="category-badge ${escapeHtml(catMeta.className)}">${escapeHtml(catMeta.name)}</span>
              <span class="habit-freq-pill">${escapeHtml(freqLabel)}</span>
            </div>
          </div>
          <button type="button" class="ai-habit-toggle-draft-btn${isSaved ? ' added' : ''}" data-plan-id="${safePlanId}" data-habit-idx="${idx}" ${isSaved ? 'disabled aria-disabled="true"' : 'aria-disabled="false"'}>
            ${isSaved ? 'Added ✓' : '+ Add'}
          </button>
        </div>
      `;
    });

    const allSaved = habits.length > 0 && savedCount === habits.length;

    return `
      <div class="ai-habit-plan" data-habit-plan-id="${safePlanId}">
        <div class="ai-habit-plan-header">
          <div class="ai-habit-plan-tag">🌿 Suggested Habits</div>
          <h4 class="ai-habit-plan-title">Daily Routine Recommendations</h4>
          <p class="ai-habit-plan-subtitle">${habits.length} sustainable habits tailored for your routine</p>
        </div>
        <div class="ai-habit-steps-list">
          ${rowsHtml}
        </div>
        <div class="ai-habit-actions-bar">
          <button type="button" class="ai-habit-add-all-btn" data-plan-id="${safePlanId}" ${allSaved ? 'disabled' : ''}>
            ${allSaved ? 'All Added ✓' : '+ Add All as Habits'}
          </button>
          <button type="button" class="ai-habit-review-draft-btn" data-plan-id="${safePlanId}" style="display: none;">
            Review & Add Habits (0) &rarr;
          </button>
        </div>
      </div>
    `;
  }



  function openAiHabitPreviewModal(habits) {

    if (!dom.aiHabitPreviewModal) return;

    currentPreviewHabitPlan = {

      habits: habits ? JSON.parse(JSON.stringify(habits)) : []

    };



    renderAiHabitPreviewRows();



    dom.aiHabitPreviewModal.classList.add('show');

    dom.aiHabitPreviewModal.setAttribute('aria-hidden', 'false');



    const firstInput = dom.aiHabitPreviewList ? dom.aiHabitPreviewList.querySelector('.ai-preview-habit-name-input') : null;

    if (firstInput) {

      firstInput.focus();

    }

  }



  function closeAiHabitPreviewModal() {

    if (dom.aiHabitPreviewModal) {

      dom.aiHabitPreviewModal.classList.remove('show');

      dom.aiHabitPreviewModal.setAttribute('aria-hidden', 'true');

    }

  }



  function renderAiHabitPreviewRows() {

    if (!dom.aiHabitPreviewList || !currentPreviewHabitPlan) return;

    dom.aiHabitPreviewList.innerHTML = '';

    const habits = currentPreviewHabitPlan.habits || [];



    if (dom.aiHabitPreviewCount) {

      dom.aiHabitPreviewCount.textContent = habits.length;

    }



    if (habits.length === 0) {

      dom.aiHabitPreviewList.innerHTML = '<p style="margin: 8px; font-size: 0.8rem; color: #8C9BAE; font-style: italic;">No habits in this draft yet. Click "Add another habit" below.</p>';

      return;

    }



    const categoryOptions = [
      { val: 'wellness', lbl: 'Wellness' },
      { val: 'focus', lbl: 'Focus' },
      { val: 'health', lbl: 'Health' },
      { val: 'learning', lbl: 'Learning' },
      { val: 'fitness', lbl: 'Fitness' },
      { val: 'productivity', lbl: 'Productivity' },
      { val: 'sleep', lbl: 'Sleep' },
      { val: 'finance', lbl: 'Finance' },
      { val: 'creativity', lbl: 'Creativity' },
      { val: 'social', lbl: 'Social' },
      { val: 'digital-balance', lbl: 'Digital Balance' },
      { val: 'personal-growth', lbl: 'Personal Growth' }
    ];



    const freqOptions = [

      { val: 'daily', lbl: 'Every Day' },

      { val: 'weekdays', lbl: 'Weekdays' },

      { val: 'weekends', lbl: 'Weekends' }

    ];



    habits.forEach((habit, idx) => {

      const row = document.createElement('div');

      row.className = 'ai-preview-habit-row';

      row.dataset.idx = idx;



      const currentCat = normalizeCategory(habit.category || 'wellness');

      const catOptsHtml = categoryOptions.map(opt =>

        `<option value="${opt.val}" ${opt.val === currentCat ? 'selected' : ''}>${opt.lbl}</option>`

      ).join('');



      const currentFreq = habit.frequency || 'daily';

      const freqOptsHtml = freqOptions.map(opt =>

        `<option value="${opt.val}" ${opt.val === currentFreq ? 'selected' : ''}>${opt.lbl}</option>`

      ).join('');



      row.innerHTML = `

        <span class="ai-preview-habit-num">${idx + 1}</span>

        <div class="ai-preview-habit-content">

          <input type="text" class="ai-preview-habit-name-input" value="${escapeHtml(habit.name || '')}" placeholder="Habit name (e.g. Read 15 pages)" required autocomplete="off">

          <div class="ai-preview-habit-controls">

            <select class="ai-preview-habit-cat-select" aria-label="Habit category">

              ${catOptsHtml}

            </select>

            <select class="ai-preview-habit-freq-select" aria-label="Habit frequency">

              ${freqOptsHtml}

            </select>

          </div>

        </div>

        <button type="button" class="ai-preview-habit-remove-btn" title="Remove habit" aria-label="Remove habit">&times;</button>

      `;



      dom.aiHabitPreviewList.appendChild(row);

    });



      refreshIcons();

  }



  async function saveConfirmedAiHabits() {
    if (isSavingHabits) return;
    if (!currentPreviewHabitPlan) return;

    const rows = dom.aiHabitPreviewList ? dom.aiHabitPreviewList.querySelectorAll('.ai-preview-habit-row') : [];
    const validHabits = [];
    const seenNamesInBatch = new Set();

    rows.forEach(row => {
      const nameInput = row.querySelector('.ai-preview-habit-name-input');
      const catSelect = row.querySelector('.ai-preview-habit-cat-select');
      const freqSelect = row.querySelector('.ai-preview-habit-freq-select');

      const name = nameInput ? nameInput.value.trim() : '';
      const normName = normalizeComparableAiItemText(name);
      if (name && normName && !seenNamesInBatch.has(normName) && !isAiHabitSavedInDashboard({ name })) {
        seenNamesInBatch.add(normName);
        validHabits.push({
          name: name,
          category: normalizeCategory(catSelect ? catSelect.value : 'wellness'),
          frequency: normalizeHabitFrequency(freqSelect ? freqSelect.value : 'daily')
        });
      }
    });

    if (rows.length > 0 && validHabits.length === 0) {
      closeAiHabitPreviewModal();
      reconcileAiPlanAddedStates();
      showToast('Those habits are already in your Daily Habits.', 'info');
      return;
    }

    if (validHabits.length === 0) {
      showToast('Please add at least one habit name', 'warning');
      return;
    }

    if (!ensureCloudReadyForMutation()) return;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;

    isSavingHabits = true;
    if (dom.confirmAiHabitSaveBtn) {
      dom.confirmAiHabitSaveBtn.disabled = true;
      dom.confirmAiHabitSaveBtn.textContent = 'Adding...';
    }

    try {
      const created = createHabitsBatch(validHabits);
      if (!created || !created.habits || created.habits.length === 0) return;

      const outcome = created.persistPromise ? await created.persistPromise : { ok: false };
      if (!isSameUserSession(sessionEpoch, userId)) return;

      if (!outcome || !outcome.ok) {
        reconcileAiPlanAddedStates();
        return;
      }

      closeAiHabitPreviewModal();
      evaluateNotifications();
      reconcileAiPlanAddedStates();

      const habitNoticeText = `🌿 Added ${validHabits.length} habit${validHabits.length > 1 ? 's' : ''} to your Daily Habits checklist!`;
      appendChatMessage(
        'bot',
        `<p>🌿 Added <strong>${validHabits.length} habit${validHabits.length > 1 ? 's' : ''}</strong> to your Daily Habits checklist!</p>`,
        habitNoticeText,
        { structuredNotice: { kind: 'habits_created', count: validHabits.length } }
      );

      const habitsCard = document.getElementById('habitsCard');
      if (habitsCard) {
        habitsCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    } catch (err) {
      console.error('Error saving AI habits:', err);
      if (isSameUserSession(sessionEpoch, userId)) {
        showToast('Error saving habits', 'error');
      }
    } finally {
      isSavingHabits = false;
      if (dom.confirmAiHabitSaveBtn) {
        dom.confirmAiHabitSaveBtn.disabled = false;
        dom.confirmAiHabitSaveBtn.textContent = 'Add to Habits';
      }
    }
  }



  let currentPreviewJourneyPlan = null;

  let isSavingJourney = false;



  function isJourneyIntent(prompt, history = []) {

    if (!prompt) return false;

    const p = prompt.trim().toLowerCase();

    if (isNonGenerationConversationalIntent(p)) {
      return false;
    }

    if (isSimpleGreetingOrAck(p)) {
      return false;
    }



    // Explicit requests with journey/steps

    if (/\b(create|make|build|plan|generate|start|design|set\s*up|new|add|turn|convert)\b.*\bjourney\b/i.test(p)) {

      return true;

    }

    if (/\bjourney\b.*\b(for|about|to|with|of|on)\b/i.test(p)) {

      return true;

    }

    if (/\b(development|learning|study|exam|fitness|project|portfolio)\s+journey\b/i.test(p)) {

      return true;

    }

    if (/\b(journey)\s+with\s+\d+\s+steps\b/i.test(p)) {

      return true;

    }

    // "Break down my goal"

    if (/^break\s+down\s+(my|a|this)?\s*goal/i.test(p)) {

      return true;

    }

    if (/\b(turn|convert|make)\b.{0,30}\b(this|my\s+goal|that|it|plan|schedule|steps)\b.{0,20}\b(?:into\s+)?(?:a\s+)?journey\b/i.test(p)) {

      return true;

    }



    // Multi-turn contextual journey routing
    const explicitHabitRequest = /\b(habit|habits|morning\s+routine|evening\s+routine|daily\s+routine)\b/i.test(p);
    if (!explicitHabitRequest && Array.isArray(history) && history.length > 0) {
      const ctx = getAiConversationIntentContext(history);

      if (ctx.pendingClarification === 'journey' && p.length <= 200 && !/\?$/.test(p)) {
        return true;
      }

      if (ctx.pendingOffer === 'journey' && isAffirmativeActionConfirmation(p)) {
        return true;
      }

      if (ctx.latestDomain === 'journey' &&
          (isContextualSelectionOrAddPhrase(p) || /\bgive\s+me\s+(?:the\s+)?add\s+(?:option|options|button|buttons|cards?)\b/i.test(p))) {
        return true;
      }
    }

    return false;

  }



  function renderStructuredJourneyPlanHtml(planId, data) {
    const safePlanId = escapeHtml(planId);
    let stepsHtml = '';
    let savedCount = 0;

    data.steps.forEach((step, idx) => {
      const isSaved = isAiJourneyStepSavedInDashboard(data, step);
      step.selected = isSaved;
      if (isSaved) savedCount++;
      stepsHtml += `
        <div class="ai-journey-step-row${isSaved ? ' selected' : ''}" data-plan-id="${safePlanId}" data-step-idx="${idx}">
          <span class="ai-journey-step-num">${idx + 1}</span>
          <div class="ai-journey-step-content">
            <span class="ai-journey-step-title">${escapeHtml(step.title)}</span>
            ${step.description ? `<span class="ai-journey-step-desc">${escapeHtml(step.description)}</span>` : ''}
          </div>
          <button type="button" class="ai-journey-step-add-btn${isSaved ? ' added' : ''}" data-plan-id="${safePlanId}" data-step-idx="${idx}" ${isSaved ? 'disabled aria-disabled="true"' : 'aria-disabled="false"'}>
            ${isSaved ? 'Added ✓' : '+ Add'}
          </button>
        </div>
      `;
    });

    const allSaved = data.steps.length > 0 && savedCount === data.steps.length;

    return `
      <div class="ai-journey-plan" data-plan-id="${safePlanId}">
        <div class="ai-journey-plan-header">
          <div class="ai-journey-plan-tag">✨ Proposed Journey</div>
          <h4 class="ai-journey-plan-title">${escapeHtml(data.title)}</h4>
          <p class="ai-journey-plan-subtitle">${data.steps.length} actionable steps ready to climb the floating islands</p>
        </div>
        <div class="ai-journey-steps-list">
          ${stepsHtml}
        </div>
        <div class="ai-journey-actions-bar">
          <button type="button" class="ai-journey-add-all-btn" data-plan-id="${safePlanId}" ${allSaved ? 'disabled' : ''}>
            ${allSaved ? 'All Added ✓' : '+ Add All as Journey'}
          </button>
          <button type="button" class="ai-journey-review-draft-btn" data-plan-id="${safePlanId}" style="display: none;">
            Review & Create Journey (0) &rarr;
          </button>
        </div>
      </div>
    `;
  }



  function openAiJourneyPreviewModal(suggestedTitle, steps, options = {}) {

    if (!dom.aiJourneyPreviewModal) return;

    const existingJourneyId = options && options.existingJourneyId ? options.existingJourneyId : null;

    currentPreviewJourneyPlan = {

      title: suggestedTitle || 'New Journey',

      steps: steps ? JSON.parse(JSON.stringify(steps)) : [],

      sourcePlanId: options && options.sourcePlanId ? options.sourcePlanId : null,

      existingJourneyId

    };



    if (dom.aiJourneyPreviewTitle) {

      dom.aiJourneyPreviewTitle.value = currentPreviewJourneyPlan.title;

    }



    if (dom.confirmAiJourneySaveBtn) {

      const hasExistingTarget = Boolean(

        existingJourneyId && Array.isArray(state.journeys) && state.journeys.some(j => j && j.id === existingJourneyId)

      );

      dom.confirmAiJourneySaveBtn.textContent = hasExistingTarget ? 'Add to Journey' : 'Create Journey';

    }



    renderAiJourneyPreviewSteps();



    dom.aiJourneyPreviewModal.classList.add('show');

    dom.aiJourneyPreviewModal.setAttribute('aria-hidden', 'false');

    if (dom.aiJourneyPreviewTitle) {

      dom.aiJourneyPreviewTitle.focus();

      dom.aiJourneyPreviewTitle.select();

    }

  }



  function closeAiJourneyPreviewModal() {

    if (dom.aiJourneyPreviewModal) {

      dom.aiJourneyPreviewModal.classList.remove('show');

      dom.aiJourneyPreviewModal.setAttribute('aria-hidden', 'true');

    }

  }



  function renderAiJourneyPreviewSteps() {

    if (!dom.aiJourneyPreviewStepsList || !currentPreviewJourneyPlan) return;

    dom.aiJourneyPreviewStepsList.innerHTML = '';

    const steps = currentPreviewJourneyPlan.steps || [];



    if (dom.aiJourneyPreviewStepCount) {

      dom.aiJourneyPreviewStepCount.textContent = steps.length;

    }



    if (steps.length === 0) {

      dom.aiJourneyPreviewStepsList.innerHTML = '<p style="margin: 8px; font-size: 0.8rem; color: #8C9BAE; font-style: italic;">No steps in this journey yet. Click "Add Another Step" below.</p>';

      return;

    }



    steps.forEach((step, idx) => {

      const row = document.createElement('div');

      row.className = 'ai-preview-step-row';

      row.dataset.idx = idx;

      if (step && Number.isFinite(step.sourcePlanIdx)) {

        row.dataset.sourcePlanIdx = String(step.sourcePlanIdx);

      }

      row.innerHTML = `

        <span class="ai-preview-step-num">${idx + 1}</span>

        <input type="text" class="ai-preview-step-input" value="${escapeHtml(step.title)}" placeholder="Step title" required>

        <button type="button" class="ai-preview-step-remove-btn" title="Remove step" aria-label="Remove step">&times;</button>

      `;

      dom.aiJourneyPreviewStepsList.appendChild(row);

    });



    refreshIcons();

  }



  async function saveConfirmedAiJourney() {
    if (isSavingJourney) return;
    if (!currentPreviewJourneyPlan) return;

    const titleInput = dom.aiJourneyPreviewTitle;
    const title = titleInput ? titleInput.value.trim() : 'New Journey';
    if (!title) {
      showToast('Please enter a journey title', 'warning');
      return;
    }

    const stepRows = dom.aiJourneyPreviewStepsList.querySelectorAll('.ai-preview-step-row');
    const validStepEntries = [];
    stepRows.forEach(row => {
      const input = row.querySelector('.ai-preview-step-input');
      const val = input ? input.value.trim() : '';
      if (val) {
        const parsedIdx = row.dataset.sourcePlanIdx !== undefined ? parseInt(row.dataset.sourcePlanIdx, 10) : NaN;
        validStepEntries.push({
          title: val,
          stepIdx: Number.isFinite(parsedIdx) ? parsedIdx : null
        });
      }
    });
    const validSteps = validStepEntries.map(s => s.title);

    if (validSteps.length === 0) {
      showToast('Please include at least one step for the journey', 'warning');
      return;
    }

    if (!ensureCloudReadyForMutation()) return;

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const sourcePlan = (currentPreviewJourneyPlan.sourcePlanId && state.aiGeneratedPlans)
      ? state.aiGeneratedPlans[currentPreviewJourneyPlan.sourcePlanId]
      : null;
    let targetExistingJourney = null;
    if (currentPreviewJourneyPlan.existingJourneyId && Array.isArray(state.journeys)) {
      targetExistingJourney = state.journeys.find(j => j && j.id === currentPreviewJourneyPlan.existingJourneyId) || null;
    }
    if (!targetExistingJourney && sourcePlan) {
      targetExistingJourney = findSavedJourneyForAiPlan(sourcePlan);
    }

    isSavingJourney = true;
    if (dom.confirmAiJourneySaveBtn) {
      dom.confirmAiJourneySaveBtn.disabled = true;
      dom.confirmAiJourneySaveBtn.textContent = targetExistingJourney ? 'Adding...' : 'Creating...';
    }

    try {
      if (targetExistingJourney) {
        const addedRes = addAiStepsToExistingJourney(
          targetExistingJourney,
          validStepEntries,
          { sourcePlan, activateJourney: true }
        );
        if (!addedRes || !addedRes.tasks || addedRes.tasks.length === 0) return;

        const outcome = addedRes.persistPromise ? await addedRes.persistPromise : { ok: false };
        if (!isSameUserSession(sessionEpoch, userId)) return;
        if (!outcome || !outcome.ok) return;

        if (sourcePlan) {
          sourcePlan.createdJourneyId = targetExistingJourney.id;
        }
        closeAiJourneyPreviewModal();
        reconcileAiPlanAddedStates();

        const activeClause = outcome.activeSettingSaved === false
          ? ''
          : ' It is now loaded as your active journey.';
        const addedNoticeText = `🚀 Added ${validSteps.length} step${validSteps.length === 1 ? '' : 's'} to your journey: ${targetExistingJourney.title}!${activeClause}`;
        appendChatMessage(
          'bot',
          `<p>🚀 Added <strong>${validSteps.length} step${validSteps.length === 1 ? '' : 's'}</strong> to your journey: <strong>${escapeHtml(targetExistingJourney.title)}</strong>!${activeClause}</p>`,
          addedNoticeText,
          {
            structuredNotice: {
              kind: 'journey_created',
              journeyTitle: targetExistingJourney.title,
              stepCount: validSteps.length,
              isActive: outcome.activeSettingSaved !== false
            }
          }
        );

        const journeysContainer = document.getElementById('journeysList');
        if (journeysContainer) {
          journeysContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        return;
      }

      const created = createJourneyWithSteps(title, validSteps);
      if (!created || !created.journey) return;

      const outcome = created.persistPromise ? await created.persistPromise : { ok: false };
      if (!isSameUserSession(sessionEpoch, userId)) return;

      if (!outcome || !outcome.ok) {
        if (outcome && outcome.partialSaved) {
          closeAiJourneyPreviewModal();
      reconcileAiPlanAddedStates();
        }
        return;
      }

      if (sourcePlan) {
        sourcePlan.createdJourneyId = created.journey.id;
      }
      closeAiJourneyPreviewModal();
      reconcileAiPlanAddedStates();

      const activeClause = outcome.activeSettingSaved === false
        ? ''
        : ' It is now loaded as your active journey.';
      const journeyNoticeText = `🚀 Created your new journey: ${created.journey.title} with ${validSteps.length} actionable steps!${activeClause}`;
      appendChatMessage(
        'bot',
        `<p>🚀 Created your new journey: <strong>${escapeHtml(created.journey.title)}</strong> with <strong>${validSteps.length} actionable steps</strong>!${activeClause}</p>`,
        journeyNoticeText,
        {
          structuredNotice: {
            kind: 'journey_created',
            journeyTitle: created.journey.title,
            stepCount: validSteps.length,
            isActive: outcome.activeSettingSaved !== false
          }
        }
      );

      const journeysContainer = document.getElementById('journeysList');
      if (journeysContainer) {
        journeysContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    } catch (err) {
      console.error('Error saving AI journey:', err);
      if (isSameUserSession(sessionEpoch, userId)) {
        showToast('Error creating journey', 'error');
      }
    } finally {
      isSavingJourney = false;
      if (dom.confirmAiJourneySaveBtn) {
        dom.confirmAiJourneySaveBtn.disabled = false;
        dom.confirmAiJourneySaveBtn.textContent = 'Create Journey';
      }
    }
  }



  function syncPersonalizedAiToggles() {
    const enabled = !!(state && state.aiPersonalizationEnabled);
    ['dropdownPersonalizedAiToggle', 'modalPersonalizedAiToggle'].forEach(elId => {
      const el = document.getElementById(elId);
      if (el) {
        el.checked = enabled;
        el.setAttribute('aria-checked', enabled ? 'true' : 'false');
      }
    });
  }

  function setPersonalizedAiEnabled(enabled) {
    if (!ensureCloudReadyForMutation()) {
      syncPersonalizedAiToggles();
      return false;
    }

    const userId = window.__wayloActiveUserId;
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    const prevEnabled = Boolean(state.aiPersonalizationEnabled);
    const nextEnabled = !!enabled;
    const myPrefSeq = ++aiPersonalizationVersion;

    state.aiPersonalizationEnabled = nextEnabled;
    syncPersonalizedAiToggles();

    const applyRevert = () => {
      if (!isSameUserSession(sessionEpoch, userId)) return;
      if (aiPersonalizationVersion !== myPrefSeq) return;
      state.aiPersonalizationEnabled = prevEnabled;
      syncPersonalizedAiToggles();
    };

    enqueueCloudWrite(sessionEpoch, userId, async () => {
      const dbCtx = await getAuthenticatedDbContext(sessionEpoch, userId);
      if (!dbCtx.ok) {
        if (dbCtx.reason !== 'session_changed' && isSameUserSession(sessionEpoch, userId)) {
          applyRevert();
          handleUnavailableWriteContext(dbCtx, sessionEpoch, userId, 'Could not save AI personalization setting. Changes reverted.');
        }
        return { ok: false };
      }

      const { data, error } = await persistUserSettingsPatch(
        dbCtx.client,
        userId,
        { ai_personalization_enabled: nextEnabled },
        'user_id, ai_personalization_enabled'
      );

      if ((error || !data) && isSameUserSession(sessionEpoch, userId)) {
        console.warn('AI personalization update failed:', error ? error.message : 'Zero rows updated');
        applyRevert();
        showToast('Could not save AI personalization setting. Changes reverted.', 'error');
        return { ok: false };
      }
      return { ok: true };
    });

    return true;
  }

  function isPersonalizedAiEnabled() {
    return !!(state && state.aiPersonalizationEnabled === true);
  }

  function selectDashboardContextScope(promptText, recentHistory = []) {
    if (!isPersonalizedAiEnabled() || !promptText) {
      return { include: false, scopes: [] };
    }
    const p = promptText.trim().toLowerCase();
    // Never automatically attach dashboard records to pure greetings, crisis, or listen-only messages
    if (/^(?:hi|hello|hey|yo|hiya|good\s+(?:morning|afternoon|evening)|thanks?|thank\s+you|ok|okay|cool|got\s+it)[\s!.,?]*$/i.test(p)) {
      return { include: false, scopes: [] };
    }
    if (/\b(suicid|self[- ]?harm|hurt\s+myself|kill\s+myself|end\s+(my\s+life|it\s+all)|not\s+safe\s+with\s+myself|don'?t\s+feel\s+safe|unsafe\s+with\s+myself)\b/i.test(p)) {
      return { include: false, scopes: [] };
    }
    if (/\b(just\s+want\s+(someone\s+to\s+listen|to\s+talk|to\s+vent)|don'?t\s+want\s+advice)\b/i.test(p)) {
      return { include: false, scopes: [] };
    }

    const scopes = [];
    const wantsTasks = /\b(task|tasks|to[- ]?do|todo|overdue|deadline|deadlines|due|priorit(?:y|ize|ies)|backlog|tasks?\s+completed|completed\s+today)\b/i.test(p);
    const wantsJourneys = /\b(journey|journeys|milestone|remaining\s+steps|finish\s+my\s+current|current\s+step)\b/i.test(p);
    const wantsHabits = /\b(habit|habits|routine|routines|streak|streaks|consistent|consistency|pending\s+habits?)\b/i.test(p);
    const wantsFocus = /\b(focus|timer|pomodoro|deep\s*work|focus\s+time|focus\s+session|focus\s+duration|recorded\s+this\s+week)\b/i.test(p);
    const wantsWeekly = /\b(week|weekly|yesterday|accomplish|did\s+i|daily\s+activity)\b/i.test(p);
    const wantsDayPlanning = /\b(prioritize\s+today|what\s+should\s+i\s+(?:focus\s+on|do|work\s+on)\s+today|help\s+me\s+finish\s+my\s+current)\b/i.test(p);
    const wantsProgress = /\b(progress|dashboard|stats|statistics|completed\s+so\s+far|finished\s+today|anything\s+left)\b/i.test(p);

    let wantsRecentFollowup = false;
    if (/^(?:and\s+now\??|what\s+about\s+now\??|how\s+about\s+now\??|check\s+again\b.*|refresh\b.*|did\s+(?:it|that)\s+update\??|update\s+me\??)$/i.test(p)) {
      const histSlice = Array.isArray(recentHistory) ? recentHistory.slice(-4) : [];
      wantsRecentFollowup = histSlice.some(item =>
        item && item.content && /\b(task|tasks|habit|habits|journey|journeys|focus|completed|pending|progress|dashboard)\b/i.test(item.content)
      );
    }

    const hasExplicitDashboardSignal = wantsTasks || wantsJourneys || wantsHabits || wantsFocus || wantsWeekly || wantsDayPlanning || wantsProgress || wantsRecentFollowup;
    if (!hasExplicitDashboardSignal) {
      return { include: false, scopes: [] };
    }

    if (wantsTasks || wantsDayPlanning || wantsProgress || wantsRecentFollowup) scopes.push('tasks');
    if (wantsJourneys || wantsDayPlanning || wantsProgress || wantsRecentFollowup) scopes.push('journeys');
    if (wantsHabits || wantsDayPlanning || wantsProgress || wantsRecentFollowup) scopes.push('habits');
    if (wantsFocus || wantsProgress || wantsRecentFollowup) scopes.push('focus');
    if (wantsWeekly) scopes.push('weekly');

    return { include: scopes.length > 0, scopes: Array.from(new Set(scopes)) };
  }

  function buildRelevantDashboardContext(promptText, recentHistory = []) {
    if (!isPersonalizedAiEnabled()) return null;
    const selection = selectDashboardContextScope(promptText, recentHistory);
    if (!selection.include) return null;

    const now = new Date();
    const todayStr = DateUtils.getLocalDateString(now);
    const yesterdayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const yesterdayStr = DateUtils.getLocalDateString(yesterdayDate);
    const allTasks = Array.isArray(state.tasks) ? state.tasks : [];
    const allJourneys = Array.isArray(state.journeys) ? state.journeys : [];
    const allHabits = Array.isArray(state.habits) ? state.habits : [];
    const analytics = state.analytics || {};
    const focusSessions = Array.isArray(analytics.focusSessions) ? analytics.focusSessions : [];
    const taskCompletions = Array.isArray(analytics.taskCompletions) ? analytics.taskCompletions : [];

    // Compute oldest recorded date across history without scanning sensitive fields
    const recordedDates = [];
    focusSessions.forEach(fs => { if (fs && fs.date) recordedDates.push(String(fs.date).slice(0, 10)); });
    taskCompletions.forEach(tc => { if (tc && tc.date) recordedDates.push(String(tc.date).slice(0, 10)); });
    allHabits.forEach(h => {
      if (h && Array.isArray(h.completionHistory)) {
        h.completionHistory.forEach(d => { if (d) recordedDates.push(String(d).slice(0, 10)); });
      }
    });
    recordedDates.sort();

    const snapshot = {
      local_date: todayStr,
      requested_scopes: selection.scopes,
      availability: {
        has_tasks: allTasks.length > 0,
        has_journeys: allJourneys.length > 0,
        has_habits: allHabits.length > 0,
        has_focus_history: focusSessions.length > 0,
        has_task_completion_history: taskCompletions.length > 0,
        oldest_recorded_date: recordedDates.length > 0 ? recordedDates[0] : null
      }
    };

    if (selection.scopes.includes('tasks')) {
      const todayDetails = AnalyticsService.getDailyDetails(todayStr);
      const completedMap = new Map();
      todayDetails.tasks.forEach(tc => {
        const k = tc.id || tc.title;
        if (k) completedMap.set(k, String(tc.title || 'Untitled Task').slice(0, 200));
      });
      allTasks.forEach(t => {
        if (t && t.completed && t.completedAt && String(t.completedAt).startsWith(todayStr)) {
          const k = t.id || t.title;
          if (k && !completedMap.has(k)) completedMap.set(k, String(t.title || 'Untitled Task').slice(0, 200));
        }
      });

      const pendingQuick = allTasks
        .filter(t => t && !t.completed && !t.journeyId)
        .map(t => {
          const dlInfo = t.deadline ? getDeadlineInfo(t.deadline, false) : null;
          const durVal = typeof t.durationMinutes === 'number' ? t.durationMinutes : (typeof t.duration === 'number' ? t.duration : null);
          return {
            title: String(t.title || 'Untitled Task').slice(0, 200),
            priority: normalizePriority(t.priority),
            deadline: t.deadline ? String(t.deadline).slice(0, 32) : null,
            time: t.time ? String(t.time).slice(0, 40) : null,
            duration_minutes: durVal !== null && durVal >= 0 ? Math.round(durVal) : null,
            overdue: !!(dlInfo && dlInfo.type === 'overdue'),
            deadline_status: dlInfo ? String(dlInfo.label).slice(0, 60) : null,
            completed: false
          };
        });

      const completedTitles = Array.from(completedMap.values());
      snapshot.tasks = {
        pending_quick_tasks: pendingQuick.slice(0, 25),
        completed_today_count: completedTitles.length,
        completed_today_titles: completedTitles.slice(0, 25),
        pending_quick_count: pendingQuick.length,
        overdue_count: pendingQuick.filter(t => t.overdue).length
      };
    }

    if (selection.scopes.includes('journeys')) {
      const activeJ = getActiveJourney();
      const summarizeJourney = (j) => {
        const steps = getJourneyStepsOrdered(j.id, allTasks);
        const total = steps.length;
        const done = steps.filter(s => s.completed).length;
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;
        return { journey: j, steps, total, done, pct };
      };

      const summaries = allJourneys.map(summarizeJourney);
      const activeSummary = activeJ ? summaries.find(s => s.journey.id === activeJ.id) : null;
      snapshot.journeys = {
        active_journey: activeSummary ? {
          title: String(activeSummary.journey.title || 'Untitled Journey').slice(0, 150),
          completion_percent: activeSummary.pct,
          completed_steps_count: activeSummary.done,
          total_steps_count: activeSummary.total,
          completed_steps: activeSummary.steps.filter(s => s.completed).map(s => String(s.title || '').slice(0, 200)).filter(Boolean).slice(0, 30),
          remaining_steps: activeSummary.steps.filter(s => !s.completed).map(s => {
            const dlInfo = s.deadline ? getDeadlineInfo(s.deadline, false) : null;
            return {
              title: String(s.title || 'Untitled Step').slice(0, 200),
              priority: normalizePriority(s.priority),
              deadline: s.deadline ? String(s.deadline).slice(0, 32) : null,
              overdue: !!(dlInfo && dlInfo.type === 'overdue'),
              completed: false
            };
          }).slice(0, 30)
        } : null,
        ongoing_journeys: summaries
          .filter(s => s.total === 0 || s.done < s.total)
          .slice(0, 20)
          .map(s => ({
            title: String(s.journey.title || 'Untitled Journey').slice(0, 150),
            completion_percent: s.pct,
            completed_steps_count: s.done,
            total_steps_count: s.total
          })),
        completed_journeys: summaries
          .filter(s => s.total > 0 && s.done === s.total)
          .slice(0, 20)
          .map(s => ({
            title: String(s.journey.title || 'Untitled Journey').slice(0, 150),
            completion_percent: 100,
            completed_steps_count: s.done,
            total_steps_count: s.total
          }))
      };
    }

    if (selection.scopes.includes('habits')) {
      const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const toHabitItem = (h, scheduledToday) => {
        const hist = Array.isArray(h.completionHistory) ? h.completionHistory : [];
        return {
          name: String(h.name || 'Unnamed Habit').slice(0, 200),
          category: String(h.category || 'wellness').slice(0, 50),
          frequency: String(h.frequency || 'daily').slice(0, 30),
          streak_days: getEffectiveHabitStreak(h, now),
          longest_streak_days: typeof calculateLongestStreak === 'function' ? calculateLongestStreak(h) : 0,
          total_logged_days: hist.length,
          completed_today: hist.includes(todayStr),
          scheduled_today: scheduledToday
        };
      };

      const scheduledTodayItems = allHabits.filter(h => h && isHabitScheduledOnDate(h, todayMidnight)).map(h => toHabitItem(h, true));
      const completedTodayItems = scheduledTodayItems.filter(h => h.completed_today);
      const pendingTodayItems = scheduledTodayItems.filter(h => !h.completed_today);
      const otherItems = allHabits.filter(h => h && !isHabitScheduledOnDate(h, todayMidnight)).map(h => toHabitItem(h, false));

      snapshot.habits = {
        scheduled_today_count: scheduledTodayItems.length,
        completed_today_count: completedTodayItems.length,
        pending_today_count: pendingTodayItems.length,
        completed_today: completedTodayItems.slice(0, 30),
        pending_today: pendingTodayItems.slice(0, 30),
        other_habits: otherItems.slice(0, 20)
      };
    }

    if (selection.scopes.includes('focus')) {
      const weekDays = DateUtils.getCurrentWeekDays(now);
      const weekDateSet = new Set(weekDays.map(d => d.dateString));
      const todaySessions = focusSessions.filter(fs => fs && fs.date === todayStr && Number(fs.minutes) > 0);
      const weekSessions = focusSessions.filter(fs => fs && weekDateSet.has(fs.date) && Number(fs.minutes) > 0);
      snapshot.focus = {
        today_minutes: AnalyticsService.getDailyStats(todayStr).focusMinutes,
        week_minutes: weekDays.reduce((acc, d) => acc + AnalyticsService.getDailyStats(d.dateString).focusMinutes, 0),
        today_sessions_count: todaySessions.length,
        week_sessions_count: weekSessions.length,
        has_recorded_sessions: focusSessions.some(fs => fs && Number(fs.minutes) > 0)
      };
    }

    if (selection.scopes.includes('weekly')) {
      const weekDays = DateUtils.getCurrentWeekDays(now);
      const buildDayEntry = (dateStr) => {
        const d = AnalyticsService.getDailyDetails(dateStr);
        const hasRecorded = d.tasks.length > 0 || d.habits.length > 0 || d.focusSessions.length > 0;
        return {
          date: dateStr,
          tasks_completed: d.tasks.length,
          task_titles: d.tasks.map(t => String(t.title || '').slice(0, 200)).filter(Boolean).slice(0, 30),
          focus_minutes: d.focusMinutes,
          habits_completed: d.habits.length,
          habit_names: d.habits.map(h => String(h.name || '').slice(0, 200)).filter(Boolean).slice(0, 30),
          has_recorded_activity: hasRecorded
        };
      };
      const dayEntries = weekDays.map(d => buildDayEntry(d.dateString));
      snapshot.weekly = {
        week_range: `${weekDays[0].dateString} to ${weekDays[6].dateString}`,
        total_tasks_completed: dayEntries.reduce((s, x) => s + x.tasks_completed, 0),
        total_focus_minutes: dayEntries.reduce((s, x) => s + x.focus_minutes, 0),
        total_habits_completed: dayEntries.reduce((s, x) => s + x.habits_completed, 0),
        today: buildDayEntry(todayStr),
        yesterday: buildDayEntry(yesterdayStr),
        days: dayEntries
      };
    }

    return snapshot;
  }

  const AI_REQUEST_TIMEOUT_MS = 45000;  // Single-attempt ceiling (exceeds backend 40s Gemini deadline)
  const AI_COLD_START_TOTAL_TIMEOUT_MS = 75000; // Total budget across bounded cold-start retries
  const AI_COLD_START_RETRY_DELAYS_MS = [1500, 3000, 5000, 8000];
  const AI_COLD_START_HINT_DELAY_MS = 1800;
  const DEFAULT_AI_UNAVAILABLE_TEXT = 'Waylo is temporarily unavailable. Please try again.';
  const DEFAULT_AI_COLD_START_EXHAUSTED_TEXT = 'Waylo AI is still waking up or unreachable right now. Please tap Retry to try again.';
  const aiRateLimitCooldowns = new Map(); // Keyed by `${userId}:${scope}` ('chat'|'journey'|'habits'|'daily'|'global')

  function getAiEndpointScopeFromUrl(endpoint) {
    const raw = String(endpoint || '').toLowerCase();
    if (raw.includes('/api/habits/generate')) return 'habits';
    if (raw.includes('/api/journeys/generate')) return 'journey';
    return 'chat';
  }

  function getAiEndpointScopeForPrompt(promptText, history = []) {
    if (isHabitIntent(promptText, history)) return 'habits';
    if (isJourneyIntent(promptText, history)) return 'journey';
    return 'chat';
  }

  function parseRetryAfterSeconds(res) {
    if (!res || !res.headers || typeof res.headers.get !== 'function') return 30;
    const raw = String(res.headers.get('Retry-After') || '').trim();
    if (!raw) return 30;
    if (/^\d+$/.test(raw)) {
      return Math.max(1, Math.min(86400, parseInt(raw, 10)));
    }
    const parsedDateMs = Date.parse(raw);
    if (Number.isFinite(parsedDateMs)) {
      return Math.max(1, Math.min(86400, Math.ceil((parsedDateMs - Date.now()) / 1000)));
    }
    return 30;
  }

  function formatFriendlyAiRateLimitMessage(retryAfterSec, serverDetail = null) {
    if (
      typeof serverDetail === 'string' &&
      serverDetail.trim() &&
      serverDetail.length <= 200 &&
      !/\b(traceback|exception|api[_\s-]?key|service_role|jwt|bearer|token)\b/i.test(serverDetail)
    ) {
      return serverDetail.trim();
    }
    const secs = Math.max(1, Math.round(Number(retryAfterSec) || 30));
    if (secs < 60) {
      return `You've reached the AI request limit. Please wait ${secs} second${secs === 1 ? '' : 's'} and try again.`;
    }
    const mins = Math.max(1, Math.ceil(secs / 60));
    return `You've reached the AI request limit. Please try again in about ${mins} minute${mins === 1 ? '' : 's'}.`;
  }

  function getActiveAiRateLimitCooldown(userId, endpointScope) {
    const cleanUid = typeof userId === 'string' ? userId.trim() : '';
    if (!cleanUid) return null;
    const now = Date.now();
    const scopesToCheck = ['global', 'daily', endpointScope || 'chat'];
    let blocking = null;
    for (const sc of scopesToCheck) {
      const key = `${cleanUid}:${sc}`;
      const entry = aiRateLimitCooldowns.get(key);
      if (!entry) continue;
      if (now >= entry.untilMs) {
        aiRateLimitCooldowns.delete(key);
        continue;
      }
      if (!blocking || entry.untilMs > blocking.untilMs) {
        blocking = entry;
      }
    }
    if (!blocking) return null;
    const remainingSec = Math.max(1, Math.ceil((blocking.untilMs - now) / 1000));
    return {
      active: true,
      remainingSec,
      message: formatFriendlyAiRateLimitMessage(remainingSec, null)
    };
  }

  function recordAiRateLimitCooldown(userId, endpointScope, retryAfterSec, message) {
    const cleanUid = typeof userId === 'string' ? userId.trim() : '';
    if (!cleanUid) return;
    const lowerMsg = String(message || '').toLowerCase();
    let targetScope = endpointScope || 'chat';
    if (lowerMsg.includes('daily ai limit')) {
      targetScope = 'daily';
    } else if (lowerMsg.includes('high demand')) {
      targetScope = 'global';
    }
    const secs = Math.max(1, Math.min(86400, Math.round(Number(retryAfterSec) || 30)));
    aiRateLimitCooldowns.set(`${cleanUid}:${targetScope}`, {
      untilMs: Date.now() + secs * 1000,
      message: String(message || '')
    });
  }

  function buildAiErrorRowHtml(retryRequestId, errorText) {
    const safeText = escapeHtml(errorText || DEFAULT_AI_UNAVAILABLE_TEXT);
    const safeRetryId = escapeHtml(retryRequestId);
    return (
      `<div class="ai-error-row ai-error-text" data-retry-id="${safeRetryId}">` +
        `<span class="ai-error-msg">${safeText}</span>` +
        `<button type="button" class="ai-retry-btn" data-retry-id="${safeRetryId}" aria-label="Retry failed message">Retry</button>` +
      `</div>`
    );
  }

  function createAiErrorMessage(convId, failedPrompt, failedUserMsgId, errorText) {
    const retryRequestId = 'retry-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    const cleanErrText = errorText || DEFAULT_AI_UNAVAILABLE_TEXT;
    return {
      sender: 'bot',
      isError: true,
      retryRequestId,
      convId,
      failedPrompt,
      failedUserMsgId,
      html: buildAiErrorRowHtml(retryRequestId, cleanErrText),
      text: cleanErrText,
      timestamp: Date.now()
    };
  }

  function replaceTypingSlotInConversation(targetConv, typingId, finalMsg) {
    if (!targetConv || !Array.isArray(targetConv.messages)) return;
    const idx = targetConv.messages.findIndex(m => m && m.typingId === typingId);
    if (idx !== -1) {
      targetConv.messages.splice(idx, 1, finalMsg);
    } else {
      targetConv.messages.push(finalMsg);
    }
  }

  async function fetchAiJsonWithTimeout(endpoint, payload, timeoutMs = AI_REQUEST_TIMEOUT_MS, requestMeta = {}) {
    const expectedEpoch = requestMeta && requestMeta.sessionEpoch !== undefined
      ? requestMeta.sessionEpoch
      : (window.__wayloSessionEpoch || 0);
    const expectedUserId = requestMeta && requestMeta.userId !== undefined
      ? requestMeta.userId
      : window.__wayloActiveUserId;

    const isSameActiveSession = () => (
      (window.__wayloSessionEpoch || 0) === expectedEpoch &&
      window.__wayloActiveUserId === expectedUserId &&
      Boolean(expectedUserId)
    );

    const makeAbortFlagError = (flagName, message) => {
      const e = new Error(message || DEFAULT_AI_UNAVAILABLE_TEXT);
      e.userMessage = message || DEFAULT_AI_UNAVAILABLE_TEXT;
      e[flagName] = true;
      return e;
    };

    const getToken = async (forceRefresh = false) => {
      if (!window.WayloAuth || typeof window.WayloAuth.getAccessToken !== 'function') {
        return null;
      }
      return window.WayloAuth.getAccessToken({ forceRefresh });
    };

    const triggerExpiredSessionRedirect = async () => {
      if (isSameActiveSession() && window.WayloAuth && typeof window.WayloAuth.handleSessionExpired === 'function') {
        await window.WayloAuth.handleSessionExpired('Your session has expired. Please sign in again.');
      }
    };

    const waitMs = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));

    const sendWithToken = async (token, attemptTimeoutMs) => {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      let timerId = null;
      let timedOut = false;
      if (controller) {
        timerId = setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, Math.max(1000, attemptTimeoutMs));
      }
      try {
        const fetchOpts = {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        };
        if (controller) fetchOpts.signal = controller.signal;
        return await fetch(endpoint, fetchOpts);
      } catch (fetchErr) {
        if (timedOut || (fetchErr && fetchErr.name === 'AbortError')) {
          const timeoutErr = new Error('AI request timed out while connecting to the server.');
          timeoutErr.isColdStartTimeout = true;
          throw timeoutErr;
        }
        throw fetchErr;
      } finally {
        if (timerId !== null) clearTimeout(timerId);
      }
    };

    if (!isSameActiveSession()) {
      throw makeAbortFlagError('isSessionChanged');
    }

    const endpointScope = getAiEndpointScopeFromUrl(endpoint);
    const activeCooldown = getActiveAiRateLimitCooldown(expectedUserId, endpointScope);
    if (activeCooldown) {
      showToast(activeCooldown.message, 'warning');
      const err = new Error(activeCooldown.message);
      err.userMessage = activeCooldown.message;
      err.isRateLimited = true;
      err.statusCode = 429;
      err.retryAfterSeconds = activeCooldown.remainingSec;
      throw err;
    }

    const retryDelaysMs = Array.isArray(requestMeta && requestMeta.retryDelaysMs)
      ? requestMeta.retryDelaysMs
      : AI_COLD_START_RETRY_DELAYS_MS;
    const maxTotalMs = (requestMeta && Number.isFinite(requestMeta.maxTotalMs))
      ? Math.max(500, Number(requestMeta.maxTotalMs))
      : AI_COLD_START_TOTAL_TIMEOUT_MS;
    const onColdStartStatus = (requestMeta && typeof requestMeta.onColdStartStatus === 'function')
      ? requestMeta.onColdStartStatus
      : null;
    const maxAttempts = retryDelaysMs.length + 1;

    const startMs = Date.now();
    let accessToken = await getToken(false);
    if (!isSameActiveSession()) {
      throw makeAbortFlagError('isSessionChanged');
    }

    if (!accessToken) {
      await triggerExpiredSessionRedirect();
      throw makeAbortFlagError('isAuthExpired', 'Please sign in to continue.');
    }

    for (let attemptIdx = 0; attemptIdx < maxAttempts; attemptIdx++) {
      if (!isSameActiveSession()) {
        throw makeAbortFlagError('isSessionChanged');
      }

      const elapsed = Date.now() - startMs;
      const remainingTotalMs = maxTotalMs - elapsed;
      if (attemptIdx > 0 && remainingTotalMs <= 0) {
        break;
      }

      const attemptBudgetMs = attemptIdx === 0
        ? Math.min(Math.max(1000, timeoutMs), Math.max(1000, maxTotalMs))
        : Math.min(Math.max(1000, timeoutMs), Math.max(1000, remainingTotalMs));

      if (attemptIdx > 0 && onColdStartStatus) {
        onColdStartStatus(`Waking up Waylo AI... (reconnecting ${attemptIdx + 1}/${maxAttempts})`);
      }

      try {
        let res = await sendWithToken(accessToken, attemptBudgetMs);
        if (!isSameActiveSession()) {
          throw makeAbortFlagError('isSessionChanged');
        }

        if (res.status === 401) {
          const refreshedToken = await getToken(true);
          if (!isSameActiveSession()) {
            throw makeAbortFlagError('isSessionChanged');
          }
          if (refreshedToken) {
            accessToken = refreshedToken;
            const elapsedBeforeRetry = Date.now() - startMs;
            const remainingMs = Math.max(8000, maxTotalMs - elapsedBeforeRetry);
            res = await sendWithToken(refreshedToken, Math.min(Math.max(5000, timeoutMs), remainingMs));
            if (!isSameActiveSession()) {
              throw makeAbortFlagError('isSessionChanged');
            }
          }
          if (!refreshedToken || res.status === 401) {
            await triggerExpiredSessionRedirect();
            throw makeAbortFlagError('isAuthExpired', 'Your session has expired. Please sign in again.');
          }
        }

        if (res.ok) {
          return await res.json();
        }

        if (res.status === 429) {
          const retryAfterSec = parseRetryAfterSeconds(res);
          let serverDetail = null;
          try {
            const errBody = await res.json();
            if (errBody && typeof errBody.detail === 'string') {
              serverDetail = errBody.detail;
            }
          } catch (_parseErr) {}
          const rateMsg = formatFriendlyAiRateLimitMessage(retryAfterSec, serverDetail);
          recordAiRateLimitCooldown(expectedUserId, endpointScope, retryAfterSec, rateMsg);
          showToast(rateMsg, 'warning');
          const rateErr = new Error(rateMsg);
          rateErr.userMessage = rateMsg;
          rateErr.isRateLimited = true;
          rateErr.nonRetryable = true;
          rateErr.statusCode = 429;
          rateErr.retryAfterSeconds = retryAfterSec;
          throw rateErr;
        }

        let errBody = null;
        try {
          errBody = await res.json();
        } catch (_parseErr) {
          errBody = null;
        }

        const hasFastApiDetail = Boolean(errBody && typeof errBody.detail === 'string' && errBody.detail.trim());
        const isColdStartHttp = (
          res.status === 408 ||
          res.status === 502 ||
          res.status === 504 ||
          ((res.status === 503 || res.status >= 500) && !hasFastApiDetail)
        );

        if (!isColdStartHttp) {
          let userErr = DEFAULT_AI_UNAVAILABLE_TEXT;
          if (res.status === 400 || res.status === 422) {
            userErr = "Waylo couldn't process that message. Please check it and try again.";
          }
          if (hasFastApiDetail && errBody.detail.trim().length <= 160 && !/\b(traceback|exception|error:|api[_\s-]?key|status\s+\d+)\b/i.test(errBody.detail)) {
            userErr = errBody.detail.trim();
          }
          const err = new Error(userErr);
          err.userMessage = userErr;
          err.nonRetryable = true;
          throw err;
        }
      } catch (err) {
        if (err && (err.isSessionChanged || err.isAuthExpired || err.isRateLimited || err.nonRetryable)) {
          throw err;
        }
      }

      const elapsedAfterAttempt = Date.now() - startMs;
      const remainingAfterAttempt = maxTotalMs - elapsedAfterAttempt;
      if (attemptIdx >= maxAttempts - 1 || remainingAfterAttempt <= 0) {
        break;
      }

      const plannedDelay = Math.max(0, Number(retryDelaysMs[attemptIdx]) || 0);
      const boundedDelay = Math.min(plannedDelay, remainingAfterAttempt);
      if (boundedDelay > 0) {
        if (onColdStartStatus) {
          onColdStartStatus('Waking up Waylo AI... this may take a few seconds.');
        }
        await waitMs(boundedDelay);
      }
    }

    const exhaustedErr = new Error(DEFAULT_AI_COLD_START_EXHAUSTED_TEXT);
    exhaustedErr.userMessage = DEFAULT_AI_COLD_START_EXHAUSTED_TEXT;
    exhaustedErr.isColdStartExhausted = true;
    throw exhaustedErr;
  }

  function executeAiPromptRequest({ convId, resetEpoch, cleanPrompt, userMsgId = null, replaceErrorId = null }) {
    if (!cleanPrompt || !convId || state.isAiLoading) return;
    if (!window.__wayloActiveUserId) return;

    const requestSessionEpoch = window.__wayloSessionEpoch || 0;
    const requestUserId = window.__wayloActiveUserId;

    const targetConv = state.conversations.find(c => c.id === convId);
    if (!targetConv || (targetConv._resetEpoch || 0) !== resetEpoch) return;

    const clean = cleanPrompt.trim();
    if (!clean) return;

    // 1. Capture clean conversation history BEFORE inserting typing state (excluding failed/current user turns)
    const chatHistory = getAiChatHistoryForApi(convId, userMsgId ? { beforeMsgId: userMsgId } : {});

    // 2. Insert or swap typing indicator directly into targetConv
    const typingId = 'typing-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    const thinkingHtml = '<div class="ai-typing-indicator"><span></span><span></span><span></span></div>';
    let replacedMsgId = null;
    let replacedMsgOrder = null;
    if (replaceErrorId) {
      const errSlot = targetConv.messages.find(m => m && m.retryRequestId === replaceErrorId);
      if (errSlot) {
        replacedMsgId = errSlot.msgId || null;
        replacedMsgOrder = Number.isFinite(errSlot.messageOrder) ? errSlot.messageOrder : null;
      }
    }
    const typingMsg = {
      sender: 'bot',
      isTyping: true,
      typingId,
      replacedMsgId,
      replacedMsgOrder,
      html: thinkingHtml,
      text: '...',
      timestamp: Date.now()
    };

    setAiLoading(true);
    if (replaceErrorId) {
      const errIdx = targetConv.messages.findIndex(m => m && m.retryRequestId === replaceErrorId);
      if (errIdx !== -1) {
        targetConv.messages.splice(errIdx, 1, typingMsg);
      } else {
        targetConv.messages.push(typingMsg);
      }
    } else {
      targetConv.messages.push(typingMsg);
    }

    if (state.activeConversationId === convId) {
      state.chatMessages = targetConv.messages;
      renderAiChatbox();
    }

    // 3. Detect structured intent & build payload using CURRENT permission settings
    const isHabit = isHabitIntent(clean, chatHistory);
    const isJourney = !isHabit && isJourneyIntent(clean, chatHistory);
    const permissionEnabled = isPersonalizedAiEnabled();
    const dashboardContext = (permissionEnabled && !isHabit && !isJourney)
      ? buildRelevantDashboardContext(clean, chatHistory)
      : null;

    const buildEndpointUrl = (apiPath) => {
      if (window.WayloConfig && typeof window.WayloConfig.buildApiUrl === 'function') {
        return window.WayloConfig.buildApiUrl(apiPath);
      }
      return null;
    };

    let endpoint = buildEndpointUrl('/api/chat');
    let payload = {
      message: clean,
      history: chatHistory,
      dashboard_permission_enabled: permissionEnabled,
      dashboard_data_attached: Boolean(dashboardContext)
    };
    if (dashboardContext) {
      payload.dashboard_context = dashboardContext;
    }

    if (isHabit) {
      endpoint = buildEndpointUrl('/api/habits/generate');
      const count = resolveRequestedHabitCount(clean, chatHistory);
      payload = { goal: clean, count: count, history: chatHistory };
    } else if (isJourney) {
      endpoint = buildEndpointUrl('/api/journeys/generate');
      payload = { goal: clean, history: chatHistory };
    }

    let requestSettled = false;

    const updateAiTypingStatusUi = (statusText) => {
      if (requestSettled) return;
      if ((window.__wayloSessionEpoch || 0) !== requestSessionEpoch || window.__wayloActiveUserId !== requestUserId) {
        return;
      }
      const latestConv = state.conversations.find(c => c.id === convId);
      if (!latestConv || (latestConv._resetEpoch || 0) !== resetEpoch) return;
      const slot = latestConv.messages.find(m => m && m.typingId === typingId);
      if (!slot || !slot.isTyping) return;

      const cleanStatus = String(statusText || 'Waking up Waylo AI... this may take a few seconds.').trim();
      slot.html = (
        '<div class="ai-cold-start-loading">' +
          '<div class="ai-typing-indicator"><span></span><span></span><span></span></div>' +
          `<span class="ai-cold-start-status">${escapeHtml(cleanStatus)}</span>` +
        '</div>'
      );

      if (state.activeConversationId === convId) {
        [dom.cardAiChatMessages, dom.aiChatMessages].forEach(container => {
          if (!container) return;
          const typingDots = container.querySelector('.ai-typing-indicator');
          const bubble = typingDots ? typingDots.closest('.ai-msg-bubble') : null;
          if (!bubble) return;
          const existingStatus = bubble.querySelector('.ai-cold-start-status');
          if (existingStatus) {
            existingStatus.textContent = cleanStatus;
          } else {
            bubble.innerHTML = slot.html;
          }
        });
      }
    };

    const coldHintTimerId = setTimeout(() => {
      updateAiTypingStatusUi('Waking up Waylo AI... this may take a few seconds.');
    }, AI_COLD_START_HINT_DELAY_MS);

    const allowTestTimingOverride = Boolean(
      window.__WAYLO_AI_RETRY_TEST_CONFIG__ &&
      typeof window.__WAYLO_AI_RETRY_TEST_CONFIG__ === 'object' &&
      (!window.WayloConfig || typeof window.WayloConfig.isProductionBrowserContext !== 'function' || !window.WayloConfig.isProductionBrowserContext())
    );
    const retryOverride = allowTestTimingOverride ? window.__WAYLO_AI_RETRY_TEST_CONFIG__ : {};
    const requestAttemptTimeoutMs = Number.isFinite(retryOverride.attemptTimeoutMs)
      ? Math.max(500, Number(retryOverride.attemptTimeoutMs))
      : AI_REQUEST_TIMEOUT_MS;

    const aiPromise = endpoint
      ? fetchAiJsonWithTimeout(endpoint, payload, requestAttemptTimeoutMs, {
          sessionEpoch: requestSessionEpoch,
          userId: requestUserId,
          retryDelaysMs: retryOverride.retryDelaysMs,
          maxTotalMs: retryOverride.maxTotalMs,
          onColdStartStatus: (statusText) => {
            clearTimeout(coldHintTimerId);
            updateAiTypingStatusUi(statusText);
          }
        })
      : Promise.reject(Object.assign(new Error(DEFAULT_AI_UNAVAILABLE_TEXT), {
          userMessage: 'Waylo AI API endpoint is not configured securely for this environment.'
        }));

    aiPromise
      .then((data) => {
        if (requestSettled) return;
        requestSettled = true;
        if ((window.__wayloSessionEpoch || 0) !== requestSessionEpoch || window.__wayloActiveUserId !== requestUserId) {
          return;
        }
        const latestConv = state.conversations.find(c => c.id === convId);
        if (!latestConv || (latestConv._resetEpoch || 0) !== resetEpoch) return;

        let origUserMsgUpdated = null;
        if (userMsgId) {
          const origUserMsg = latestConv.messages.find(m => m && m.msgId === userMsgId);
          if (origUserMsg && origUserMsg.failed) {
            origUserMsg.failed = false;
            origUserMsg.pendingSync = true;
            origUserMsg.syncFailed = false;
            origUserMsgUpdated = origUserMsg;
          }
        }

        const existingTypingSlot = latestConv.messages.find(m => m && m.typingId === typingId) || typingMsg;
        const botMsgId = (existingTypingSlot && existingTypingSlot.replacedMsgId) ? existingTypingSlot.replacedMsgId : generateUuid();
        const botMsgOrder = (existingTypingSlot && Number.isFinite(existingTypingSlot.replacedMsgOrder))
          ? existingTypingSlot.replacedMsgOrder
          : getNextAiMessageOrder(latestConv);

        let botHtml = '';
        let botText = '';
        let metadata = null;
        let isClarification = false;

        if (isHabit && data && data.unclear && data.clarification_question) {
          botText = data.clarification_question;
          botHtml = formatAiReply(data.clarification_question);
          isClarification = true;
        } else if (isHabit && data && Array.isArray(data.habits) && data.habits.length > 0) {
          const planId = 'ai-habits-' + Date.now();
          const norm = normalizeStructuredHabitPlan(planId, { goal: clean, habits: data.habits });
          state.aiGeneratedHabitPlans[norm.planId] = norm.plan;
          botHtml = renderStructuredHabitPlanHtml(norm.planId, norm.plan.habits, clean);
          botText = `Proposed Habits:\n` + norm.plan.habits.map((h, idx) => `${idx + 1}. ${h.name} (${h.category}, ${h.frequency})`).join('\n');
          metadata = { habitPlanId: norm.planId, habitPlan: norm.plan };
        } else if (isJourney && data && data.unclear && data.clarification_question) {
          botText = data.clarification_question;
          botHtml = formatAiReply(data.clarification_question);
          isClarification = true;
        } else if (isJourney && data && data.title && Array.isArray(data.steps) && data.steps.length > 0) {
          const planId = 'ai-plan-' + Date.now();
          const norm = normalizeStructuredJourneyPlan(planId, data);
          state.aiGeneratedPlans[norm.planId] = norm.plan;
          botHtml = renderStructuredJourneyPlanHtml(norm.planId, norm.plan);
          botText = `Proposed Journey: ${norm.plan.title}\nSteps:\n` + norm.plan.steps.map((s, idx) => `${idx + 1}. ${s.title}${s.description ? ' - ' + s.description : ''}`).join('\n');
          metadata = { planId: norm.planId, journeyPlan: norm.plan };
        } else if (data && typeof data.reply === 'string' && data.reply.trim()) {
          botText = data.reply;
          botHtml = formatAiReply(data.reply);
        } else {
          botText = DEFAULT_AI_UNAVAILABLE_TEXT;
          botHtml = `<p>${escapeHtml(DEFAULT_AI_UNAVAILABLE_TEXT)}</p>`;
        }

        const botMsg = {
          msgId: botMsgId,
          clientMsgId: botMsgId,
          convId: latestConv.id,
          sender: 'bot',
          html: botHtml,
          text: botText,
          unclear: isClarification,
          timestamp: Date.now(),
          messageOrder: botMsgOrder,
          pendingSync: true,
          syncFailed: false
        };
        if (metadata) Object.assign(botMsg, metadata);

        replaceTypingSlotInConversation(latestConv, typingId, botMsg);
        latestConv.updatedAt = Date.now();
        state.conversations.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

        if (state.activeConversationId === convId) {
          state.chatMessages = latestConv.messages;
          renderAiChatbox();
          if (data && data.unclear) {
            if (dom.cardAiChatInput) dom.cardAiChatInput.focus();
            if (dom.aiChatInput) {
              dom.aiChatInput.focus();
              setTimeout(() => {
                if (dom.aiChatModal && dom.aiChatModal.classList.contains('show') && dom.aiChatInput) {
                  dom.aiChatInput.focus();
                }
              }, 50);
            }
          }
        }
        renderMyChatsList();

        if (!deletedAiConversationIds.has(latestConv.id)) {
          if (origUserMsgUpdated) {
            upsertPendingAiMsgQueueItem(requestUserId, latestConv, origUserMsgUpdated, { attempts: 0, nextRetryAt: 0 });
          }
          upsertPendingAiMsgQueueItem(requestUserId, latestConv, botMsg, { attempts: 0, nextRetryAt: 0 });
          enqueueCloudWrite(requestSessionEpoch, requestUserId, async () => {
            if (origUserMsgUpdated) {
              await persistAiMessageToDb(latestConv, origUserMsgUpdated, requestSessionEpoch, requestUserId, { touchConversation: false });
            }
            return persistAiMessageToDb(latestConv, botMsg, requestSessionEpoch, requestUserId, { touchConversation: true });
          });
        }
      })
      .catch((err) => {
        if (requestSettled) return;
        requestSettled = true;
        if ((window.__wayloSessionEpoch || 0) !== requestSessionEpoch || window.__wayloActiveUserId !== requestUserId) {
          return;
        }
        if (err && (err.isSessionChanged || err.isAuthExpired)) {
          removeAiTypingIndicator(convId, typingId);
          return;
        }
        console.warn('Waylo AI request failed:', err && err.userMessage ? err.userMessage : DEFAULT_AI_UNAVAILABLE_TEXT);
        const latestConv = state.conversations.find(c => c.id === convId);
        if (latestConv && (latestConv._resetEpoch || 0) === resetEpoch) {
          let origUserMsgUpdated = null;
          if (userMsgId) {
            const origUserMsg = latestConv.messages.find(m => m && m.msgId === userMsgId);
            if (origUserMsg) {
              origUserMsg.failed = true;
              origUserMsg.pendingSync = true;
              origUserMsg.syncFailed = false;
              origUserMsgUpdated = origUserMsg;
            }
          }
          const existingTypingSlot = latestConv.messages.find(m => m && m.typingId === typingId) || typingMsg;
          const errMsgId = (existingTypingSlot && existingTypingSlot.replacedMsgId) ? existingTypingSlot.replacedMsgId : generateUuid();
          const errMsgOrder = (existingTypingSlot && Number.isFinite(existingTypingSlot.replacedMsgOrder))
            ? existingTypingSlot.replacedMsgOrder
            : getNextAiMessageOrder(latestConv);

          const userErrText = (err && err.userMessage) ? err.userMessage : DEFAULT_AI_UNAVAILABLE_TEXT;
          const errMsg = createAiErrorMessage(convId, clean, userMsgId, userErrText);
          errMsg.msgId = errMsgId;
          errMsg.clientMsgId = errMsgId;
          errMsg.messageOrder = errMsgOrder;
          errMsg.pendingSync = true;
          errMsg.syncFailed = false;

          replaceTypingSlotInConversation(latestConv, typingId, errMsg);
          latestConv.updatedAt = Date.now();

          if (state.activeConversationId === convId) {
            state.chatMessages = latestConv.messages;
            renderAiChatbox();
          }
          renderMyChatsList();

          if (!deletedAiConversationIds.has(latestConv.id)) {
            if (origUserMsgUpdated) {
              upsertPendingAiMsgQueueItem(requestUserId, latestConv, origUserMsgUpdated, { attempts: 0, nextRetryAt: 0 });
            }
            upsertPendingAiMsgQueueItem(requestUserId, latestConv, errMsg, { attempts: 0, nextRetryAt: 0 });
            enqueueCloudWrite(requestSessionEpoch, requestUserId, async () => {
              if (origUserMsgUpdated) {
                await persistAiMessageToDb(latestConv, origUserMsgUpdated, requestSessionEpoch, requestUserId, { touchConversation: false });
              }
              return persistAiMessageToDb(latestConv, errMsg, requestSessionEpoch, requestUserId, { touchConversation: true });
            });
          }
        } else {
          removeAiTypingIndicator(convId, typingId);
        }
      })
      .finally(() => {
        clearTimeout(coldHintTimerId);
        if (replaceErrorId) {
          inFlightAiRetryIds.delete(replaceErrorId);
        }
        if ((window.__wayloSessionEpoch || 0) === requestSessionEpoch && window.__wayloActiveUserId === requestUserId) {
          state.aiRetryingRequestId = null;
          setAiLoading(false);
        }
      });
  }

  function resizeChatTextarea(textarea) {
    if (!textarea) return;
    if (textarea.offsetParent === null) {
      textarea.style.height = '';
      textarea.style.overflowY = 'hidden';
      return;
    }
    textarea.style.height = 'auto';
    const cs = window.getComputedStyle(textarea);
    const fontSize = parseFloat(cs.fontSize) || 14;
    const parsedLineHeight = parseFloat(cs.lineHeight);
    const lineHeight = Number.isFinite(parsedLineHeight) ? parsedLineHeight : (fontSize * 1.45);
    const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
    const minHeight = parseFloat(cs.minHeight) || Math.ceil(lineHeight + padY);
    const maxHeight = Math.ceil(lineHeight * 6 + padY);
    const scrollH = textarea.scrollHeight || minHeight;
    const nextHeight = Math.max(minHeight, Math.min(scrollH, maxHeight));
    textarea.style.height = `${nextHeight}px`;
    textarea.style.overflowY = scrollH > maxHeight + 1 ? 'auto' : 'hidden';
  }

  function syncChatDraftsFrom(sourceTextarea) {
    if (!sourceTextarea) return;
    const val = sourceTextarea.value;
    const sibling = sourceTextarea === dom.cardAiChatInput ? dom.aiChatInput : dom.cardAiChatInput;
    if (sibling && sibling.value !== val) {
      sibling.value = val;
    }
    resizeChatTextarea(sourceTextarea);
    if (sibling && sibling.offsetParent !== null) {
      resizeChatTextarea(sibling);
    }
  }

  function clearAndResetChatInputs() {
    [dom.cardAiChatInput, dom.aiChatInput].forEach(el => {
      if (!el) return;
      el.value = '';
      el.style.height = '';
      el.style.overflowY = 'hidden';
      resizeChatTextarea(el);
    });
  }

  function setupChatTextareaBehavior(textarea, form) {
    if (!textarea) return;
    resizeChatTextarea(textarea);

    textarea.addEventListener('input', () => {
      syncChatDraftsFrom(textarea);
    });

    textarea.addEventListener('paste', () => {
      setTimeout(() => syncChatDraftsFrom(textarea), 0);
    });

    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        if (e.isComposing) return;
        e.preventDefault();
        if (state.isAiLoading || state.aiRetryingRequestId) return;
        if (textarea.value && textarea.value.trim()) {
          if (form && typeof form.requestSubmit === 'function') {
            form.requestSubmit();
          } else if (form) {
            form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
          }
        }
      }
    });
  }

  function retryAiPromptById(retryId) {
    if (!retryId || state.isAiLoading || state.aiRetryingRequestId || inFlightAiRetryIds.has(retryId) || !window.__wayloActiveUserId) return;
    if (!ensureCloudReadyForMutation()) return;
    let foundConv = null;
    let foundErrMsg = null;
    for (const conv of (state.conversations || [])) {
      if (!conv || !Array.isArray(conv.messages)) continue;
      const m = conv.messages.find(item => item && item.retryRequestId === retryId);
      if (m && m.failedPrompt) {
        foundConv = conv;
        foundErrMsg = m;
        break;
      }
    }
    if (!foundConv || !foundErrMsg) return;

    const retryScope = getAiEndpointScopeForPrompt(foundErrMsg.failedPrompt, getAiChatHistoryForApi(foundConv.id));
    const activeCooldown = getActiveAiRateLimitCooldown(window.__wayloActiveUserId, retryScope);
    if (activeCooldown) {
      showToast(activeCooldown.message, 'warning');
      return;
    }

    inFlightAiRetryIds.add(retryId);
    state.aiRetryingRequestId = retryId;
    executeAiPromptRequest({
      convId: foundConv.id,
      resetEpoch: foundConv._resetEpoch || 0,
      cleanPrompt: foundErrMsg.failedPrompt,
      userMsgId: foundErrMsg.failedUserMsgId || null,
      replaceErrorId: retryId
    });
  }

  function handleAiPrompt(promptText, displayText = null) {
    if (!promptText || !promptText.trim()) return;
    if (state.isAiLoading || state.aiRetryingRequestId) return;
    if (!ensureCloudReadyForMutation()) return;

    const clean = promptText.trim();
    const userDisplay = displayText ? displayText : clean;
    let activeConv = getActiveConversation();
    if (!activeConv) {
      activeConv = createNewConversationObj('New Conversation', { persistedInCloud: false });
      if (!Array.isArray(state.conversations)) state.conversations = [];
      state.conversations.unshift(activeConv);
      state.activeConversationId = activeConv.id;
      state.chatMessages = activeConv.messages;
    }

    const requestConvId = activeConv.id;
    const requestResetEpoch = activeConv._resetEpoch || 0;

    // Auto-update conversation title if it is still default
    if (activeConv.title === 'New Conversation' || !activeConv.title) {
      activeConv.title = generateAutoTitle(userDisplay);
      renderCurrentChatTitle();
    }

    // Append user message cleanly with unique UUID before starting async request
    const userMsgId = generateUuid();
    appendChatMessage('user', escapeHtml(userDisplay), userDisplay, {
      msgId: userMsgId,
      clientMsgId: userMsgId,
      failed: false,
      promptText: clean !== userDisplay ? clean : undefined
    });

    executeAiPromptRequest({
      convId: requestConvId,
      resetEpoch: requestResetEpoch,
      cleanPrompt: clean,
      userMsgId: userMsgId,
      replaceErrorId: null
    });
  }



  function generateAiTaskBreakdown(prompt) {



    const lower = prompt.toLowerCase();



    let steps;







    if (lower.includes('exam') || lower.includes('study') || lower.includes('test')) {



      steps = JSON.parse(JSON.stringify(AI_KNOWLEDGE_BASE.exam));



    } else if (lower.includes('code') || lower.includes('project') || lower.includes('build') || lower.includes('app')) {



      steps = JSON.parse(JSON.stringify(AI_KNOWLEDGE_BASE.coding));



    } else {



      // Dynamic intelligent task breakdown



      steps = [



        { title: `Clarify top objectives for "${prompt.slice(0, 32)}"`, category: 'planning', duration: '20 min' },



        { title: 'Draft outline & assemble key resources', category: 'work', duration: '35 min' },



        { title: 'Execute deep work session on core deliverable', category: 'creative', duration: '45 min' },



        { title: 'Review progress & plan next actionable milestone', category: 'planning', duration: '15 min' }



      ];



    }







    const containerId = 'plan-' + Date.now();



    let html = `



      <p>Here is your step-by-step breakdown:</p>



      <div class="ai-steps-container" id="${containerId}">



    `;







    steps.forEach((step, idx) => {



      const catMeta = CATEGORIES[step.category] || CATEGORIES.other;



      html += `



        <div class="ai-step-card" data-idx="${idx}">



          <div class="ai-step-top">



            <input type="text" class="ai-step-title-input" value="${escapeHtml(step.title)}" title="Click to edit task title">



            <button type="button" class="ai-step-dismiss-btn" title="Remove step">×</button>



          </div>



          <div class="ai-step-meta-row">



            <span class="category-badge ${catMeta.className}">${catMeta.name} • ${step.duration}</span>



            <div class="ai-step-actions">



              <button type="button" class="ai-step-import-btn" data-cat="${step.category}" data-dur="${step.duration}">+ Add</button>



            </div>



          </div>



        </div>



      `;



    });







    html += `



        <button type="button" class="ai-bulk-add-btn" id="bulkAddBtn-${containerId}">



          Add All Steps to Today (+${steps.length})



        </button>



      </div>



      <p class="ai-demo-note">⚡ <em>Demo Mode: Each step directly advances your mountain progress.</em></p>



    `;







    appendChatMessage('bot', html);



  }







  function generateAiHabitSuggestions(prompt) {



    const habitsToSuggest = JSON.parse(JSON.stringify(AI_KNOWLEDGE_BASE.habits));



    const containerId = 'habits-sugg-' + Date.now();







    let html = `



      <p>Recommended daily focus habits:</p>



      <div class="ai-steps-container" id="${containerId}">



    `;







    habitsToSuggest.forEach((habit, idx) => {



      const catMeta = CATEGORIES[habit.category] || CATEGORIES.other;



      html += `



        <div class="ai-habit-card" data-idx="${idx}">



          <div class="ai-habit-top">



            <input type="text" class="ai-step-title-input" value="${escapeHtml(habit.name)}" title="Click to edit habit name">



            <button type="button" class="ai-step-dismiss-btn" title="Remove habit">×</button>



          </div>



          <p class="ai-habit-desc">${escapeHtml(habit.desc)}</p>



          <div class="ai-step-meta-row">



            <span class="category-badge ${catMeta.className}">${catMeta.name} • ${habit.frequency}</span>



            <div class="ai-step-actions">



              <button type="button" class="ai-step-import-btn ai-habit-import-btn" data-cat="${habit.category}" data-freq="${habit.frequency}">+ Add Habit</button>



            </div>



          </div>



        </div>



      `;



    });







    html += `



        <button type="button" class="ai-bulk-add-btn" id="bulkHabitsBtn-${containerId}">



          Add All Habits (+${habitsToSuggest.length})



        </button>



      </div>



    `;







    appendChatMessage('bot', html);



  }







  // Delegate clicks inside AI chat container



  function handleSuggestionCardAction(action) {

    if (state.isAiLoading) return;



    if (action === 'plan-journey') {

      const typed = (dom.cardAiChatInput && dom.cardAiChatInput.value.trim()) || (dom.aiChatInput && dom.aiChatInput.value.trim()) || '';

      clearAndResetChatInputs();

      if (typed) {

        handleAiPrompt(`Break down my goal: ${typed}`, `🧭 Plan a Journey: ${typed}`);

      } else {

        handleAiPrompt('Break down my goal', '🧭 Plan a Journey');

      }

      return;

    }



    if (action === 'build-habit') {

      const typed = (dom.cardAiChatInput && dom.cardAiChatInput.value.trim()) || (dom.aiChatInput && dom.aiChatInput.value.trim()) || '';

      clearAndResetChatInputs();

      if (typed) {

        handleAiPrompt(`Suggest daily habits for: ${typed}`, `🌿 Build a Habit: ${typed}`);

      } else {

        handleAiPrompt('Suggest habits', '🌿 Build a Habit');

      }

      return;

    }



    if (action === 'plan-day') {

      clearAndResetChatInputs();

      handleAiPrompt('Help me plan my day and organize my top priorities for maximum focus.');

      return;

    }



    if (action === 'feeling-stuck') {

      clearAndResetChatInputs();

      handleAiPrompt("I'm feeling stuck and overwhelmed right now. Can you help me find one small, manageable starting point?");

      return;

    }

  }



  function setupAiChatDelegation(container) {



    if (!container) return;



    container.addEventListener('click', async (e) => {

      // Manual Retry for Failed AI Message
      const retryBtn = e.target.closest('.ai-retry-btn');
      if (retryBtn) {
        const retryId = retryBtn.dataset.retryId;
        if (retryId) {
          retryAiPromptById(retryId);
        }
        return;
      }

      // Suggestion Cards in Empty State

      const suggCard = e.target.closest('.ai-suggestion-card');

      if (suggCard) {

        const action = suggCard.dataset.aiAction;

        handleSuggestionCardAction(action);

        return;

      }

      // Individual Habit Add (+ Add -> Confirmed DB Persistence -> Added ✓)
      const habitToggleBtn = e.target.closest('.ai-habit-toggle-draft-btn');
      if (habitToggleBtn) {
        const planId = habitToggleBtn.dataset.planId;
        const habitIdx = parseInt(habitToggleBtn.dataset.habitIdx, 10);
        const plan = state.aiGeneratedHabitPlans[planId];
        if (!plan || !plan.habits[habitIdx]) return;

        const habit = plan.habits[habitIdx];
        const flightKey = `${planId}:${habitIdx}`;
        if (inFlightAiHabitAdds.has(flightKey)) return;

        if (isAiHabitSavedInDashboard(habit)) {
          reconcileAiPlanAddedStates();
          showToast('This habit is already in your Daily Habits.', 'info');
          return;
        }

        if (!ensureCloudReadyForMutation()) return;

        const userId = window.__wayloActiveUserId;
        const sessionEpoch = window.__wayloSessionEpoch || 0;
        inFlightAiHabitAdds.add(flightKey);
        reconcileAiPlanAddedStates();

        let confirmed = false;
        try {
          const created = createHabitsBatch([{
            name: habit.name,
            category: normalizeCategory(habit.category || 'wellness'),
            frequency: normalizeHabitFrequency(habit.frequency || 'daily')
          }]);
          if (!created || !created.habits || created.habits.length === 0) {
            showToast('Could not save habit to database. Please try again.', 'error');
            return;
          }

          const outcome = created.persistPromise ? await created.persistPromise : { ok: false };
          if (!isSameUserSession(sessionEpoch, userId)) return;

          if (outcome && outcome.ok && isAiHabitSavedInDashboard(habit)) {
            confirmed = true;
            habit.selected = true;
            evaluateNotifications();
            showToast('Habit added to Daily Habits!', 'success');
          } else {
            habit.selected = false;
          }
        } catch (err) {
          console.error('Error saving individual AI habit:', err);
          habit.selected = false;
          if (isSameUserSession(sessionEpoch, userId)) {
            showToast('Could not save habit to database. Please try again.', 'error');
          }
        } finally {
          inFlightAiHabitAdds.delete(flightKey);
          if (isSameUserSession(sessionEpoch, userId)) {
            if (!confirmed) {
              habit.selected = false;
            }
            reconcileAiPlanAddedStates();
          }
        }
        return;
      }

      // Add All as Habits Button (opens preview confirmation modal for unsaved habits)
      const addAllHabitsBtn = e.target.closest('.ai-habit-add-all-btn');
      if (addAllHabitsBtn) {
        const planId = addAllHabitsBtn.dataset.planId;
        const plan = state.aiGeneratedHabitPlans[planId];
        if (!plan) return;
        const pendingHabits = (plan.habits || []).filter(h => !isAiHabitSavedInDashboard(h));
        if (pendingHabits.length === 0) {
          reconcileAiPlanAddedStates();
          showToast('All habits from this card are already in your Daily Habits.', 'info');
          return;
        }
        openAiHabitPreviewModal(pendingHabits);
        return;
      }

      // Review Draft Habits Button (kept hidden/backward-compatible)
      const reviewDraftHabitsBtn = e.target.closest('.ai-habit-review-draft-btn');
      if (reviewDraftHabitsBtn) {
        const planId = reviewDraftHabitsBtn.dataset.planId;
        const plan = state.aiGeneratedHabitPlans[planId];
        if (!plan) return;
        const pendingHabits = (plan.habits || []).filter(h => !isAiHabitSavedInDashboard(h));
        if (pendingHabits.length === 0) {
          reconcileAiPlanAddedStates();
          showToast('All habits from this card are already in your Daily Habits.', 'info');
          return;
        }
        openAiHabitPreviewModal(pendingHabits);
        return;
      }

      // Individual Journey Step Add (+ Add -> Confirmed DB Persistence -> Added ✓)
      const stepAddBtn = e.target.closest('.ai-journey-step-add-btn');
      if (stepAddBtn) {
        const planId = stepAddBtn.dataset.planId;
        const stepIdx = parseInt(stepAddBtn.dataset.stepIdx, 10);
        const plan = state.aiGeneratedPlans[planId];
        if (!plan || !plan.steps[stepIdx]) return;

        const step = plan.steps[stepIdx];
        const flightKey = `${planId}:${stepIdx}`;
        if (inFlightAiJourneyStepAdds.has(flightKey)) return;

        if (isAiJourneyStepSavedInDashboard(plan, step)) {
          reconcileAiPlanAddedStates();
          showToast('This step is already saved in your Journey.', 'info');
          return;
        }

        if (!ensureCloudReadyForMutation()) return;

        const userId = window.__wayloActiveUserId;
        const sessionEpoch = window.__wayloSessionEpoch || 0;
        const stepTitleText = formatAiJourneyStepTitle(step) || String(step.title || '').trim();
        if (!stepTitleText) return;

        inFlightAiJourneyStepAdds.add(flightKey);
        reconcileAiPlanAddedStates();

        let confirmed = false;
        try {
          const existingJourney = findSavedJourneyForAiPlan(plan);
          if (existingJourney) {
            const addedRes = addAiStepsToExistingJourney(
              existingJourney,
              [{ title: stepTitleText, stepIdx }],
              { sourcePlan: plan }
            );
            if (!addedRes || !addedRes.tasks || addedRes.tasks.length === 0) {
              showToast('Could not save journey step to database. Please try again.', 'error');
              return;
            }
            const outcome = addedRes.persistPromise ? await addedRes.persistPromise : { ok: false };
            if (!isSameUserSession(sessionEpoch, userId)) return;
            if (outcome && outcome.ok) {
              confirmed = true;
              step.selected = true;
              plan.createdJourneyId = existingJourney.id;
              showToast(`Step added to "${existingJourney.title}"!`, 'success');
            }
          } else {
            const targetTitle = String(plan.title || 'New Journey').trim() || 'New Journey';
            const created = createJourneyWithSteps(targetTitle, [stepTitleText], { stepSortOrders: [stepIdx] });
            if (!created || !created.journey) {
              showToast('Could not create journey in database. Please try again.', 'error');
              return;
            }
            const outcome = created.persistPromise ? await created.persistPromise : { ok: false };
            if (!isSameUserSession(sessionEpoch, userId)) return;
            if (outcome && outcome.ok) {
              confirmed = true;
              step.selected = true;
              plan.createdJourneyId = created.journey.id;
              showToast(`Added step to "${created.journey.title}"!`, 'success');
            }
          }
        } catch (err) {
          console.error('Error saving individual AI journey step:', err);
          step.selected = false;
          if (isSameUserSession(sessionEpoch, userId)) {
            showToast('Could not save journey step to database. Please try again.', 'error');
          }
        } finally {
          inFlightAiJourneyStepAdds.delete(flightKey);
          if (isSameUserSession(sessionEpoch, userId)) {
            if (!confirmed) {
              step.selected = false;
            }
            reconcileAiPlanAddedStates();
          }
        }
        return;
      }

      // Add All as Journey Button (opens preview confirmation modal for unsaved steps)
      const addAllBtn = e.target.closest('.ai-journey-add-all-btn');
      if (addAllBtn) {
        const planId = addAllBtn.dataset.planId;
        const plan = state.aiGeneratedPlans[planId];
        if (!plan) return;
        const existingJourney = findSavedJourneyForAiPlan(plan);
        const pendingSteps = (plan.steps || [])
          .map((s, sIdx) => (isAiJourneyStepSavedInDashboard(plan, s) ? null : { ...(s || {}), sourcePlanIdx: sIdx }))
          .filter(Boolean);
        if (pendingSteps.length === 0) {
          reconcileAiPlanAddedStates();
          showToast('All steps from this journey card are already saved.', 'info');
          return;
        }
        openAiJourneyPreviewModal(plan.title, pendingSteps, {
          sourcePlanId: planId,
          existingJourneyId: existingJourney ? existingJourney.id : null
        });
        return;
      }

      // Review Draft Journey Button
      const reviewDraftBtn = e.target.closest('.ai-journey-review-draft-btn');
      if (reviewDraftBtn) {
        const planId = reviewDraftBtn.dataset.planId;
        const plan = state.aiGeneratedPlans[planId];
        if (!plan) return;
        const existingJourney = findSavedJourneyForAiPlan(plan);
        const pendingSteps = (plan.steps || [])
          .map((s, sIdx) => (isAiJourneyStepSavedInDashboard(plan, s) ? null : { ...(s || {}), sourcePlanIdx: sIdx }))
          .filter(Boolean);
        if (pendingSteps.length === 0) {
          reconcileAiPlanAddedStates();
          showToast('All steps from this journey card are already saved.', 'info');
          return;
        }
        openAiJourneyPreviewModal(plan.title, pendingSteps, {
          sourcePlanId: planId,
          existingJourneyId: existingJourney ? existingJourney.id : null
        });
        return;
      }





      // 1. Single Task Import



      const importBtn = e.target.closest('.ai-step-import-btn:not(.ai-habit-import-btn)');



      if (importBtn && !importBtn.disabled) {



        const card = importBtn.closest('.ai-step-card');



        const input = card.querySelector('.ai-step-title-input');



        const title = input ? input.value.trim() : 'Task';



        const cat = importBtn.dataset.cat || 'work';



        const dur = importBtn.dataset.dur || '30 min';







        const prevLabel = importBtn.textContent || '+ Add';
        importBtn.disabled = true;
        importBtn.textContent = 'Adding...';
        const createdTask = addNewTask(title, cat, dur);
        if (!createdTask) {
          importBtn.textContent = prevLabel;
          importBtn.disabled = false;
          return;
        }
        const outcome = createdTask._persistPromise ? await createdTask._persistPromise : { ok: false };
        if (outcome && outcome.ok) {
          importBtn.textContent = 'Added ✓';
          importBtn.disabled = true;
        } else {
          importBtn.textContent = prevLabel;
          importBtn.disabled = false;
        }
        return;



      }







      // 2. Single Habit Import



      const habitImportBtn = e.target.closest('.ai-habit-import-btn');



      if (habitImportBtn && !habitImportBtn.disabled) {



        const card = habitImportBtn.closest('.ai-habit-card');



        const input = card.querySelector('.ai-step-title-input');



        const name = input ? input.value.trim() : 'Habit';



        const cat = habitImportBtn.dataset.cat || 'fitness';



        const freq = habitImportBtn.dataset.freq || 'daily';







        const prevLabel = habitImportBtn.textContent || '+ Add Habit';
        if (isAiHabitSavedInDashboard({ name })) {
          habitImportBtn.textContent = 'Added ✓';
          habitImportBtn.disabled = true;
          showToast('This habit is already in your Daily Habits.', 'info');
          return;
        }
        habitImportBtn.disabled = true;
        habitImportBtn.textContent = 'Adding...';
        const res = createHabitsBatch([{ name: name.trim(), category: cat, frequency: freq }]);
        if (!res || !res.habits || res.habits.length === 0) {
          habitImportBtn.textContent = prevLabel;
          habitImportBtn.disabled = false;
          return;
        }
        const outcome = res.persistPromise ? await res.persistPromise : { ok: false };
        if (outcome && outcome.ok) {
          habitImportBtn.textContent = 'Added ✓';
          habitImportBtn.disabled = true;
        } else {
          habitImportBtn.textContent = prevLabel;
          habitImportBtn.disabled = false;
        }
        return;



      }







      // 3. Dismiss suggestion



      const dismissBtn = e.target.closest('.ai-step-dismiss-btn');



      if (dismissBtn) {



        const card = dismissBtn.closest('.ai-step-card') || dismissBtn.closest('.ai-habit-card');



        if (card) {



          card.style.opacity = '0';



          card.style.transform = 'translateX(10px)';



          setTimeout(() => card.remove(), 200);



        }



        return;



      }







      // 4. Bulk Add Tasks



      const bulkAddTasks = e.target.closest('.ai-bulk-add-btn[id^="bulkAddBtn-"]');



      if (bulkAddTasks && !bulkAddTasks.disabled) {



        const parent = bulkAddTasks.closest('.ai-steps-container');



        if (!ensureCloudReadyForMutation()) return;
        const cards = parent.querySelectorAll('.ai-step-card');



        let count = 0;



        cards.forEach(card => {



          const btn = card.querySelector('.ai-step-import-btn');



          if (btn && !btn.disabled) {



            const input = card.querySelector('.ai-step-title-input');



            const title = input ? input.value.trim() : 'Task';



            const cat = btn.dataset.cat || 'work';



            const dur = btn.dataset.dur || '30 min';



            const createdTask = addNewTask(title, cat, dur);
            if (!createdTask) return;

            btn.textContent = 'Added ✓';

            btn.disabled = true;

            count++;



          }



        });



        bulkAddTasks.textContent = `All ${count} Tasks Added ✓`;



        bulkAddTasks.disabled = true;



        return;



      }







      // 5. Bulk Add Habits



      const bulkAddHabits = e.target.closest('.ai-bulk-add-btn[id^="bulkHabitsBtn-"]');



      if (bulkAddHabits && !bulkAddHabits.disabled) {
        if (!ensureCloudReadyForMutation()) return;

        const parent = bulkAddHabits.closest('.ai-steps-container');
        const cards = parent.querySelectorAll('.ai-habit-card');
        const itemsToCreate = [];
        const matchedButtons = [];

        cards.forEach(card => {
          const btn = card.querySelector('.ai-habit-import-btn');
          if (btn && !btn.disabled) {
            const input = card.querySelector('.ai-step-title-input');
            const name = input ? input.value.trim() : 'Habit';
            const cat = btn.dataset.cat || 'fitness';
            const freq = btn.dataset.freq || 'daily';
            itemsToCreate.push({ name, category: cat, frequency: freq });
            matchedButtons.push(btn);
          }
        });

        if (itemsToCreate.length > 0) {
          const uniqueItems = [];
          const uniqueButtons = [];
          const seenNames = new Set();
          itemsToCreate.forEach((item, idx) => {
            const key = normalizeComparableAiItemText(item.name);
            if (!key || seenNames.has(key) || isAiHabitSavedInDashboard(item)) return;
            seenNames.add(key);
            uniqueItems.push(item);
            uniqueButtons.push(matchedButtons[idx]);
          });

          if (uniqueItems.length === 0) {
            matchedButtons.forEach(btn => {
              btn.textContent = 'Added ✓';
              btn.disabled = true;
            });
            bulkAddHabits.textContent = 'All Habits Added ✓';
            bulkAddHabits.disabled = true;
            return;
          }

          bulkAddHabits.disabled = true;
          bulkAddHabits.textContent = 'Adding...';
          uniqueButtons.forEach(btn => {
            btn.disabled = true;
            btn.textContent = 'Adding...';
          });

          const created = createHabitsBatch(uniqueItems);
          if (!created) {
            bulkAddHabits.disabled = false;
            bulkAddHabits.textContent = '+ Add All Habits';
            uniqueButtons.forEach(btn => {
              btn.disabled = false;
              btn.textContent = '+ Add Habit';
            });
            return;
          }

          const outcome = created.persistPromise ? await created.persistPromise : { ok: false };
          if (outcome && outcome.ok) {
            uniqueButtons.forEach(btn => {
              btn.textContent = 'Added ✓';
              btn.disabled = true;
            });
            bulkAddHabits.textContent = `All ${uniqueItems.length} Habits Added ✓`;
            bulkAddHabits.disabled = true;
          } else {
            uniqueButtons.forEach(btn => {
              btn.textContent = '+ Add Habit';
              btn.disabled = false;
            });
            bulkAddHabits.textContent = '+ Add All Habits';
            bulkAddHabits.disabled = false;
          }
        }
        return;
      }



    });



  }







  // ==========================================================================



  // 12. Ambient Sound Synthesizer (Pink Noise)



  // ==========================================================================







  const AMBIENT_SOUND_TRACKS = {

    // Nature

    rain: {

      name: 'Gentle Rain',

      category: 'nature',

      src: 'assets/audio/rain.ogg',

      available: true

    },

    thunder: {

      name: 'Rain & Thunder',

      category: 'nature',

      src: 'assets/audio/thunder.ogg',

      available: true

    },

    forest: {

      name: 'Forest Ambience',

      category: 'nature',

      src: 'assets/audio/forest.ogg',

      available: true

    },

    waves: {

      name: 'Ocean Waves',

      category: 'nature',

      src: 'assets/audio/waves.ogg',

      available: true

    },

    stream: {

      name: 'Flowing Stream',

      category: 'nature',

      src: 'assets/audio/stream.ogg',

      available: true

    },



    // Cozy

    fireplace: {

      name: 'Fireplace',

      category: 'cozy',

      src: 'assets/audio/fireplace.ogg',

      available: true

    },

    coffeeshop: {

      name: 'Coffee Shop',

      category: 'cozy',

      src: 'assets/audio/coffeeshop.ogg',

      available: true

    },



    // Music

    piano: {

      name: 'Soft Piano',

      category: 'music',

      src: 'assets/audio/piano.ogg',

      available: true

    },

    ambient: {

      name: 'Dreamy Ambient',

      category: 'music',

      src: 'assets/audio/ambient.ogg',

      available: true

    }

  };



  function showAudioError(msg) {

    if (dom.ambientErrorMsg) {

      dom.ambientErrorMsg.textContent = msg;

      dom.ambientErrorMsg.style.display = 'block';

    }

  }



  function clearAudioError() {

    if (dom.ambientErrorMsg) {

      dom.ambientErrorMsg.textContent = '';

      dom.ambientErrorMsg.style.display = 'none';

    }

  }



  function getSafeVolume(v) {

    const num = parseFloat(v);

    if (!Number.isFinite(num)) return 0.65;

    const normalized = num > 1 ? num / 100 : num;

    return Math.max(0, Math.min(1, normalized));

  }



  function updateAmbientSoundUI() {

    const currentTrackKey = state.ambientSound.currentTrack || 'rain';

    const trackInfo = AMBIENT_SOUND_TRACKS[currentTrackKey] || AMBIENT_SOUND_TRACKS.rain;



    if (dom.ambientSoundBtns) {

      dom.ambientSoundBtns.forEach(btn => {

        const soundKey = btn.dataset.sound;

        const isCurrent = soundKey === currentTrackKey;

        btn.classList.toggle('active', isCurrent && state.ambientSound.isPlaying);

        const track = AMBIENT_SOUND_TRACKS[soundKey];

        if (track && track.available === false) {

          btn.classList.add('unavailable');

          btn.setAttribute('aria-disabled', 'true');

        } else {

          btn.classList.remove('unavailable');

          btn.removeAttribute('aria-disabled');

        }

      });

    }



    if (dom.ambientTrackTitle) {

      dom.ambientTrackTitle.textContent = currentTrackKey && AMBIENT_SOUND_TRACKS[currentTrackKey] ? trackInfo.name : 'No sound selected';

    }



    if (dom.ambientStatusDot) {

      dom.ambientStatusDot.classList.toggle('active', state.ambientSound.isPlaying);

    }



    const statusLabel = document.getElementById('ambientStatusLabel');

    if (statusLabel) {

      if (state.ambientSound.isPlaying) {

        statusLabel.textContent = 'Playing';

        statusLabel.className = 'ambient-status-label playing';

      } else if (state.ambientSound.audioElement && state.ambientSound.audioElement.currentTime > 0) {

        statusLabel.textContent = 'Paused';

        statusLabel.className = 'ambient-status-label paused';

      } else {

        statusLabel.textContent = 'Sound Off';

        statusLabel.className = 'ambient-status-label off';

      }

    }



    if (dom.ambientPlayLabel) {

      dom.ambientPlayLabel.textContent = state.ambientSound.isPlaying ? 'Pause' : 'Play';

    }



    if (dom.ambientPlayIcon) {

      dom.ambientPlayIcon.setAttribute('data-lucide', state.ambientSound.isPlaying ? 'pause' : 'play');

    }



    if (dom.musicActiveDot) {

      dom.musicActiveDot.classList.toggle('active', state.ambientSound.isPlaying);

    }



    const volPct = Math.round(getSafeVolume(state.ambientSound.volume) * 100);

    if (dom.ambientVolumePercent) {

      dom.ambientVolumePercent.textContent = volPct + '%';

    }



    if (dom.ambientVolumeSlider) {

      dom.ambientVolumeSlider.value = volPct;

      dom.ambientVolumeSlider.style.setProperty('--volume-pct', volPct + '%');

    }



    refreshIcons();

  }



  function filterAmbientCategory(category) {

    state.ambientSound.activeCategory = category;



    if (dom.ambientCatBtns) {

      dom.ambientCatBtns.forEach(btn => {

        const cat = btn.dataset.cat || btn.dataset.category;

        const match = cat === category;

        btn.classList.toggle('active', match);

        btn.setAttribute('aria-selected', match ? 'true' : 'false');

      });

    }



    if (dom.ambientSoundBtns) {

      dom.ambientSoundBtns.forEach(btn => {

        const btnCat = btn.dataset.cat || btn.dataset.category;

        if (category === 'all' || btnCat === category) {

          btn.style.display = 'flex';

        } else {

          btn.style.display = 'none';

        }

      });

    }

  }



  function getOrCreateAudioElement() {

    if (!state.ambientSound.audioElement) {

      const audio = new Audio();

      audio.loop = true;

      audio.volume = getSafeVolume(state.ambientSound.volume);



      audio.addEventListener('error', (e) => {

        console.warn('Ambient sound playback error:', e);

        const curr = state.ambientSound.currentTrack;

        if (curr && AMBIENT_SOUND_TRACKS[curr]) {

          showAudioError(`Could not play "${AMBIENT_SOUND_TRACKS[curr].name}".`);

        }

        stopAmbientSound();

      });



      state.ambientSound.audioElement = audio;

    }

    return state.ambientSound.audioElement;

  }



  async function selectAmbientSound(soundKey) {

    if (!AMBIENT_SOUND_TRACKS[soundKey]) return;

    const track = AMBIENT_SOUND_TRACKS[soundKey];

    if (track.available === false) {

      showAudioError(`"${track.name}" is currently unavailable.`);

      return;

    }



    state.ambientSound.currentTrack = soundKey;

    const audio = getOrCreateAudioElement();



    audio.pause();

    audio.src = track.src;

    audio.volume = getSafeVolume(state.ambientSound.volume);



    try {

      await audio.play();

      state.ambientSound.isPlaying = true;

      clearAudioError();

    } catch (err) {

      console.warn('Playback error for', soundKey, err);

      state.ambientSound.isPlaying = false;

      showAudioError(`Could not play "${track.name}".`);

    }



    updateAmbientSoundUI();

  }



  async function toggleAmbientPlayback() {

    const audio = getOrCreateAudioElement();



    if (state.ambientSound.isPlaying) {

      audio.pause();

      state.ambientSound.isPlaying = false;

      updateAmbientSoundUI();

      return false;

    } else {

      const currentTrackKey = state.ambientSound.currentTrack || 'rain';

      const track = AMBIENT_SOUND_TRACKS[currentTrackKey];

      if (!track || track.available === false) {

        showAudioError('Selected sound is unavailable.');

        return false;

      }



      if (audio.src !== track.src && !audio.src.endsWith(track.src)) {

        audio.src = track.src;

      }

      audio.volume = getSafeVolume(state.ambientSound.volume);



      try {

        await audio.play();

        state.ambientSound.isPlaying = true;

        state.ambientSound.currentTrack = currentTrackKey;

        clearAudioError();

        updateAmbientSoundUI();

        return true;

      } catch (err) {

        console.warn('Playback error:', err);

        state.ambientSound.isPlaying = false;

        showAudioError(`Could not play "${track.name}".`);

        updateAmbientSoundUI();

        return false;

      }

    }

  }



  function stopAmbientSound() {

    if (state.ambientSound.audioElement) {

      state.ambientSound.audioElement.pause();

      state.ambientSound.audioElement.currentTime = 0;

    }

    state.ambientSound.isPlaying = false;

    clearAudioError();

    updateAmbientSoundUI();

  }



  function setAmbientVolume(vol) {

    const clamped = getSafeVolume(vol);

    state.ambientSound.volume = clamped;

    if (state.ambientSound.audioElement) {

      state.ambientSound.audioElement.volume = clamped;

    }

    updateAmbientSoundUI();

  }



  function syncBackgroundModalInteractivity() {
    const hasOpenModal = Boolean(
      document.querySelector('.modal-backdrop.show') ||
      (dom.ambientSoundPopover && dom.ambientSoundPopover.classList.contains('open'))
    );
    const bgTargets = [
      document.querySelector('.top-navbar'),
      document.querySelector('main.main-content')
    ];
    bgTargets.forEach((el) => {
      if (!el) return;
      if (hasOpenModal) {
        el.setAttribute('inert', '');
        el.setAttribute('aria-hidden', 'true');
      } else {
        el.removeAttribute('inert');
        el.removeAttribute('aria-hidden');
      }
    });
    if (hasOpenModal) {
      if (typeof closeNotificationDropdown === 'function') closeNotificationDropdown();
      if (typeof closeProfileDropdown === 'function') closeProfileDropdown();
      document.querySelectorAll('.custom-category-dropdown.is-open .category-dropdown-trigger').forEach((btn) => {
        btn.click();
      });
    }
  }

  function toggleAmbientPopover() {

    if (!dom.ambientSoundPopover) return;

    const isHidden = dom.ambientSoundPopover.style.display === 'none' || !dom.ambientSoundPopover.classList.contains('open');

    if (isHidden) {

      if (dom.ambientSoundModalBackdrop) {
        dom.ambientSoundModalBackdrop.classList.add('show');
        dom.ambientSoundModalBackdrop.setAttribute('aria-hidden', 'false');
      }

      dom.ambientSoundPopover.style.display = 'flex';

      dom.ambientSoundPopover.classList.add('open');

      dom.ambientSoundPopover.setAttribute('aria-hidden', 'false');

      if (dom.ambientMusicBtn) dom.ambientMusicBtn.setAttribute('aria-expanded', 'true');

      filterAmbientCategory(state.ambientSound.activeCategory || 'nature');

      updateAmbientSoundUI();

      syncBackgroundModalInteractivity();

      setTimeout(() => {
        if (dom.closeAmbientPopoverBtn && typeof dom.closeAmbientPopoverBtn.focus === 'function') {
          try { dom.closeAmbientPopoverBtn.focus({ preventScroll: true }); } catch (err) {}
        }
      }, 20);

    } else {

      closeAmbientPopover();

    }

  }



  function closeAmbientPopover() {

    const wasOpen = Boolean(
      (dom.ambientSoundPopover && dom.ambientSoundPopover.classList.contains('open')) ||
      (dom.ambientSoundModalBackdrop && dom.ambientSoundModalBackdrop.classList.contains('show'))
    );

    if (dom.ambientSoundModalBackdrop) {
      dom.ambientSoundModalBackdrop.classList.remove('show');
      dom.ambientSoundModalBackdrop.setAttribute('aria-hidden', 'true');
    }

    if (dom.ambientSoundPopover) {

      dom.ambientSoundPopover.classList.remove('open');

      dom.ambientSoundPopover.style.display = 'none';

      dom.ambientSoundPopover.setAttribute('aria-hidden', 'true');

      if (dom.ambientMusicBtn) dom.ambientMusicBtn.setAttribute('aria-expanded', 'false');

    }

    syncBackgroundModalInteractivity();

    if (wasOpen && dom.ambientMusicBtn && typeof dom.ambientMusicBtn.focus === 'function') {
      try { dom.ambientMusicBtn.focus({ preventScroll: true }); } catch (err) {}
    }

  }



  // ==========================================================================

  // 13. Mindful Breathing Modal Controller

  // ==========================================================================



  let breatheIntervalId = null;

  let breatheStep = 0;

  let isBreatheRunning = false;



  const BREATHE_STAGES = [

    { text: 'Inhale gently...', phase: 'inhale', scale: 'scale(1.35)' },

    { text: 'Hold your breath...', phase: 'hold', scale: 'scale(1.35)' },

    { text: 'Exhale slowly...', phase: 'exhale', scale: 'scale(0.85)' },

    { text: 'Rest peacefully...', phase: 'rest', scale: 'scale(0.85)' }

  ];



  function runBreatheStep() {

    if (!dom.breatheVisual || !dom.breatheInstruction) return;

    const stage = BREATHE_STAGES[breatheStep];



    dom.breatheInstruction.textContent = stage.text;

    dom.breatheVisual.className = 'breathe-circle breathe-visual ' + stage.phase;

    dom.breatheVisual.style.transform = stage.scale;



    breatheStep = (breatheStep + 1) % BREATHE_STAGES.length;

  }



  function startBreathingCycle() {

    if (breatheIntervalId) {

      clearInterval(breatheIntervalId);

    }

    isBreatheRunning = true;

    if (dom.breatheToggleBtn) dom.breatheToggleBtn.textContent = 'Pause';

    runBreatheStep();

    breatheIntervalId = setInterval(runBreatheStep, 4000);

  }



  function pauseBreathingCycle() {

    if (breatheIntervalId) {

      clearInterval(breatheIntervalId);

      breatheIntervalId = null;

    }

    isBreatheRunning = false;

    if (dom.breatheToggleBtn) dom.breatheToggleBtn.textContent = 'Resume';

    if (dom.breatheInstruction) {

      dom.breatheInstruction.textContent = 'Paused. Take your time...';

    }

  }



  function toggleBreathingCycle() {

    if (isBreatheRunning) {

      pauseBreathingCycle();

    } else {

      startBreathingCycle();

    }

  }



  function stopBreathingCycle() {

    if (breatheIntervalId) {

      clearInterval(breatheIntervalId);

      breatheIntervalId = null;

    }

    isBreatheRunning = false;

    breatheStep = 0;

    if (dom.breatheToggleBtn) dom.breatheToggleBtn.textContent = 'Start';

    if (dom.breatheVisual) {

      dom.breatheVisual.className = 'breathe-circle breathe-visual';

      dom.breatheVisual.style.transform = 'scale(0.85)';

    }

    if (dom.breatheInstruction) {

      dom.breatheInstruction.textContent = 'Inhale gently...';

    }

  }







  // ==========================================================================



  // 14. Global Search Controller (Tasks & Habits Command Palette)



  // ==========================================================================







  let lastSearchTrigger = null;
  let activeSearchResultIndex = -1;

  function highlightSearchMatch(text, query) {
    if (!text) return '';
    if (!query || !query.trim()) return escapeHtml(text);
    const safeText = String(text);
    const q = query.trim();
    const regex = new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    const parts = safeText.split(regex);
    return parts.map(part => {
      if (part.toLowerCase() === q.toLowerCase()) {
        return `<mark class="search-match">${escapeHtml(part)}</mark>`;
      }
      return escapeHtml(part);
    }).join('');
  }

  function openSearchModal(triggerEl = null) {
    if (!dom.searchModal) return;
    lastSearchTrigger = triggerEl || document.activeElement;
    dom.searchModal.classList.add('show');
    dom.searchModal.setAttribute('aria-hidden', 'false');

    if (dom.searchModalInput) {
      dom.searchModalInput.value = '';
    }
    if (dom.searchClearBtn) {
      dom.searchClearBtn.style.display = 'none';
    }

    renderSearchResults('');

    setTimeout(() => {
      if (dom.searchModalInput) {
        dom.searchModalInput.focus();
      }
    }, 50);
  }

  function closeSearchModal() {
    if (!dom.searchModal) return;
    dom.searchModal.classList.remove('show');
    dom.searchModal.setAttribute('aria-hidden', 'true');
    activeSearchResultIndex = -1;

    if (lastSearchTrigger && typeof lastSearchTrigger.focus === 'function') {
      try {
        lastSearchTrigger.focus();
      } catch (err) {}
    }
  }

  function renderSearchResults(query = '') {
    if (!dom.searchResultsList) return;
    activeSearchResultIndex = -1;
    dom.searchResultsList.innerHTML = '';

    const cleanQuery = (query || '').trim().toLowerCase();

    // Empty state when no query is typed
    if (!cleanQuery) {
      const emptyPrompt = document.createElement('div');
      emptyPrompt.className = 'search-empty-state';
      emptyPrompt.innerHTML = `
        <div class="search-empty-icon"><i data-lucide="compass"></i></div>
        <p class="search-empty-title">Find what you're looking for</p>
        <p class="search-empty-desc">Search across your tasks, journeys and habits.</p>
      `;
      dom.searchResultsList.appendChild(emptyPrompt);
      refreshIcons();
      return;
    }

    // 1. Matched Tasks (matches title or category)
    const matchedTasks = (state.tasks || []).filter(task => {
      if (!task) return false;
      const title = String(task.title || '').toLowerCase();
      const category = String(task.category || '').toLowerCase();
      return title.includes(cleanQuery) || category.includes(cleanQuery);
    });

    // 2. Matched Journeys (matches journey title OR any step title of this journey)
    const matchedJourneys = (state.journeys || []).filter(journey => {
      if (!journey) return false;
      const title = String(journey.title || '').toLowerCase();
      if (title.includes(cleanQuery)) return true;
      const journeySteps = getJourneyStepsOrdered(journey.id);
      return journeySteps.some(step => String(step.title || '').toLowerCase().includes(cleanQuery));
    });

    // 3. Matched Habits (matches name or category)
    const matchedHabits = (state.habits || []).filter(habit => {
      if (!habit) return false;
      const name = String(habit.name || '').toLowerCase();
      const category = String(habit.category || '').toLowerCase();
      return name.includes(cleanQuery) || category.includes(cleanQuery);
    });

    // No results found state
    if (matchedTasks.length === 0 && matchedJourneys.length === 0 && matchedHabits.length === 0) {
      const noResults = document.createElement('div');
      noResults.className = 'search-empty-state';
      noResults.innerHTML = `
        <div class="search-empty-icon"><i data-lucide="search-x"></i></div>
        <p class="search-empty-title">No results found</p>
        <p class="search-empty-desc">No matching tasks, journeys or habits for "${escapeHtml(query.trim())}".</p>
      `;
      dom.searchResultsList.appendChild(noResults);
      refreshIcons();
      return;
    }

    const fragment = document.createDocumentFragment();

    // Group 1: Tasks
    if (matchedTasks.length > 0) {
      const groupHeader = document.createElement('div');
      groupHeader.className = 'search-group-header';
      groupHeader.textContent = `Tasks (${matchedTasks.length})`;
      fragment.appendChild(groupHeader);

      matchedTasks.forEach(task => {
        const item = document.createElement('div');
        item.className = 'search-result-item';
        item.setAttribute('role', 'option');
        item.setAttribute('tabindex', '0');
        item.dataset.type = 'task';
        item.dataset.id = task.id;

        const leftCol = document.createElement('div');
        leftCol.className = 'search-result-left';

        const iconWrapper = document.createElement('span');
        iconWrapper.className = `search-item-icon task-icon ${task.completed ? 'completed' : ''}`;
        const iconEl = document.createElement('i');
        iconEl.dataset.lucide = task.completed ? 'check-circle-2' : 'circle';
        iconWrapper.appendChild(iconEl);

        const textWrap = document.createElement('div');
        textWrap.className = 'search-result-title-wrap';

        const titleEl = document.createElement('span');
        titleEl.className = 'search-result-title';
        titleEl.innerHTML = highlightSearchMatch(task.title || 'Untitled task', cleanQuery);

        const subtitleEl = document.createElement('span');
        subtitleEl.className = 'search-result-subtitle';
        const catPart = task.category ? highlightSearchMatch(task.category, cleanQuery) : 'General';
        const timePart = task.time && task.time !== 'Anytime' ? ` &bull; ${escapeHtml(task.time)}` : '';
        subtitleEl.innerHTML = `${catPart}${timePart}`;

        textWrap.appendChild(titleEl);
        textWrap.appendChild(subtitleEl);

        leftCol.appendChild(iconWrapper);
        leftCol.appendChild(textWrap);

        const metaWrapper = document.createElement('div');
        metaWrapper.className = 'search-result-meta';

        if (task.completed) {
          const statusBadge = document.createElement('span');
          statusBadge.className = 'search-status-pill done';
          statusBadge.textContent = 'Done';
          metaWrapper.appendChild(statusBadge);
        }

        const typeBadge = document.createElement('span');
        typeBadge.className = 'search-result-badge task-badge';
        typeBadge.textContent = 'Task';
        metaWrapper.appendChild(typeBadge);

        item.appendChild(leftCol);
        item.appendChild(metaWrapper);

        item.addEventListener('click', () => {
          navigateToSearchResult('task', task.id);
        });

        fragment.appendChild(item);
      });
    }

    // Group 2: Journeys
    if (matchedJourneys.length > 0) {
      const groupHeader = document.createElement('div');
      groupHeader.className = 'search-group-header';
      groupHeader.textContent = `Journeys (${matchedJourneys.length})`;
      fragment.appendChild(groupHeader);

      matchedJourneys.forEach(journey => {
        const item = document.createElement('div');
        item.className = 'search-result-item';
        item.setAttribute('role', 'option');
        item.setAttribute('tabindex', '0');
        item.dataset.type = 'journey';
        item.dataset.id = journey.id;

        const leftCol = document.createElement('div');
        leftCol.className = 'search-result-left';

        const iconWrapper = document.createElement('span');
        iconWrapper.className = 'search-item-icon journey-icon';
        const iconEl = document.createElement('i');
        iconEl.dataset.lucide = 'map';
        iconWrapper.appendChild(iconEl);

        const textWrap = document.createElement('div');
        textWrap.className = 'search-result-title-wrap';

        const titleEl = document.createElement('span');
        titleEl.className = 'search-result-title';
        titleEl.innerHTML = highlightSearchMatch(journey.title || 'Untitled Journey', cleanQuery);

        const steps = getJourneyStepsOrdered(journey.id);
        const completedSteps = steps.filter(t => t.completed).length;

        const subtitleEl = document.createElement('span');
        subtitleEl.className = 'search-result-subtitle';
        subtitleEl.innerHTML = `${completedSteps} of ${steps.length} steps completed`;

        textWrap.appendChild(titleEl);
        textWrap.appendChild(subtitleEl);

        leftCol.appendChild(iconWrapper);
        leftCol.appendChild(textWrap);

        const metaWrapper = document.createElement('div');
        metaWrapper.className = 'search-result-meta';

        if (state.activeJourneyId === journey.id) {
          const activeBadge = document.createElement('span');
          activeBadge.className = 'search-status-pill done';
          activeBadge.textContent = 'Active';
          metaWrapper.appendChild(activeBadge);
        }

        const typeBadge = document.createElement('span');
        typeBadge.className = 'search-result-badge journey-badge';
        typeBadge.textContent = 'Journey';
        metaWrapper.appendChild(typeBadge);

        item.appendChild(leftCol);
        item.appendChild(metaWrapper);

        item.addEventListener('click', () => {
          navigateToSearchResult('journey', journey.id);
        });

        fragment.appendChild(item);
      });
    }

    // Group 3: Habits
    if (matchedHabits.length > 0) {
      const groupHeader = document.createElement('div');
      groupHeader.className = 'search-group-header';
      groupHeader.textContent = `Habits (${matchedHabits.length})`;
      fragment.appendChild(groupHeader);

      const todayStr = DateUtils.getLocalDateString();

      matchedHabits.forEach(habit => {
        const item = document.createElement('div');
        item.className = 'search-result-item';
        item.setAttribute('role', 'option');
        item.setAttribute('tabindex', '0');
        item.dataset.type = 'habit';
        item.dataset.id = habit.id;

        const leftCol = document.createElement('div');
        leftCol.className = 'search-result-left';

        const iconWrapper = document.createElement('span');
        iconWrapper.className = 'search-item-icon habit-icon';
        const iconEl = document.createElement('i');
        iconEl.dataset.lucide = 'activity';
        iconWrapper.appendChild(iconEl);

        const textWrap = document.createElement('div');
        textWrap.className = 'search-result-title-wrap';

        const nameEl = document.createElement('span');
        nameEl.className = 'search-result-title';
        nameEl.innerHTML = highlightSearchMatch(habit.name || 'Untitled habit', cleanQuery);

        const subtitleEl = document.createElement('span');
        subtitleEl.className = 'search-result-subtitle';
        const freqPart = habit.frequency ? escapeHtml(habit.frequency) : 'Daily';
        const catPart = habit.category ? ` &bull; ${highlightSearchMatch(habit.category, cleanQuery)}` : '';
        subtitleEl.innerHTML = `${freqPart}${catPart}`;

        textWrap.appendChild(nameEl);
        textWrap.appendChild(subtitleEl);

        leftCol.appendChild(iconWrapper);
        leftCol.appendChild(textWrap);

        const metaWrapper = document.createElement('div');
        metaWrapper.className = 'search-result-meta';

        const isDoneToday = Array.isArray(habit.completionHistory) && habit.completionHistory.includes(todayStr);
        if (isDoneToday) {
          const statusBadge = document.createElement('span');
          statusBadge.className = 'search-status-pill done';
          statusBadge.textContent = 'Done Today';
          metaWrapper.appendChild(statusBadge);
        }

        const typeBadge = document.createElement('span');
        typeBadge.className = 'search-result-badge habit-badge';
        typeBadge.textContent = 'Habit';
        metaWrapper.appendChild(typeBadge);

        item.appendChild(leftCol);
        item.appendChild(metaWrapper);

        item.addEventListener('click', () => {
          navigateToSearchResult('habit', habit.id);
        });

        fragment.appendChild(item);
      });
    }

    dom.searchResultsList.appendChild(fragment);
    refreshIcons();
  }

  function updateSelectedSearchResult(items) {
    items.forEach((item, idx) => {
      if (idx === activeSearchResultIndex) {
        item.classList.add('selected');
        item.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } else {
        item.classList.remove('selected');
      }
    });
  }

  function navigateToSearchResult(type, id) {
    closeSearchModal();

    if (type === 'task') {
      const task = (state.tasks || []).find(t => t && t.id === id);
      if (task && task.journeyId) {
        const journey = (state.journeys || []).find(j => j && j.id === task.journeyId);
        if (journey && journey.isCollapsed && cloudTasksReady && cloudLoadState === 'ready') {
          journey.isCollapsed = false;
          renderTasks(true);
          persistJourneyCollapseState(journey.id, false);
        }
      }

      const card = document.getElementById('tasksCard');
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }

      setTimeout(() => {
        if (!dom.taskList) return;
        const targetEl = dom.taskList.querySelector(`[data-id="${id}"]`);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          targetEl.classList.remove('item-highlight-pulse');
          void targetEl.offsetWidth;
          targetEl.classList.add('item-highlight-pulse');
          setTimeout(() => {
            targetEl.classList.remove('item-highlight-pulse');
          }, 2600);
        }
      }, 350);
    } else if (type === 'journey') {
      const journey = (state.journeys || []).find(j => j && j.id === id);
      if (journey) {
        if (isJourneyCompleted(journey) && state.completedJourneysCollapsed !== false) {
          state.completedJourneysCollapsed = false;
        }
        if (state.activeJourneyId !== id || journey.isCollapsed) {
          handleJourneyHeaderClick(id);
        } else {
          renderTasks(true);
        }
      }

      setTimeout(() => {
        const targetEl = document.querySelector(`[data-journey-id="${id}"]`) ||
                         document.getElementById('journeysSection') ||
                         document.getElementById('mountainHeroCard');
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          targetEl.classList.remove('item-highlight-pulse');
          void targetEl.offsetWidth;
          targetEl.classList.add('item-highlight-pulse');
          setTimeout(() => {
            targetEl.classList.remove('item-highlight-pulse');
          }, 2600);
        }
      }, 250);
    } else if (type === 'habit') {
      const card = document.getElementById('habitsCard');
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }

      setTimeout(() => {
        if (!dom.habitsList) return;
        const targetEl = dom.habitsList.querySelector(`[data-id="${id}"]`);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          targetEl.classList.remove('item-highlight-pulse');
          void targetEl.offsetWidth;
          targetEl.classList.add('item-highlight-pulse');
          setTimeout(() => {
            targetEl.classList.remove('item-highlight-pulse');
          }, 2600);
        }
      }, 350);
    }
  }

  
  function setupEventListeners() {

    initWeeklyMetricSelector();





        // 1. Task Panel Delegation (Handles Journey Cards, Step Items, and Quick Tasks)

    if (dom.taskPanelContent) {

      dom.taskPanelContent.addEventListener('click', (e) => {

        // Toggle task completion

        const toggleBtn = e.target.closest('.task-check-circle-btn');

        if (toggleBtn) {

          e.stopPropagation();

          handleTaskToggle(toggleBtn.dataset.id);

          return;

        }



        // Edit task

        const editBtn = e.target.closest('.edit-task-btn');

        if (editBtn) {

          e.stopPropagation();

          e.preventDefault();

          openEditTaskModal(editBtn.dataset.id);

          return;

        }



        // Delete task

        const delBtn = e.target.closest('.delete-task-btn');

        if (delBtn) {

          e.stopPropagation();

          e.preventDefault();

          handleTaskDelete(delBtn.dataset.id);

          return;

        }



        // Click task title row to toggle

        const taskInfo = e.target.closest('.task-info');

        if (taskInfo) {

          e.stopPropagation();

          handleTaskToggle(taskInfo.dataset.id);

          return;

        }



        // Journey Rename Button (does NOT trigger selection)

        const renameBtn = e.target.closest('.rename-journey-btn');

        if (renameBtn) {

          e.stopPropagation();

          openRenameJourneyModal(renameBtn.dataset.journeyId);

          return;

        }



        // Journey Add Step Button (does NOT trigger selection)

        const addStepBtn = e.target.closest('.add-step-btn');

        if (addStepBtn) {

          e.stopPropagation();

          const jId = addStepBtn.dataset.journeyId;

          const journey = state.journeys.find(j => j.id === jId);

          if (journey && journey.isCollapsed && ensureCloudReadyForMutation()) {
            journey.isCollapsed = false;
            renderTasks(true);
            persistJourneyCollapseState(journey.id, false);
          }

          const stepInput = dom.taskPanelContent.querySelector(`.step-inline-form[data-journey-id="${jId}"] .step-inline-input`);

          if (stepInput) stepInput.focus();

          return;

        }



        // Journey Delete Button (does NOT trigger selection)

        const delJourneyBtn = e.target.closest('.delete-journey-btn');

        if (delJourneyBtn) {

          e.stopPropagation();

          deleteJourney(delJourneyBtn.dataset.journeyId);

          return;

        }



        // Clicking anywhere on Journey Main Card/Header (or toggle chevron, title, progress row)

        const journeyHeader = e.target.closest('.journey-header');

        if (journeyHeader) {

          e.stopPropagation();

          handleJourneyHeaderClick(journeyHeader.dataset.journeyId);

          return;

        }



        // Completed Journeys Collapsible Toggle

        const completedToggle = e.target.closest('#completedJourneysToggle');

        if (completedToggle) {

          e.stopPropagation();

          state.completedJourneysCollapsed = (state.completedJourneysCollapsed === false);

          renderTasks(true);

          return;

        }

        // Empty journeys create button

        const emptyCreateBtn = e.target.closest('#emptyJourneysCreateBtn');

        if (emptyCreateBtn) {

          e.stopPropagation();

          openCreateJourneyModal();

          return;

        }

      });



      // Submit listener for inline step add forms

      dom.taskPanelContent.addEventListener('submit', (e) => {

        const stepForm = e.target.closest('.step-inline-form');

        if (stepForm) {

          e.preventDefault();

          const journeyId = stepForm.dataset.journeyId;

          const input = stepForm.querySelector('.step-inline-input');

          if (input && input.value.trim()) {
            const created = addNewTask(input.value.trim(), 'coding', 'Today', 'medium', journeyId);
            if (created) input.value = '';
          }

        }

      });

    }



    // Quick Tasks Header Collapse

    if (dom.quickTasksHeader) {

      dom.quickTasksHeader.addEventListener('click', (e) => {

        if (e.target.closest('.btn-sub-action')) return;

        toggleQuickTasksCollapse();

      });

    }



    if (dom.toggleQuickTasksCollapseBtn) {

      dom.toggleQuickTasksCollapseBtn.addEventListener('click', (e) => {

        e.stopPropagation();

        toggleQuickTasksCollapse();

      });

    }



    // Create Journey Modal Events

    if (dom.openCreateJourneyBtn) {

      dom.openCreateJourneyBtn.addEventListener('click', () => {

        openCreateJourneyModal();

      });

    }



    if (dom.subCreateJourneyBtn) {

      dom.subCreateJourneyBtn.addEventListener('click', () => {

        openCreateJourneyModal();

      });

    }



    if (dom.closeCreateJourneyModal) {

      dom.closeCreateJourneyModal.addEventListener('click', () => {

        closeCreateJourneyModal();

      });

    }



    if (dom.createJourneyAddStepBtn) {
      dom.createJourneyAddStepBtn.addEventListener('click', () => {
        currentCreateJourneySteps.push('');
        renderCreateJourneySteps();
        if (dom.createJourneyStepsList) {
          const inputs = dom.createJourneyStepsList.querySelectorAll('.journey-step-input');
          if (inputs.length) {
            inputs[inputs.length - 1].focus();
          }
        }
      });
    }

    if (dom.cancelCreateJourneyBtn) {
      dom.cancelCreateJourneyBtn.addEventListener('click', closeCreateJourneyModal);
    }

    if (dom.createJourneyForm) {
      dom.createJourneyForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = dom.newJourneyTitleInput ? dom.newJourneyTitleInput.value.trim() : '';
        if (!title) {
          showToast('Please enter a journey name', 'warning');
          if (dom.newJourneyTitleInput) dom.newJourneyTitleInput.focus();
          return;
        }
        const validSteps = currentCreateJourneySteps.map(s => s.trim()).filter(Boolean);
        const created = createNewJourney(title, validSteps);
        if (created) closeCreateJourneyModal();
      });
    }



    // Rename Journey Modal Events

    if (dom.closeRenameJourneyModal) {

      dom.closeRenameJourneyModal.addEventListener('click', () => {

        closeRenameJourneyModal();

      });

    }



    if (dom.cancelRenameJourneyBtn) {

      dom.cancelRenameJourneyBtn.addEventListener('click', () => {

        closeRenameJourneyModal();

      });

    }



    if (dom.renameJourneyForm) {
      dom.renameJourneyForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const jId = dom.renameJourneyId ? dom.renameJourneyId.value : null;
        const newTitle = dom.renameJourneyInput ? dom.renameJourneyInput.value.trim() : '';
        if (!newTitle) {
          showToast('Please enter a journey name', 'warning');
          if (dom.renameJourneyInput) dom.renameJourneyInput.focus();
          return;
        }
        if (jId) {
          const renamed = renameJourney(jId, newTitle);
          if (renamed) closeRenameJourneyModal();
        }
      });
    }



    // 2. Habits List Delegation (Toggle Checkbox, Edit, Delete)

    if (dom.habitsList) {

      // Checkbox toggle event

      dom.habitsList.addEventListener('change', (e) => {

        const toggleCheckbox = e.target.closest('.habit-toggle');

        if (toggleCheckbox && toggleCheckbox.dataset.id) {

          handleHabitToggle(toggleCheckbox.dataset.id);

        }

      });



      // Actions buttons (Edit, Delete)

      dom.habitsList.addEventListener('click', (e) => {

        const editBtn = e.target.closest('.edit-habit-btn');

        const delBtn = e.target.closest('.delete-habit-btn');



        if (editBtn) {

          e.stopPropagation();

          e.preventDefault();

          openEditHabitModal(editBtn.dataset.id);

        } else if (delBtn) {

          e.stopPropagation();

          e.preventDefault();

          handleHabitDelete(delBtn.dataset.id);

        }

      });

    }







    // Inline Task Form Toggle & Submit





    // Final Journey Victory Banner Actions

    const victoryNewJourneyBtn = document.getElementById('victoryNewJourneyBtn');

    if (victoryNewJourneyBtn) {

      victoryNewJourneyBtn.addEventListener('click', () => {

        FloatingIslandsEngine.dismissVictoryCelebration();

        if (typeof openCreateJourneyModal === 'function') openCreateJourneyModal();

      });

    }



    const victoryDismissBtn = document.getElementById('victoryDismissBtn');

    if (victoryDismissBtn) {

      victoryDismissBtn.addEventListener('click', () => {

        FloatingIslandsEngine.dismissVictoryCelebration(true, true);

      });

    }



    





    if (dom.openAddTaskModalBtn) {
      dom.openAddTaskModalBtn.addEventListener('click', (e) => {
        e.preventDefault();
        openAddTaskModal();
      });
    }

    if (dom.closeAddTaskModal) {
      dom.closeAddTaskModal.addEventListener('click', closeAddTaskModal);
    }

    if (dom.cancelAddTaskBtn) {
      dom.cancelAddTaskBtn.addEventListener('click', closeAddTaskModal);
    }

    if (dom.addTaskForm) {
      dom.addTaskForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = dom.addTaskInput ? dom.addTaskInput.value.trim() : '';
        const cat = dom.addTaskCategory ? dom.addTaskCategory.value : 'learning';
        const rawPrio = dom.addTaskPriority ? dom.addTaskPriority.value : 'medium';
        const prio = normalizePriority(rawPrio);
        const time = (dom.addTaskTime && dom.addTaskTime.value.trim()) || 'Anytime';
        const deadline = (dom.addTaskDeadline && dom.addTaskDeadline.value.trim()) || null;

        if (title) {
          const created = addNewTask(title, cat, time, prio, null, deadline);
          if (created) closeAddTaskModal();
        }
      });
    }

    if (dom.quickTaskInlineForm) {
      dom.quickTaskInlineForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = dom.quickTaskInput ? dom.quickTaskInput.value.trim() : '';
        const category = (dom.quickTaskCategory && dom.quickTaskCategory.value) || 'coding';
        const priority = (dom.quickTaskPriority && dom.quickTaskPriority.value) || 'medium';
        const time = (dom.quickTaskTime && dom.quickTaskTime.value) || '12:00 PM';

        if (title) {
          const created = addNewTask(title, category, time, priority);
          if (created) {
            if (dom.quickTaskInput) dom.quickTaskInput.value = '';
            dom.quickTaskInlineForm.classList.remove('active');
          }
        }
      });
    }







    // Edit Task Modal Events



    if (dom.closeEditTaskModal) {



      dom.closeEditTaskModal.addEventListener('click', (e) => {



        e.preventDefault();



        e.stopPropagation();



        closeEditTaskModal();



      });



    }



    if (dom.cancelEditTaskBtn) {



      dom.cancelEditTaskBtn.addEventListener('click', (e) => {



        e.preventDefault();



        e.stopPropagation();



        closeEditTaskModal();



      });



    }



    if (dom.editTaskForm) {



      dom.editTaskForm.addEventListener('submit', (e) => {



        e.preventDefault();



        e.stopPropagation();



        saveEditedTask();



      });



    }







    // Keyboard navigation inside task editor: Enter on title advances to category instead of abruptly saving



    if (dom.editTaskInput) {



      dom.editTaskInput.addEventListener('keydown', (e) => {



        if (e.key === 'Enter') {



          e.preventDefault();



          const catBtn = document.getElementById('editTaskCategoryBtn');
          if (catBtn) catBtn.focus();
          else if (dom.editTaskCategory) dom.editTaskCategory.focus();



        }



      });



    }



    if (dom.editTaskTime) {



      dom.editTaskTime.addEventListener('keydown', (e) => {



        if (e.key === 'Enter') {



          e.preventDefault();



          saveEditedTask();



        }



      });



    }







    // 2. Focus Timer Controls



    dom.modePills.forEach(pill => {



      pill.addEventListener('click', () => {



        setTimerMode(pill.dataset.mode);



      });



    });







    if (dom.timerStartBtn) {



      dom.timerStartBtn.addEventListener('click', () => {



        if (state.timer.isRunning) {



          pauseTimer();



        } else {



          startTimer();



        }



      });



    }







    if (dom.timerResetBtn) {



      dom.timerResetBtn.addEventListener('click', resetTimer);



    }







    if (dom.applyCustomTimerBtn && dom.customMinutesInput) {



      dom.applyCustomTimerBtn.addEventListener('click', () => {



        setCustomTimerDuration(dom.customMinutesInput.value);



      });



      dom.customMinutesInput.addEventListener('keydown', (e) => {



        if (e.key === 'Enter') {



          e.preventDefault();



          setCustomTimerDuration(dom.customMinutesInput.value);



        }



      });



    }







    if (dom.ambientMusicBtn) {

      dom.ambientMusicBtn.addEventListener('click', (e) => {

        e.stopPropagation();

        toggleAmbientPopover();

      });

    }



    if (dom.closeAmbientPopoverBtn) {

      dom.closeAmbientPopoverBtn.addEventListener('click', (e) => {

        e.stopPropagation();

        closeAmbientPopover();

      });

    }



    if (dom.ambientCatBtns) {

      dom.ambientCatBtns.forEach(btn => {

        btn.addEventListener('click', (e) => {

          e.stopPropagation();

          const cat = btn.dataset.cat || btn.dataset.category;

          if (cat) filterAmbientCategory(cat);

        });

      });

    }



    if (dom.ambientSoundBtns) {

      dom.ambientSoundBtns.forEach(btn => {

        btn.addEventListener('click', (e) => {

          e.stopPropagation();

          const sound = btn.dataset.sound;

          if (sound) selectAmbientSound(sound);

        });

      });

    }



    if (dom.ambientVolumeSlider) {

      dom.ambientVolumeSlider.addEventListener('input', (e) => {

        const val = parseFloat(e.target.value);

        e.target.style.setProperty('--volume-pct', val + '%');

        setAmbientVolume(val / 100);

      });

    }



    document.addEventListener('keydown', (e) => {

      if (e.key === 'Escape') {

        if (dom.ambientSoundPopover && (dom.ambientSoundPopover.classList.contains('open') || dom.ambientSoundPopover.style.display === 'flex')) {

          closeAmbientPopover();

        }

        if (dom.notifDropdown && dom.notifDropdown.classList.contains('show')) {

          closeNotificationDropdown();

        }

        if (dom.profileDropdown && dom.profileDropdown.classList.contains('show')) {

          closeProfileDropdown();

        }

        if (dom.avatarCropModal && dom.avatarCropModal.classList.contains('show')) {

          closeAvatarCropModal();

        }

      }

    });



    if (dom.ambientPlayPauseBtn) {

      dom.ambientPlayPauseBtn.addEventListener('click', (e) => {

        e.stopPropagation();

        toggleAmbientPlayback();

      });

    }



    if (dom.ambientStopBtn) {

      dom.ambientStopBtn.addEventListener('click', (e) => {

        e.stopPropagation();

        stopAmbientSound();

      });

    }



    // Ambient sound backdrop close is handled by the unified .modal-backdrop mousedown/mouseup controller



    const breatheTrigger = dom.breatheBtn || dom.ambientBreatheBtn;

    if (breatheTrigger) {

      breatheTrigger.addEventListener('click', (e) => {

        e.stopPropagation();

        if (dom.breatheModal) {

          dom.breatheModal.classList.add('show');

          dom.breatheModal.setAttribute('aria-hidden', 'false');

          startBreathingCycle();

        }

      });

    }



    if (dom.breatheToggleBtn) {

      dom.breatheToggleBtn.addEventListener('click', (e) => {

        e.stopPropagation();

        toggleBreathingCycle();

      });

    }



    if (dom.breatheCloseBtn && dom.breatheModal) {

      dom.breatheCloseBtn.addEventListener('click', (e) => {

        e.stopPropagation();

        dom.breatheModal.classList.remove('show');

        dom.breatheModal.setAttribute('aria-hidden', 'true');

        stopBreathingCycle();

      });

    }



    if (dom.closeBreatheModal && dom.breatheModal) {

      dom.closeBreatheModal.addEventListener('click', (e) => {

        e.stopPropagation();

        dom.breatheModal.classList.remove('show');

        dom.breatheModal.setAttribute('aria-hidden', 'true');

        stopBreathingCycle();

      });

    }







    // 3. Motivational Quote Events



    if (dom.quoteRefreshBtn) {



      dom.quoteRefreshBtn.addEventListener('click', (e) => {



        e.stopPropagation();



        renderDailyQuote(true);






      });



    }







    if (dom.quoteCard) {



      dom.quoteCard.addEventListener('click', () => {



        renderDailyQuote(true);



      });



    }







    // 4. Habits Events



    if (dom.habitsList) {



      dom.habitsList.addEventListener('click', (e) => {



        const toggle = e.target.closest('.habit-toggle');



        const editBtn = e.target.closest('.edit-habit-btn');



        const delBtn = e.target.closest('.delete-habit-btn');







        if (toggle) {



          handleHabitToggle(toggle.dataset.id);



        } else if (editBtn) {



          openEditHabitModal(editBtn.dataset.id);



        } else if (delBtn) {



          handleHabitDelete(delBtn.dataset.id);



        }



      });



    }







    function submitQuickHabit() {
      if (!dom.quickHabitInput) return;
      const name = dom.quickHabitInput.value.trim();
      const cat = dom.quickHabitCategory ? dom.quickHabitCategory.value : 'wellness';
      const freq = (dom.quickHabitFrequency && dom.quickHabitFrequency.value) || 'daily';

      if (name) {
        const created = addNewHabit(name, cat, freq);
        if (created) {
          dom.quickHabitInput.value = '';
          if (dom.quickHabitInlineForm) {
            dom.quickHabitInlineForm.classList.remove('active');
          }
        }
      } else {
        if (dom.quickHabitInlineForm) {
          dom.quickHabitInlineForm.classList.add('active');
        }
        dom.quickHabitInput.focus();
      }
    }

    if (dom.openAddHabitBtn) {
      dom.openAddHabitBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (dom.quickHabitInput && dom.quickHabitInput.value.trim()) {
          submitQuickHabit();
        } else {
          openEditHabitModal(null);
        }
      });
    }

    if (dom.quickHabitInlineForm) {
      dom.quickHabitInlineForm.addEventListener('submit', (e) => {
        e.preventDefault();
        submitQuickHabit();
      });
    }

    if (dom.quickHabitInput) {
      dom.quickHabitInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitQuickHabit();
        }
      });
    }








    if (dom.aiSuggestHabitsBtn) {



      dom.aiSuggestHabitsBtn.addEventListener('click', () => {

        handleAiPrompt('Suggest habits', '🌿 Suggest Habits');



        // Scroll smoothly to AI chatbox



        const chatCard = document.getElementById('aiChatboxCard');



        if (chatCard) {



          chatCard.scrollIntoView({ behavior: 'smooth', block: 'center' });



        }



      });



    }







    if (dom.closeHabitModal) dom.closeHabitModal.addEventListener('click', closeHabitModal);



    if (dom.cancelHabitModalBtn) dom.cancelHabitModalBtn.addEventListener('click', closeHabitModal);



    let isSavingHabit = false;
    function handleHabitSubmit(e) {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      if (isSavingHabit) return;
      isSavingHabit = true;
      saveEditedHabit();
      setTimeout(() => { isSavingHabit = false; }, 300);
    }

    if (dom.habitModalForm) {
      dom.habitModalForm.addEventListener('submit', handleHabitSubmit);
    }
    const saveHabitBtn = document.getElementById('saveHabitModalBtn');
    if (saveHabitBtn) {
      saveHabitBtn.addEventListener('click', handleHabitSubmit);
    }







    // 5. In-Card AI Chatbox Events



    setupAiChatDelegation(dom.cardAiChatMessages);



    setupAiChatDelegation(dom.aiChatMessages);







    function handleChipActivation(chip, inputElem) {

      if (!chip || state.isAiLoading || state.aiRetryingRequestId) return;

      const rawPrompt = chip.dataset.prompt || chip.dataset.template || chip.textContent.trim();

      const chipText = chip.textContent.trim();

      const userTyped = inputElem && inputElem.value ? inputElem.value.trim() : '';



      clearAndResetChatInputs();



      const isBreakDown = rawPrompt.toLowerCase().includes('break down') || chipText.toLowerCase().includes('break down');

      const isHabitChip = rawPrompt.toLowerCase().includes('suggest habit') || chipText.toLowerCase().includes('suggest habit');



      if (isBreakDown) {

        if (userTyped) {

          handleAiPrompt(`Break down my goal: ${userTyped}`, `🎯 Break Down a Goal: ${userTyped}`);

        } else {

          handleAiPrompt('Break down my goal', '🎯 Break Down a Goal');

        }

      } else if (isHabitChip) {

        if (userTyped) {

          handleAiPrompt(`Suggest daily habits for: ${userTyped}`, `🌿 Suggest Habits for: ${userTyped}`);

        } else {

          handleAiPrompt('Suggest habits', '🌿 Suggest Habits');

        }

      } else {

        const prompt = userTyped ? `${rawPrompt} ${userTyped}` : rawPrompt;

        handleAiPrompt(prompt);

      }

    }



    if (dom.cardAiChips) {



      dom.cardAiChips.addEventListener('click', (e) => {



        const chip = e.target.closest('.ai-card-chip, .ai-chip');



        if (chip) {



          handleChipActivation(chip, dom.cardAiChatInput);



        }



      });



    }







    if (dom.modalAiChips) {



      dom.modalAiChips.addEventListener('click', (e) => {



        const chip = e.target.closest('.ai-card-chip, .ai-chip');



        if (chip) {



          handleChipActivation(chip, dom.aiChatInput);



        }



      });



    }







    setupChatTextareaBehavior(dom.cardAiChatInput, dom.cardAiChatForm);
    setupChatTextareaBehavior(dom.aiChatInput, dom.aiChatForm);

    if (dom.cardAiChatForm) {

      dom.cardAiChatForm.addEventListener('submit', (e) => {

        e.preventDefault();

        if (state.isAiLoading || state.aiRetryingRequestId) return;

        const text = dom.cardAiChatInput ? dom.cardAiChatInput.value.trim() : '';

        if (text) {

          clearAndResetChatInputs();

          handleAiPrompt(text);

        }

      });

    }

    if (dom.aiChatForm) {

      dom.aiChatForm.addEventListener('submit', (e) => {

        e.preventDefault();

        if (state.isAiLoading || state.aiRetryingRequestId) return;

        const text = dom.aiChatInput ? dom.aiChatInput.value.trim() : '';

        if (text) {

          clearAndResetChatInputs();

          handleAiPrompt(text);

        }

      });

    }

    let lastAiChatOpener = null;

    function openAiChatModal(opener) {

      if (!dom.aiChatModal) return;

      lastAiChatOpener = opener || document.activeElement;

      if (dom.cardAiChatInput && dom.aiChatInput && dom.aiChatInput.value !== dom.cardAiChatInput.value) {
        dom.aiChatInput.value = dom.cardAiChatInput.value;
      }

      dom.aiChatModal.classList.add('show');

      dom.aiChatModal.setAttribute('aria-hidden', 'false');

      renderAiChatbox();

      renderMyChatsList();

      renderCurrentChatTitle();

      if (dom.aiChatInput) {
        resizeChatTextarea(dom.aiChatInput);
        dom.aiChatInput.focus();
        setTimeout(() => {
          if (dom.aiChatModal && dom.aiChatModal.classList.contains('show') && dom.aiChatInput) {
            resizeChatTextarea(dom.aiChatInput);
            dom.aiChatInput.focus();
          }
        }, 50);
      }

    }

    function closeAiChatModalFunc() {

      if (!dom.aiChatModal) return;

      if (dom.aiChatInput && dom.cardAiChatInput && dom.cardAiChatInput.value !== dom.aiChatInput.value) {
        dom.cardAiChatInput.value = dom.aiChatInput.value;
      }

      dom.aiChatModal.classList.remove('show');

      dom.aiChatModal.setAttribute('aria-hidden', 'true');

      if (dom.cardAiChatInput) {
        resizeChatTextarea(dom.cardAiChatInput);
      }

      if (lastAiChatOpener && typeof lastAiChatOpener.focus === 'function' && document.body.contains(lastAiChatOpener)) {

        lastAiChatOpener.focus();

      } else if (dom.cardAiChatInput) {

        dom.cardAiChatInput.focus();

      }

    }

    if (dom.newCardAiChatBtn) {

      dom.newCardAiChatBtn.addEventListener('click', () => {

        startNewConversation();

        if (dom.cardAiChatInput) {
          resizeChatTextarea(dom.cardAiChatInput);
          dom.cardAiChatInput.focus();
        }

      });

    }

    if (dom.expandCardAiChatBtn) {

      dom.expandCardAiChatBtn.addEventListener('click', () => {

        state.isAiSidebarCollapsed = false;

        if (dom.aiChatsSidebar) dom.aiChatsSidebar.classList.remove('collapsed');

        openAiChatModal(dom.expandCardAiChatBtn);

      });

    }

    if (dom.minimizeAiChatModal) {

      dom.minimizeAiChatModal.addEventListener('click', closeAiChatModalFunc);

    }

    if (dom.closeAiChatModal) {

      dom.closeAiChatModal.addEventListener('click', closeAiChatModalFunc);

    }

    if (dom.clearAiChatModalBtn) {

      dom.clearAiChatModalBtn.addEventListener('click', () => {

        clearActiveConversation();

      });

    }



    if (dom.toggleAiSidebarBtn) {

      dom.toggleAiSidebarBtn.addEventListener('click', () => {

        state.isAiSidebarCollapsed = !state.isAiSidebarCollapsed;

        if (dom.aiChatsSidebar) {

          dom.aiChatsSidebar.classList.toggle('collapsed', state.isAiSidebarCollapsed);

        }

      });

    }



    if (dom.aiNewChatBtn) {

      dom.aiNewChatBtn.addEventListener('click', () => {

        startNewConversation();

      });

    }



    if (dom.aiChatsSearchInput) {

      dom.aiChatsSearchInput.addEventListener('input', (e) => {

        state.aiSearchQuery = e.target.value;

        if (dom.aiChatsSearchClearBtn) {

          dom.aiChatsSearchClearBtn.style.display = state.aiSearchQuery ? 'block' : 'none';

        }

        renderMyChatsList();

      });

    }



    if (dom.aiChatsSearchClearBtn) {

      dom.aiChatsSearchClearBtn.addEventListener('click', () => {

        if (dom.aiChatsSearchInput) dom.aiChatsSearchInput.value = '';

        state.aiSearchQuery = '';

        dom.aiChatsSearchClearBtn.style.display = 'none';

        renderMyChatsList();

        if (dom.aiChatsSearchInput) dom.aiChatsSearchInput.focus();

      });

    }



    // AI Habit Preview Modal Listeners

    if (dom.closeAiHabitPreviewModal) {

      dom.closeAiHabitPreviewModal.addEventListener('click', closeAiHabitPreviewModal);

    }

    if (dom.cancelAiHabitPreviewBtn) {

      dom.cancelAiHabitPreviewBtn.addEventListener('click', closeAiHabitPreviewModal);

    }

    if (dom.aiHabitPreviewAddBtn) {

      dom.aiHabitPreviewAddBtn.addEventListener('click', () => {

        if (!currentPreviewHabitPlan) currentPreviewHabitPlan = { habits: [] };

        currentPreviewHabitPlan.habits.push({

          name: '',

          category: 'wellness',

          frequency: 'daily'

        });

        renderAiHabitPreviewRows();

        const inputs = dom.aiHabitPreviewList.querySelectorAll('.ai-preview-habit-name-input');

        if (inputs.length > 0) {

          const last = inputs[inputs.length - 1];

          last.focus();

        }

      });

    }

    if (dom.aiHabitPreviewList) {

      dom.aiHabitPreviewList.addEventListener('click', (e) => {

        const removeBtn = e.target.closest('.ai-preview-habit-remove-btn');

        if (removeBtn) {

          const row = removeBtn.closest('.ai-preview-habit-row');

          if (row && currentPreviewHabitPlan) {

            const idx = parseInt(row.dataset.idx, 10);

            currentPreviewHabitPlan.habits.splice(idx, 1);

            renderAiHabitPreviewRows();

          }

        }

      });

    }

    if (dom.aiHabitPreviewForm) {

      dom.aiHabitPreviewForm.addEventListener('submit', (e) => {

        e.preventDefault();

        saveConfirmedAiHabits();

      });

    }



    // AI Journey Preview Modal Listeners

    if (dom.closeAiJourneyPreviewModal) {

      dom.closeAiJourneyPreviewModal.addEventListener('click', closeAiJourneyPreviewModal);

    }

    if (dom.cancelAiJourneyPreviewBtn) {

      dom.cancelAiJourneyPreviewBtn.addEventListener('click', closeAiJourneyPreviewModal);

    }

    if (dom.aiJourneyPreviewAddStepBtn) {

      dom.aiJourneyPreviewAddStepBtn.addEventListener('click', () => {

        if (!currentPreviewJourneyPlan) currentPreviewJourneyPlan = { title: 'New Journey', steps: [] };

        currentPreviewJourneyPlan.steps.push({

          title: '',

          description: ''

        });

        renderAiJourneyPreviewSteps();

        const inputs = dom.aiJourneyPreviewStepsList.querySelectorAll('.ai-preview-step-input');

        if (inputs.length > 0) {

          const last = inputs[inputs.length - 1];

          last.focus();

        }

      });

    }

    if (dom.aiJourneyPreviewStepsList) {

      dom.aiJourneyPreviewStepsList.addEventListener('click', (e) => {

        const removeBtn = e.target.closest('.ai-preview-step-remove-btn');

        if (removeBtn) {

          const row = removeBtn.closest('.ai-preview-step-row');

          if (row && currentPreviewJourneyPlan) {

            const idx = parseInt(row.dataset.idx, 10);

            currentPreviewJourneyPlan.steps.splice(idx, 1);

            renderAiJourneyPreviewSteps();

          }

        }

      });

    }

    if (dom.aiJourneyPreviewForm) {

      dom.aiJourneyPreviewForm.addEventListener('submit', (e) => {

        e.preventDefault();

        saveConfirmedAiJourney();

      });

    }



    // Ask AI Button in Tasks Header (Opens existing expanded Waylo AI modal)

    if (dom.openAiChatBtn) {

      dom.openAiChatBtn.addEventListener('click', () => {

        openAiChatModal(dom.openAiChatBtn);

      });

    }







    // Welcome & Profile Modals



    if (dom.welcomeNameForm) {



      dom.welcomeNameForm.addEventListener('submit', (e) => {



        e.preventDefault();



        const name = dom.welcomeNameInput.value.trim();



        if (name) {



          saveProfileName(name);



          dom.welcomeModal.classList.remove('show');



          dom.welcomeModal.setAttribute('aria-hidden', 'true');



        }



      });



    }







    // Notifications Dropdown listeners

    if (dom.notifBtn) {

      dom.notifBtn.addEventListener('click', (e) => {

        e.stopPropagation();

        toggleNotificationDropdown();

      });

    }



    if (dom.markAllReadBtn) {

      dom.markAllReadBtn.addEventListener('click', (e) => {

        e.stopPropagation();

        markAllNotificationsRead();

      });

    }



    if (dom.clearReadNotifsBtn) {

      dom.clearReadNotifsBtn.addEventListener('click', (e) => {

        e.stopPropagation();

        clearReadNotifications();

      });

    }



    if (dom.notifList) {

      dom.notifList.addEventListener('click', (e) => {

        const dismissBtn = e.target.closest('.notif-dismiss-btn');

        if (dismissBtn) {

          e.stopPropagation();

          const id = dismissBtn.dataset.dismissId;

          dismissNotification(id);

          return;

        }



        const item = e.target.closest('.notif-item');

        if (item) {

          const id = item.dataset.notifId;

          handleNotificationClick(id);

        }

      });

    }



    // Profile Dropdown listeners

    if (dom.userProfileBtn) {

      dom.userProfileBtn.addEventListener('click', (e) => {

        e.stopPropagation();

        toggleProfileDropdown();

      });

    }



    if (dom.menuChangePictureBtn) {

      dom.menuChangePictureBtn.addEventListener('click', (e) => {

        e.stopPropagation();

        closeProfileDropdown();

        if (dom.avatarFileInput) dom.avatarFileInput.click();

      });

    }



    if (dom.avatarFileInput) {

      dom.avatarFileInput.addEventListener('change', handleAvatarFileSelected);

    }



    if (dom.menuEditNameBtn) {

      dom.menuEditNameBtn.addEventListener('click', (e) => {

        e.stopPropagation();

        closeProfileDropdown();

        openEditProfileModal();

      });

    }



    if (dom.menuRemovePictureBtn) {

      dom.menuRemovePictureBtn.addEventListener('click', (e) => {

        e.stopPropagation();

        removeProfilePicture();

      });

    }

    if (dom.menuImportLegacyBtn) {
      dom.menuImportLegacyBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeProfileDropdown();
        openLegacyImportModal();
      });
    }

    if (dom.closeLegacyImportModalBtn) {
      dom.closeLegacyImportModalBtn.addEventListener('click', closeLegacyImportModal);
    }

    if (dom.cancelLegacyImportBtn) {
      dom.cancelLegacyImportBtn.addEventListener('click', closeLegacyImportModal);
    }

    if (dom.confirmLegacyImportBtn) {
      dom.confirmLegacyImportBtn.addEventListener('click', () => {
        runLegacyMigrationImport({ retryOnlyFailed: false });
      });
    }

    if (dom.retryLegacyImportBtn) {
      dom.retryLegacyImportBtn.addEventListener('click', () => {
        runLegacyMigrationImport({ retryOnlyFailed: true });
      });
    }

    if (dom.legacyImportModal) {
      dom.legacyImportModal.addEventListener('click', (e) => {
        if (e.target === dom.legacyImportModal) {
          closeLegacyImportModal();
        }
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && dom.legacyImportModal && dom.legacyImportModal.classList.contains('show')) {
        closeLegacyImportModal();
      }
    });



    // Avatar Crop Modal Viewport & Slider listeners
    if (dom.avatarCropViewport) {
      const onCropPointerDown = (e) => {
        if (!state.avatarCrop || !state.avatarCrop.img) return;
        if (e.button !== undefined && e.button !== 0) return; // Only main button or touch

        e.preventDefault();

        state.avatarCrop.isDragging = true;
        state.avatarCrop.dragPointerId = e.pointerId;

        const rect = dom.avatarCropViewport.getBoundingClientRect();
        const scaleRatio = rect.width > 0 ? (rect.width / 200) : 1;
        state.avatarCrop.scaleRatio = scaleRatio;

        state.avatarCrop.startPointerX = e.clientX;
        state.avatarCrop.startPointerY = e.clientY;
        state.avatarCrop.startOffsetX = state.avatarCrop.offsetX || 0;
        state.avatarCrop.startOffsetY = state.avatarCrop.offsetY || 0;

        const captureTarget = e.currentTarget || dom.avatarCropViewport;
        try {
          if (captureTarget && captureTarget.setPointerCapture && e.pointerId !== undefined) {
            captureTarget.setPointerCapture(e.pointerId);
          }
        } catch (err) {}

        window.addEventListener('pointermove', onCropPointerMove, { passive: false });
        window.addEventListener('pointerup', onCropPointerUp, { passive: false });
        window.addEventListener('pointercancel', onCropPointerUp, { passive: false });

        dom.avatarCropViewport.classList.add('is-dragging');
        if (dom.avatarCropStageContainer) {
          dom.avatarCropStageContainer.classList.add('is-dragging');
        }
      };

      const onCropPointerMove = (e) => {
        if (!state.avatarCrop || !state.avatarCrop.isDragging) return;
        if (state.avatarCrop.dragPointerId !== undefined && e.pointerId !== undefined && e.pointerId !== state.avatarCrop.dragPointerId) return;

        e.preventDefault();

        const dxScreen = e.clientX - state.avatarCrop.startPointerX;
        const dyScreen = e.clientY - state.avatarCrop.startPointerY;
        const scaleRatio = state.avatarCrop.scaleRatio || 1;

        state.avatarCrop.offsetX = state.avatarCrop.startOffsetX + (dxScreen / scaleRatio);
        state.avatarCrop.offsetY = state.avatarCrop.startOffsetY + (dyScreen / scaleRatio);

        clampCropOffsets();
        updateCropTransform();
      };

      const onCropPointerUp = (e) => {
        if (!state.avatarCrop || !state.avatarCrop.isDragging) return;
        if (state.avatarCrop.dragPointerId !== undefined && e.pointerId !== undefined && e.pointerId !== state.avatarCrop.dragPointerId) return;

        state.avatarCrop.isDragging = false;
        const captureTarget = e.currentTarget || dom.avatarCropViewport;
        try {
          if (captureTarget && captureTarget.releasePointerCapture && e.pointerId !== undefined) {
            captureTarget.releasePointerCapture(e.pointerId);
          }
        } catch (err) {}
        try {
          if (dom.avatarCropViewport && dom.avatarCropViewport.releasePointerCapture && e.pointerId !== undefined) {
            dom.avatarCropViewport.releasePointerCapture(e.pointerId);
          }
        } catch (err) {}

        window.removeEventListener('pointermove', onCropPointerMove);
        window.removeEventListener('pointerup', onCropPointerUp);
        window.removeEventListener('pointercancel', onCropPointerUp);

        if (dom.avatarCropViewport) dom.avatarCropViewport.classList.remove('is-dragging');
        if (dom.avatarCropStageContainer) dom.avatarCropStageContainer.classList.remove('is-dragging');
      };

      dom.avatarCropViewport.addEventListener('pointerdown', onCropPointerDown);
      if (dom.avatarCropStageContainer) {
        dom.avatarCropStageContainer.addEventListener('pointerdown', onCropPointerDown);
      }

      // Prevent native browser image drag-and-drop
      dom.avatarCropViewport.addEventListener('dragstart', (e) => e.preventDefault());
      if (dom.avatarCropStageContainer) {
        dom.avatarCropStageContainer.addEventListener('dragstart', (e) => e.preventDefault());
      }
      if (dom.avatarCropImage) {
        dom.avatarCropImage.addEventListener('dragstart', (e) => e.preventDefault());
      }

      // Smooth mouse wheel zoom support
      dom.avatarCropViewport.addEventListener('wheel', (e) => {
        if (!state.avatarCrop) return;
        e.preventDefault();
        const zoomStep = e.deltaY < 0 ? 0.08 : -0.08;
        const newZoom = Math.max(1, Math.min(3, state.avatarCrop.zoom + zoomStep));
        if (Math.abs(newZoom - state.avatarCrop.zoom) > 0.001) {
          state.avatarCrop.zoom = Math.round(newZoom * 100) / 100;
          if (dom.avatarZoomSlider) {
            dom.avatarZoomSlider.value = state.avatarCrop.zoom;
            const min = parseFloat(dom.avatarZoomSlider.min) || 1;
            const max = parseFloat(dom.avatarZoomSlider.max) || 3;
            const pct = Math.max(0, Math.min(100, ((state.avatarCrop.zoom - min) / (max - min)) * 100));
            dom.avatarZoomSlider.style.background = `linear-gradient(to right, #9373C8 0%, #9373C8 ${pct}%, #E8E2F2 ${pct}%, #E8E2F2 100%)`;
          }
          clampCropOffsets();
          updateCropTransform();
        }
      }, { passive: false });
    }

    if (dom.avatarZoomSlider) {
      dom.avatarZoomSlider.addEventListener('input', (e) => {
        if (!state.avatarCrop) return;
        state.avatarCrop.zoom = parseFloat(e.target.value) || 1;
        clampCropOffsets();
        updateCropTransform();
        const val = parseFloat(e.target.value) || 1;
        const min = parseFloat(e.target.min) || 1;
        const max = parseFloat(e.target.max) || 3;
        const pct = Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100));
        e.target.style.background = `linear-gradient(to right, #9373C8 0%, #9373C8 ${pct}%, #E8E2F2 ${pct}%, #E8E2F2 100%)`;
      });
    }

    if (dom.saveAvatarCropBtn) dom.saveAvatarCropBtn.addEventListener('click', saveCroppedAvatar);

    if (dom.cancelAvatarCropBtn) dom.cancelAvatarCropBtn.addEventListener('click', closeAvatarCropModal);

    if (dom.closeAvatarCropModalBtn) dom.closeAvatarCropModalBtn.addEventListener('click', closeAvatarCropModal);



    // Close Dropdowns on Click Outside

    document.addEventListener('click', (e) => {

      if (dom.notifDropdown && dom.notifDropdown.classList.contains('show')) {

        const isClickInside = dom.notifDropdown.contains(e.target) || (dom.notifBtn && dom.notifBtn.contains(e.target));

        if (!isClickInside) closeNotificationDropdown();

      }

      if (dom.profileDropdown && dom.profileDropdown.classList.contains('show')) {

        const isClickInside = dom.profileDropdown.contains(e.target) || (dom.userProfileBtn && dom.userProfileBtn.contains(e.target));

        if (!isClickInside) closeProfileDropdown();

      }

    });



    if (dom.mobileProfileBtn) dom.mobileProfileBtn.addEventListener('click', openEditProfileModal);



    if (dom.closeEditProfileModal) dom.closeEditProfileModal.addEventListener('click', closeEditProfileModal);



    if (dom.cancelEditProfileBtn) dom.cancelEditProfileBtn.addEventListener('click', closeEditProfileModal);

    syncPersonalizedAiToggles();
    ['dropdownPersonalizedAiToggle', 'modalPersonalizedAiToggle'].forEach(elId => {
      const el = document.getElementById(elId);
      if (el) {
        el.addEventListener('change', (e) => {
          setPersonalizedAiEnabled(!!e.target.checked);
        });
      }
    });



    if (dom.viewDailyActivityBtn) {

      dom.viewDailyActivityBtn.addEventListener('click', () => {

        openDailyActivityModal(state.selectedWeeklyDay);

      });

    }

    if (dom.closeDailyActivityModalBtn) {

      dom.closeDailyActivityModalBtn.addEventListener('click', closeDailyActivityModal);

    }

    if (dom.closeDailyActivityBtn) {

      dom.closeDailyActivityBtn.addEventListener('click', closeDailyActivityModal);

    }



    if (dom.editProfileForm) {



      dom.editProfileForm.addEventListener('submit', (e) => {



        e.preventDefault();



        const name = dom.editProfileNameInput.value.trim();



        if (name) {



          saveProfileName(name);



          closeEditProfileModal();



        }



      });



    }







    // Milestone Popover Tooltips



    const milestoneNodes = document.querySelectorAll('.milestone-node');



    milestoneNodes.forEach(node => {



      node.addEventListener('click', (e) => {



        e.stopPropagation();



        const step = parseInt(node.dataset.node, 10);



        const data = MILESTONES_DATA.find(m => m.id === step);



        if (!data || !dom.milestonePopover) return;







        dom.popoverStepNum.textContent = `Step ${data.id}`;



        dom.popoverTitle.textContent = data.name;



        dom.popoverDesc.textContent = data.desc;



        dom.popoverTip.textContent = `Target: ${Math.round(data.threshold * 100)}% progress`;







        const total = state.tasks.length;



        const completed = state.tasks.filter(t => t.completed).length;



        const ratio = total === 0 ? 0 : completed / total;



        const isCompleted = ratio >= data.threshold;







        dom.popoverStatusBadge.textContent = isCompleted ? 'Completed' : 'Upcoming';



        dom.popoverStatusBadge.className = `popover-status-badge ${isCompleted ? 'completed' : 'upcoming'}`;







        const rect = node.getBoundingClientRect();



        const containerRect = dom.mountainHeroCard.getBoundingClientRect();







        const popoverLeft = rect.left - containerRect.left + rect.width / 2;



        const popoverTop = rect.top - containerRect.top - 12;







        dom.milestonePopover.style.left = popoverLeft + 'px';



        dom.milestonePopover.style.top = popoverTop + 'px';



        dom.milestonePopover.classList.add('visible');



      });



    });







    if (dom.popoverCloseBtn) {



      dom.popoverCloseBtn.addEventListener('click', () => {



        if (dom.milestonePopover) dom.milestonePopover.classList.remove('visible');



      });



    }







    document.addEventListener('click', (e) => {



      if (dom.milestonePopover && !dom.milestonePopover.contains(e.target) && !e.target.closest('.milestone-node')) {



        dom.milestonePopover.classList.remove('visible');



      }



    });







    // Global Search Triggers (Desktop Header & Mobile Topbar)



    document.querySelectorAll('.search-trigger').forEach(btn => {



      btn.addEventListener('click', (e) => {



        e.preventDefault();



        openSearchModal(btn);



      });



    });







    // Global Search Modal Input & Keyboard / Clear Events
    if (dom.searchModalInput) {
      dom.searchModalInput.addEventListener('input', (e) => {
        const val = e.target.value;
        if (dom.searchClearBtn) {
          dom.searchClearBtn.style.display = (val && val.trim()) ? 'inline-flex' : 'none';
        }
        renderSearchResults(val);
      });

      dom.searchModalInput.addEventListener('keydown', (e) => {
        const items = dom.searchResultsList ? Array.from(dom.searchResultsList.querySelectorAll('.search-result-item')) : [];

        if (e.key === 'Escape') {
          e.preventDefault();
          closeSearchModal();
          return;
        }

        if (items.length === 0) return;

        if (e.key === 'ArrowDown') {
          e.preventDefault();
          activeSearchResultIndex = (activeSearchResultIndex + 1) % items.length;
          updateSelectedSearchResult(items);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          activeSearchResultIndex = (activeSearchResultIndex - 1 + items.length) % items.length;
          updateSelectedSearchResult(items);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const targetIndex = activeSearchResultIndex >= 0 ? activeSearchResultIndex : 0;
          if (items[targetIndex]) {
            items[targetIndex].click();
          }
        }
      });
    }

    if (dom.searchClearBtn) {
      dom.searchClearBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (dom.searchModalInput) {
          dom.searchModalInput.value = '';
          dom.searchModalInput.focus();
        }
        dom.searchClearBtn.style.display = 'none';
        renderSearchResults('');
      });
    }

    if (dom.searchEscHint) {
      dom.searchEscHint.addEventListener('click', () => closeSearchModal());
    } else {
      const searchEscKbd = dom.searchModal?.querySelector('.kbd-shortcut');
      if (searchEscKbd) {
        searchEscKbd.style.cursor = 'pointer';
        searchEscKbd.title = 'Close search (ESC)';
        searchEscKbd.addEventListener('click', () => closeSearchModal());
      }
    }

    // Keep background dashboard & header controls non-interactive whenever ANY modal is open
    const modalLayerObserver = new MutationObserver(() => {
      syncBackgroundModalInteractivity();
    });
    document.querySelectorAll('.modal-backdrop').forEach(modal => {
      modalLayerObserver.observe(modal, { attributes: true, attributeFilter: ['class'] });
    });

    // Robust modal backdrop close: require BOTH mousedown and mouseup on backdrop itself.



    // This prevents accidental closing when dragging text selections or interacting with dropdowns.



    document.querySelectorAll('.modal-backdrop').forEach(modal => {



      let isBackdropTarget = false;



      modal.addEventListener('mousedown', (e) => {



        isBackdropTarget = (e.target === modal);



      });



      modal.addEventListener('mouseup', (e) => {



        if (isBackdropTarget && e.target === modal) {



          if (modal === dom.searchModal) {

            closeSearchModal();

          } else if (modal === dom.aiChatModal) {

            closeAiChatModalFunc();

          } else if (modal === dom.dailyActivityModal) {

            closeDailyActivityModal();

          } else if (modal === dom.ambientSoundModalBackdrop) {

            closeAmbientPopover();

          } else {

            modal.classList.remove('show');



            modal.setAttribute('aria-hidden', 'true');



            stopBreathingCycle();



          }



        }



        isBackdropTarget = false;



      });



    });







    // Prevent clicks and mousedowns inside any modal card from bubbling to backdrop



    document.querySelectorAll('.modal-card').forEach(card => {



      card.addEventListener('click', (e) => e.stopPropagation());



      card.addEventListener('mousedown', (e) => e.stopPropagation());



    });







    document.addEventListener('keydown', (e) => {



      // Global Search Keyboard Shortcuts: Ctrl+K or Cmd+K



      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {



        e.preventDefault();



        if (dom.searchModal && dom.searchModal.classList.contains('show')) {



          closeSearchModal();



        } else {



          openSearchModal();



        }



        return;



      }







      if (e.key === 'Escape') {



        const isSearchOpen = dom.searchModal && dom.searchModal.classList.contains('show');

        if (isSearchOpen) {

          closeSearchModal();

          return;

        }

        const isAiChatOpen = dom.aiChatModal && dom.aiChatModal.classList.contains('show');

        if (isAiChatOpen) {

          closeAiChatModalFunc();

          return;

        }

        const isDailyActivityOpen = dom.dailyActivityModal && dom.dailyActivityModal.classList.contains('show');

        if (isDailyActivityOpen) {

          closeDailyActivityModal();

          return;

        }

        if (dom.ambientSoundModalBackdrop && dom.ambientSoundModalBackdrop.classList.contains('show')) {

          closeAmbientPopover();

        }

        document.querySelectorAll('.modal-backdrop.show').forEach(modal => {



          modal.classList.remove('show');



          modal.setAttribute('aria-hidden', 'true');



          stopBreathingCycle();



        });



        if (dom.milestonePopover) dom.milestonePopover.classList.remove('visible');



      }



    });







    // Sidebar Navigation Interactions



    const navLinks = document.querySelectorAll('.sidebar-nav .nav-link');



    navLinks.forEach(link => {



      link.addEventListener('click', (e) => {



        const page = link.dataset.page;



        navLinks.forEach(l => {



          l.classList.remove('active');



          l.removeAttribute('aria-current');



        });



        link.classList.add('active');



        link.setAttribute('aria-current', 'page');







        if (page === 'home') {



          window.scrollTo({ top: 0, behavior: 'smooth' });



        } else if (page === 'tasks') {



          document.getElementById('tasksCard')?.scrollIntoView({ behavior: 'smooth', block: 'center' });



          document.getElementById('quickTaskInput')?.focus();



        } else if (page === 'journey') {



          document.getElementById('mountainHeroCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' });



        } else if (page === 'focus') {



          document.getElementById('focusCard')?.scrollIntoView({ behavior: 'smooth', block: 'center' });



        } else if (page === 'habits') {



          document.getElementById('habitsCard')?.scrollIntoView({ behavior: 'smooth', block: 'center' });



        } else if (page === 'notes') {






        }







        // Close mobile drawer if open



        if (dom.sidebar) dom.sidebar.classList.remove('open');



        if (dom.sidebarBackdrop) dom.sidebarBackdrop.classList.remove('active');



      });



    });







    // Real-Time Date & Time Synchronization Listeners



    // Run sync every 10 seconds



    setInterval(syncDateTimeAndGreeting, 10000);







    // Sync immediately when tab becomes visible or receives focus



    document.addEventListener('visibilitychange', () => {



      if (!document.hidden) {



        syncDateTimeAndGreeting();



      }



    });



    window.addEventListener('focus', syncDateTimeAndGreeting);







    // Window Resize handler to keep explorer aligned to island platform



    let wayloResizeTimer = null;
    let lastHeroWidth = 0;
    window.addEventListener('resize', () => {
      if (wayloResizeTimer) clearTimeout(wayloResizeTimer);
      wayloResizeTimer = setTimeout(() => {
        const container = dom.floatingIslandsContainer || document.getElementById('floatingIslandsContainer') || dom.mountainHeroCard;
        const w = container ? container.clientWidth : 0;
        if (container && Math.abs(w - lastHeroWidth) > 8) {
          lastHeroWidth = w;
          const stepCount = typeof FloatingIslandsEngine.currentStepCount === 'number' ? FloatingIslandsEngine.currentStepCount : 6;
          const targetStep = typeof FloatingIslandsEngine.currentStep === 'number' ? FloatingIslandsEngine.currentStep : 0;
          FloatingIslandsEngine.renderScene(stepCount);
          FloatingIslandsEngine.updatePlatformStates();
          FloatingIslandsEngine.placeExplorerOnPlatform(targetStep);
          FloatingIslandsEngine.updateCameraForStep(targetStep);
        } else {
          const targetStep = typeof FloatingIslandsEngine.currentStep === 'number' ? FloatingIslandsEngine.currentStep : 0;
          FloatingIslandsEngine.placeExplorerOnPlatform(targetStep);
        }
        resizeChatTextarea(dom.cardAiChatInput);
        resizeChatTextarea(dom.aiChatInput);
      }, 100);
    });
    if (false) window.addEventListener('resize', () => {



      FloatingIslandsEngine.placeExplorerOnPlatform(0);



    });



  }







  // ==========================================================================



  // 15. Application Initialization



  // ==========================================================================







  let dashboardDomWired = false;
  let periodicNotifIntervalId = null;

  function resetTransientUiOnSessionChange() {
    if (state.timer && state.timer.intervalId) {
      clearInterval(state.timer.intervalId);
      state.timer.intervalId = null;
    }
    if (state.timer) {
      state.timer.isRunning = false;
      state.timer.targetEndTime = null;
      state.timer.mode = 'pomodoro';
      state.timer.phase = 'focus';
      state.timer.duration = 1500;
      state.timer.remaining = 1500;
      state.timer.currentSessionClientId = null;
      state.timer.isCustomBarOpen = false;
    }
    if (typeof breatheIntervalId !== 'undefined' && breatheIntervalId) {
      clearInterval(breatheIntervalId);
      breatheIntervalId = null;
    }
    if (state.ambientSound && state.ambientSound.audioElement) {
      try {
        state.ambientSound.audioElement.pause();
        state.ambientSound.audioElement.currentTime = 0;
      } catch (_e) {}
    }
    if (state.ambientSound) {
      state.ambientSound.isPlaying = false;
    }
    if (typeof closeProfileDropdown === 'function') closeProfileDropdown();
    if (typeof closeNotificationDropdown === 'function') closeNotificationDropdown();
    if (typeof closeEditProfileModal === 'function') closeEditProfileModal();
    if (dom.welcomeModal) {
      dom.welcomeModal.classList.remove('show');
      dom.welcomeModal.setAttribute('aria-hidden', 'true');
    }
    if (dom.aiChatModal) {
      dom.aiChatModal.classList.remove('show');
      dom.aiChatModal.setAttribute('aria-hidden', 'true');
    }
    if (typeof closeAmbientPopover === 'function') closeAmbientPopover();
    document.querySelectorAll('.modal-backdrop.show').forEach(el => {
      el.classList.remove('show');
      el.setAttribute('aria-hidden', 'true');
    });
    if (typeof syncBackgroundModalInteractivity === 'function') syncBackgroundModalInteractivity();
    legacyImportInFlight = false;
    lastLegacyFailedRecords = [];
    aiRateLimitCooldowns.clear();
    if (dom.menuImportLegacyBtn) dom.menuImportLegacyBtn.style.display = 'none';
    if (typeof clearAndResetChatInputs === 'function') clearAndResetChatInputs();
    resetCloudMutationState();
    if (FloatingIslandsEngine && FloatingIslandsEngine.dismissedJourneyIds) {
      FloatingIslandsEngine.dismissedJourneyIds.clear();
    }
    if (FloatingIslandsEngine && FloatingIslandsEngine.dismissVictoryCelebration) {
      FloatingIslandsEngine.dismissVictoryCelebration();
    }
    state.isAiLoading = false;
    state.selectedWeekOffset = 0;
    state.selectedWeeklyDay = DateUtils.getLocalDateString();
    state.aiRetryingRequestId = null;
    if (typeof setAiLoading === 'function') setAiLoading(false);
    state.aiGeneratedPlans = {};
    state.aiGeneratedHabitPlans = {};
    currentPreviewHabitPlan = null;
    currentPreviewJourneyPlan = null;
  }

  function hydrateWorkspaceFromScopedStorage(defaultDisplayName = null, dbAiPersonalizationEnabled = false) {
    // Tasks, Journeys, Habits, Focus Sessions, activeJourneyId, quickTasksCollapsed, and completions
    // are loaded authoritatively from Supabase after login (never overwritten by local defaults).
    const nextTasks = [];
    const nextJourneys = [];
    const nextActiveJourneyId = null;
    const nextHabits = [];
    const nextAnalytics = { focusSessions: [], taskCompletions: [] };

    const resolvedName = (defaultDisplayName && String(defaultDisplayName).trim()) || null;
    const resolvedPersonalization = dbAiPersonalizationEnabled === true;

    tasks = nextTasks;
    journeys = nextJourneys;
    activeJourneyId = nextActiveJourneyId;
    habits = nextHabits;
    analytics = nextAnalytics;

    state.tasks = nextTasks;
    state.journeys = nextJourneys;
    state.activeJourneyId = nextActiveJourneyId;
    state.habits = nextHabits;
    state.analytics = nextAnalytics;
    state.userName = resolvedName;
    state.userAvatar = null;
    state.userAvatarPath = null;
    state.userAvatarSignedAt = 0;
    state.avatarSignedRetryUsed = false;
    state.avatarRefreshInFlight = false;
    state.notifications = [];
    state.dismissedNotifs = [];
    state.quickTasksCollapsed = false;
    state.aiPersonalizationEnabled = resolvedPersonalization;
    state.aiSearchQuery = '';
    state.selectedWeeklyDay = DateUtils.getLocalDateString();
    state.completedJourneysCollapsed = true;

    // Conversations & messages are loaded authoritatively from Supabase in syncTasksAndJourneysFromSupabase
    const initConv = createNewConversationObj('New Conversation', { persistedInCloud: false });
    state.conversations = [initConv];
    state.activeConversationId = initConv.id;
    state.chatMessages = initConv.messages;
  }

  function renderAuthenticatedDashboard() {
    refreshIcons();
    syncDateTimeAndGreeting();
    updateUserAvatar();
    syncPersonalizedAiToggles();
    applyQuickTasksCollapsedUi();
    renderNotifications();
    updateNotifBadge();
    renderDailyQuote();
    renderTasks();
    renderHabits();
    renderWeeklyAnalytics();
    renderAiChatbox();
    renderMyChatsList();
    renderCurrentChatTitle();
    updateTimerDisplay();
    FloatingIslandsEngine.renderScene(6);
    updateJourneyProgress(false);
    checkFirstVisitWelcome();
    refreshIcons();
  }

  function activateUserSession(sessionInfo = {}) {
    const userId = sessionInfo && sessionInfo.userId ? String(sessionInfo.userId).trim() : '';
    if (!userId) return;

    init();
    window.__wayloSessionEpoch = (window.__wayloSessionEpoch || 0) + 1;
    const sessionEpoch = window.__wayloSessionEpoch;
    cloudWriteChain = Promise.resolve();
    resetTransientUiOnSessionChange();
    window.__wayloActiveUserId = userId;
    hydrateWorkspaceFromScopedStorage(
      sessionInfo.displayName || null,
      sessionInfo.aiPersonalizationEnabled === true
    );
    renderAuthenticatedDashboard();
    cloudWriteChain = syncTasksAndJourneysFromSupabase(userId, sessionEpoch);
  }

  function clearUserSession() {
    window.__wayloSessionEpoch = (window.__wayloSessionEpoch || 0) + 1;
    cloudWriteChain = Promise.resolve();
    resetTransientUiOnSessionChange();
    window.__wayloActiveUserId = null;

    tasks = [];
    journeys = [];
    activeJourneyId = null;
    habits = [];
    analytics = { focusSessions: [], taskCompletions: [] };

    state.tasks = [];
    state.journeys = [];
    state.activeJourneyId = null;
    state.habits = [];
    state.analytics = { focusSessions: [], taskCompletions: [] };
    state.userName = null;
    state.userAvatar = null;
    state.userAvatarPath = null;
    state.userAvatarSignedAt = 0;
    state.avatarSignedRetryUsed = false;
    state.avatarRefreshInFlight = false;
    state.notifications = [];
    state.dismissedNotifs = [];
    state.quickTasksCollapsed = false;
    state.aiPersonalizationEnabled = false;
    state.conversations = [];
    state.activeConversationId = null;
    state.chatMessages = [];
    state.aiSearchQuery = '';

    applyQuickTasksCollapsedUi();
    if (dom.cardAiChatMessages) dom.cardAiChatMessages.innerHTML = '';
    if (dom.aiChatMessages) dom.aiChatMessages.innerHTML = '';
    if (dom.aiChatsList) dom.aiChatsList.innerHTML = '';
    if (dom.notifList) dom.notifList.innerHTML = '';
    updateNotifBadge();
    syncDateTimeAndGreeting();
    updateUserAvatar();
    syncPersonalizedAiToggles();
  }

  async function retryPendingWritesForUser(userId = window.__wayloActiveUserId) {
    const cleanUid = typeof userId === 'string' ? userId.trim() : '';
    if (!cleanUid || cleanUid !== window.__wayloActiveUserId) {
      return { ok: false, reason: 'session_changed', summary: getPendingWriteSummary(cleanUid) };
    }
    const sessionEpoch = window.__wayloSessionEpoch || 0;
    if (cloudLoadState === 'error') {
      await syncTasksAndJourneysFromSupabase(cleanUid, sessionEpoch);
    } else {
      await processPendingWriteQueue({ reason: 'logout_retry', forceImmediate: true, resetAttempts: true });
    }
    const summary = getPendingWriteSummary(cleanUid);
    return {
      ok: summary.totalCount === 0,
      summary
    };
  }

  window.WayloAppSession = {
    activateUserSession,
    clearUserSession,
    getPendingWriteSummary,
    discardPendingWritesForUser,
    retryPendingWritesForUser
  };

  window.WayloLegacyImport = {
    inspect: () => inspectLegacyMigrationData(window.__wayloActiveUserId),
    hasEligibleData: () => hasEligibleLegacyData(window.__wayloActiveUserId),
    openModal: openLegacyImportModal,
    closeModal: closeLegacyImportModal,
    deriveUuid: deriveLegacyUuid
  };

  window.WayloCloudTasks = {
    isReady: () => cloudTasksReady,
    getLoadState: () => cloudLoadState,
    syncFromCloud: () => syncTasksAndJourneysFromSupabase(window.__wayloActiveUserId, window.__wayloSessionEpoch || 0),
    flushWrites: () => cloudWriteChain,
    flushPendingQueue: (opts) => processPendingWriteQueue(opts),
    getPendingWriteSummary,
    retryPendingFocusSessions,
    retryPendingAiMessages,
    refreshAvatarSignedUrl: refreshAvatarSignedUrlIfNeeded
  };

  window.WayloCloudHabits = window.WayloCloudTasks;
  window.WayloCloudFocus = window.WayloCloudTasks;
  window.WayloCloudAi = window.WayloCloudTasks;
  window.WayloCloudNotifications = window.WayloCloudTasks;
  window.WayloCloudProfile = window.WayloCloudTasks;
  window.clearAllNotifications = clearAllNotifications;
  window.clearReadNotifications = clearReadNotifications;
  window.markAllNotificationsRead = markAllNotificationsRead;
  window.dismissNotification = dismissNotification;
  window.handleNotificationClick = handleNotificationClick;
  window.saveProfileName = saveProfileName;
  window.removeProfilePicture = removeProfilePicture;

  function init() {

    if (dashboardDomWired) {
      return;
    }
    dashboardDomWired = true;

    window.addEventListener('online', () => {
      const userId = window.__wayloActiveUserId;
      if (!userId) return;
      if (cloudLoadState === 'error') {
        syncTasksAndJourneysFromSupabase(userId, window.__wayloSessionEpoch || 0);
        return;
      }
      if (cloudTasksReady && cloudLoadState === 'ready') {
        const summary = getPendingWriteSummary(userId);
        if (summary.totalCount > 0) {
          processPendingWriteQueue({ reason: 'online', forceImmediate: true, resetAttempts: true });
        }
      }
    });

    if (dom.userAvatarImg) {
      dom.userAvatarImg.addEventListener('error', () => handleAvatarImgError(dom.userAvatarImg));
    }
    if (dom.profilePreviewImg) {
      dom.profilePreviewImg.addEventListener('error', () => handleAvatarImgError(dom.profilePreviewImg));
    }

    refreshIcons();

    window.quickHabitCategoryDropdown = setupCategoryDropdown({
      wrapId: 'quickHabitDropdownWrap',
      triggerBtnId: 'quickHabitCategoryBtn',
      menuId: 'quickHabitCategoryMenu',
      searchInputId: 'quickHabitCategorySearch',
      clearBtnId: 'quickHabitCategoryClear',
      optionsListId: 'quickHabitCategoryOptions',
      selectId: 'quickHabitCategory'
    });

    window.modalHabitCategoryDropdown = setupCategoryDropdown({
      wrapId: 'modalHabitDropdownWrap',
      triggerBtnId: 'modalHabitCategoryBtn',
      menuId: 'modalHabitCategoryMenu',
      searchInputId: 'modalHabitCategorySearch',
      clearBtnId: 'modalHabitCategoryClear',
      optionsListId: 'modalHabitCategoryOptions',
      selectId: 'modalHabitCategory'
    });

    window.modalHabitFrequencyDropdown = setupTaskDropdown({
      wrapId: 'modalHabitFrequencyWrap',
      triggerBtnId: 'modalHabitFrequencyBtn',
      menuId: 'modalHabitFrequencyMenu',
      optionsListId: 'modalHabitFrequencyOptions',
      selectId: 'modalHabitFrequency',
      type: 'frequency'
    });

    window.addTaskCategoryDropdown = setupTaskDropdown({
      wrapId: 'addTaskCategoryWrap',
      triggerBtnId: 'addTaskCategoryBtn',
      menuId: 'addTaskCategoryMenu',
      optionsListId: 'addTaskCategoryOptions',
      selectId: 'addTaskCategory',
      type: 'category'
    });

    window.addTaskPriorityDropdown = setupTaskDropdown({
      wrapId: 'addTaskPriorityWrap',
      triggerBtnId: 'addTaskPriorityBtn',
      menuId: 'addTaskPriorityMenu',
      optionsListId: 'addTaskPriorityOptions',
      selectId: 'addTaskPriority',
      type: 'priority'
    });

    window.editTaskCategoryDropdown = setupTaskDropdown({
      wrapId: 'editTaskCategoryWrap',
      triggerBtnId: 'editTaskCategoryBtn',
      menuId: 'editTaskCategoryMenu',
      optionsListId: 'editTaskCategoryOptions',
      selectId: 'editTaskCategory',
      type: 'category'
    });

    window.editTaskPriorityDropdown = setupTaskDropdown({
      wrapId: 'editTaskPriorityWrap',
      triggerBtnId: 'editTaskPriorityBtn',
      menuId: 'editTaskPriorityMenu',
      optionsListId: 'editTaskPriorityOptions',
      selectId: 'editTaskPriority',
      type: 'priority'
    });

    window.addTaskDatePicker = setupDatePicker({
      wrapId: 'addTaskDatePickerWrap',
      triggerBtnId: 'addTaskDeadlineBtn',
      popoverId: 'addTaskDatePickerPopover',
      displayId: 'addTaskDeadlineDisplay',
      clearBtnId: 'addTaskDeadlineClear',
      inputId: 'addTaskDeadline'
    });

    window.editTaskDatePicker = setupDatePicker({
      wrapId: 'editTaskDatePickerWrap',
      triggerBtnId: 'editTaskDeadlineBtn',
      popoverId: 'editTaskDatePickerPopover',
      displayId: 'editTaskDeadlineDisplay',
      clearBtnId: 'editTaskDeadlineClear',
      inputId: 'editTaskDeadline'
    });

    bindInputAutoSync(document.getElementById('addTaskDeadline'), window.addTaskDatePicker);
    bindInputAutoSync(document.getElementById('editTaskDeadline'), window.editTaskDatePicker);

    setupEventListeners();

    if (!periodicNotifIntervalId) {
      periodicNotifIntervalId = setInterval(evaluateNotifications, 60000);
    }

    refreshIcons();



    window.state = state;

    window.getActiveConversation = getActiveConversation;

    window.setActiveConversation = setActiveConversation;

    window.startNewConversation = startNewConversation;

    window.renameConversation = renameConversation;

    window.deleteConversation = deleteConversation;

    window.saveConversations = saveConversations;

    window.renderMyChatsList = renderMyChatsList;

    window.getAiChatHistoryForApi = getAiChatHistoryForApi;

    window.renderCurrentChatTitle = renderCurrentChatTitle;

    window.renderAiChatbox = renderAiChatbox;

    window.handleAiPrompt = handleAiPrompt;

    window.initCropModal = initCropModal;

    window.closeAvatarCropModal = closeAvatarCropModal;

    window.saveCroppedAvatar = saveCroppedAvatar;
    window.openEditProfileModal = openEditProfileModal;
    window.closeEditProfileModal = closeEditProfileModal;
    window.openAiHabitPreviewModal = openAiHabitPreviewModal;
    window.addNewHabit = addNewHabit;
    window.isHabitIntent = isHabitIntent;
    window.isJourneyIntent = isJourneyIntent;
    window.isPersonalizedAiEnabled = isPersonalizedAiEnabled;
    window.setPersonalizedAiEnabled = setPersonalizedAiEnabled;
    window.buildRelevantDashboardContext = buildRelevantDashboardContext;
    window.showToast = showToast;

    console.log('UNSTUCK Functional Dashboard upgraded & initialized successfully.');



  }







  
  // =========================================================================
  // Custom Category Dropdown Implementation (12 Categories)
  // =========================================================================
  function setupCategoryDropdown({
    wrapId,
    triggerBtnId,
    menuId,
    searchInputId,
    clearBtnId,
    optionsListId,
    selectId
  }) {
    const wrap = document.getElementById(wrapId);
    const triggerBtn = document.getElementById(triggerBtnId);
    const menu = document.getElementById(menuId);
    const searchInput = document.getElementById(searchInputId);
    const clearBtn = document.getElementById(clearBtnId);
    const optionsList = document.getElementById(optionsListId);
    const select = document.getElementById(selectId);

    if (!wrap || !triggerBtn || !menu || !optionsList || !select) return null;

    let highlightedIndex = -1;

    function renderOptions(filterText = '') {
      const q = filterText.toLowerCase().trim();
      const filtered = HABIT_CATEGORIES_LIST.filter(c =>
        !q || c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q)
      );

      optionsList.innerHTML = '';
      highlightedIndex = -1;

      if (filtered.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'category-empty-msg';
        empty.textContent = 'No categories found';
        optionsList.appendChild(empty);
        return;
      }

      filtered.forEach((cat, idx) => {
        const item = document.createElement('div');
        item.className = 'category-option-item';
        item.setAttribute('role', 'option');
        item.setAttribute('data-value', cat.id);
        const isSelected = select.value === cat.id;
        item.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        if (isSelected) item.classList.add('selected');

        item.innerHTML = `
          <div class="category-option-main">
            <span class="category-option-icon ${cat.themeClass}">
              <i data-lucide="${cat.icon}"></i>
            </span>
            <span class="category-option-name">${escapeHtml(cat.name)}</span>
          </div>
          <i data-lucide="check" class="category-check-icon"></i>
        `;

        item.addEventListener('click', (e) => {
          e.stopPropagation();
          selectCategory(cat.id);
          closeDropdown();
          triggerBtn.focus();
        });

        item.addEventListener('mouseenter', () => {
          setHighlightedIndex(idx);
        });

        optionsList.appendChild(item);
      });

      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons({ root: optionsList });
      }
    }

    function setHighlightedIndex(idx) {
      const items = optionsList.querySelectorAll('.category-option-item');
      items.forEach((it, i) => {
        if (i === idx) {
          it.classList.add('highlighted');
          it.scrollIntoView({ block: 'nearest' });
        } else {
          it.classList.remove('highlighted');
        }
      });
      highlightedIndex = idx;
    }

    function selectCategory(catId) {
      const cat = HABIT_CATEGORIES_LIST.find(c => c.id === catId) || HABIT_CATEGORIES_LIST[0];
      select.value = cat.id;

      const triggerContent = triggerBtn.querySelector('.category-trigger-content');
      if (triggerContent) {
        triggerContent.innerHTML = `
          <span class="category-trigger-icon ${cat.themeClass}">
            <i data-lucide="${cat.icon}"></i>
          </span>
          <span class="category-trigger-label">${escapeHtml(cat.name)}</span>
        `;
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
          window.lucide.createIcons({ root: triggerContent });
        }
      }

      const items = optionsList.querySelectorAll('.category-option-item');
      items.forEach(it => {
        const val = it.getAttribute('data-value');
        const isSel = val === cat.id;
        it.setAttribute('aria-selected', isSel ? 'true' : 'false');
        it.classList.toggle('selected', isSel);
      });

      select.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function updatePosition() {
      const rect = triggerBtn.getBoundingClientRect();
      const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
      const spaceBelow = viewportHeight - rect.bottom - 16;
      const spaceAbove = rect.top - 16;

      const openUpward = spaceBelow < 220 && spaceAbove > spaceBelow;
      if (openUpward) {
        menu.style.top = 'auto';
        menu.style.bottom = 'calc(100% + 4px)';
        if (optionsList) {
          const avail = Math.max(90, spaceAbove - (searchInput ? 56 : 16));
          optionsList.style.maxHeight = Math.min(180, avail) + 'px';
        }
      } else {
        menu.style.top = 'calc(100% + 4px)';
        menu.style.bottom = 'auto';
        if (optionsList) {
          const avail = Math.max(90, spaceBelow - (searchInput ? 56 : 16));
          optionsList.style.maxHeight = Math.min(180, avail) + 'px';
        }
      }
    }

    function openDropdown() {
      document.querySelectorAll('.custom-category-dropdown.is-open, .custom-task-dropdown.is-open').forEach(el => {
        if (el !== wrap) {
          el.classList.remove('is-open');
          const col = el.closest('.task-dropdown-col');
          if (col) col.classList.remove('dropdown-active');
          const m = el.querySelector('.category-dropdown-menu, .task-dropdown-menu');
          if (m) m.hidden = true;
          const b = el.querySelector('.category-dropdown-trigger, .task-dropdown-trigger');
          if (b) b.setAttribute('aria-expanded', 'false');
        }
      });

      updatePosition();

      wrap.classList.add('is-open');
      const parentCol = wrap.closest('.task-dropdown-col');
      if (parentCol) parentCol.classList.add('dropdown-active');

      menu.hidden = false;
      triggerBtn.setAttribute('aria-expanded', 'true');
      if (searchInput) {
        searchInput.value = '';
        if (clearBtn) clearBtn.hidden = true;
      }
      renderOptions('');
      if (searchInput) {
        setTimeout(() => searchInput.focus(), 25);
      }
    }

    function closeDropdown() {
      wrap.classList.remove('is-open');
      const parentCol = wrap.closest('.task-dropdown-col');
      if (parentCol) parentCol.classList.remove('dropdown-active');

      menu.hidden = true;
      triggerBtn.setAttribute('aria-expanded', 'false');
      highlightedIndex = -1;
    }

    function toggleDropdown() {
      if (menu.hidden) {
        openDropdown();
      } else {
        closeDropdown();
      }
    }

    triggerBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      toggleDropdown();
    });

    triggerBtn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (menu.hidden) {
          e.preventDefault();
          openDropdown();
        }
      }
    });

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        const val = searchInput.value;
        if (clearBtn) clearBtn.hidden = !val;
        renderOptions(val);
      });

      searchInput.addEventListener('keydown', (e) => {
        const items = optionsList.querySelectorAll('.category-option-item');
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (items.length > 0) {
            setHighlightedIndex(0);
            optionsList.focus();
          }
        } else if (e.key === 'Escape') {
          e.preventDefault();
          closeDropdown();
          triggerBtn.focus();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          if (items.length === 1 || highlightedIndex >= 0) {
            const targetItem = items[highlightedIndex >= 0 ? highlightedIndex : 0];
            if (targetItem) {
              const val = targetItem.getAttribute('data-value');
              selectCategory(val);
              closeDropdown();
              triggerBtn.focus();
            }
          }
        }
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        searchInput.value = '';
        clearBtn.hidden = true;
        renderOptions('');
        searchInput.focus();
      });
    }

    optionsList.addEventListener('keydown', (e) => {
      const items = Array.from(optionsList.querySelectorAll('.category-option-item'));
      if (items.length === 0) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const next = highlightedIndex + 1 < items.length ? highlightedIndex + 1 : 0;
        setHighlightedIndex(next);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (highlightedIndex <= 0 && searchInput) {
          highlightedIndex = -1;
          searchInput.focus();
        } else {
          const prev = highlightedIndex - 1 >= 0 ? highlightedIndex - 1 : items.length - 1;
          setHighlightedIndex(prev);
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (highlightedIndex >= 0 && items[highlightedIndex]) {
          const val = items[highlightedIndex].getAttribute('data-value');
          selectCategory(val);
          closeDropdown();
          triggerBtn.focus();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeDropdown();
        triggerBtn.focus();
      } else if (e.key === 'Tab') {
        closeDropdown();
      }
    });

    document.addEventListener('click', (e) => {
      if (!wrap.contains(e.target)) {
        closeDropdown();
      }
    });

    const parentModal = wrap.closest('.modal-card') || wrap.closest('.modal-backdrop');
    if (parentModal) {
      parentModal.addEventListener('click', (e) => {
        if (!wrap.contains(e.target)) {
          closeDropdown();
        }
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !menu.hidden) {
        closeDropdown();
        triggerBtn.focus();
      }
    });

    renderOptions('');
    selectCategory(select.value || 'wellness');

    return {
      syncFromSelect: () => {
        selectCategory(select.value || 'wellness');
      },
      selectCategory,
      closeDropdown
    };
  }

  // =========================================================================
  // Custom Task Dropdown Implementation (Category & Priority)
  // =========================================================================
  const TASK_CATEGORIES_LIST = [
    { id: 'learning', name: 'Learning', icon: 'book-open', themeClass: 'cat-learning-theme' },
    { id: 'coding', name: 'Coding', icon: 'code', themeClass: 'cat-productivity-theme' },
    { id: 'work', name: 'Work', icon: 'briefcase', themeClass: 'cat-productivity-theme' },
    { id: 'personal', name: 'Personal', icon: 'user', themeClass: 'cat-personal-growth-theme' },
    { id: 'health', name: 'Health', icon: 'heart', themeClass: 'cat-health-theme' },
    { id: 'fitness', name: 'Fitness', icon: 'dumbbell', themeClass: 'cat-fitness-theme' },
    { id: 'reading', name: 'Reading', icon: 'book-open', themeClass: 'cat-learning-theme' },
    { id: 'planning', name: 'Planning', icon: 'compass', themeClass: 'cat-productivity-theme' },
    { id: 'creativity', name: 'Creativity', icon: 'palette', themeClass: 'cat-creativity-theme' },
    { id: 'finance', name: 'Finance', icon: 'wallet', themeClass: 'cat-finance-theme' },
    { id: 'wellness', name: 'Wellness', icon: 'sparkles', themeClass: 'cat-wellness-theme' }
  ];

  const TASK_PRIORITIES_LIST = [
    { id: 'low', name: 'Low', dotClass: 'priority-dot-low' },
    { id: 'medium', name: 'Medium', dotClass: 'priority-dot-medium' },
    { id: 'high', name: 'High', dotClass: 'priority-dot-high' }
  ];

  const HABIT_FREQUENCIES_LIST = [
    { id: 'daily', name: 'Every Day', icon: 'calendar', themeClass: 'cat-wellness-theme' },
    { id: 'weekdays', name: 'Weekdays', icon: 'briefcase', themeClass: 'cat-productivity-theme' },
    { id: 'weekends', name: 'Weekends', icon: 'sun', themeClass: 'cat-creativity-theme' }
  ];

  function setupTaskDropdown({
    wrapId,
    triggerBtnId,
    menuId,
    optionsListId,
    selectId,
    type // 'category', 'priority', or 'frequency'
  }) {
    const wrap = document.getElementById(wrapId);
    const triggerBtn = document.getElementById(triggerBtnId);
    const menu = document.getElementById(menuId);
    const optionsList = document.getElementById(optionsListId);
    const select = document.getElementById(selectId);

    if (!wrap || !triggerBtn || !menu || !optionsList || !select) return null;

    let itemsList;
    let defaultVal;
    if (type === 'priority') {
      itemsList = TASK_PRIORITIES_LIST;
      defaultVal = 'medium';
    } else if (type === 'frequency') {
      itemsList = HABIT_FREQUENCIES_LIST;
      defaultVal = 'daily';
    } else {
      itemsList = TASK_CATEGORIES_LIST;
      defaultVal = 'learning';
    }
    let highlightedIndex = -1;

    function renderOptions() {
      optionsList.innerHTML = '';
      highlightedIndex = -1;

      const currentVal = (type === 'priority')
        ? normalizePriority(select.value)
        : (select.value || '').trim().toLowerCase();

      itemsList.forEach((itemData, idx) => {
        const item = document.createElement('div');
        item.className = 'task-option-item';
        item.setAttribute('role', 'option');
        item.setAttribute('data-value', itemData.id);
        const isSelected = itemData.id === currentVal;
        item.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        if (isSelected) item.classList.add('selected');

        if (type === 'priority') {
          item.innerHTML = `
            <div class="task-option-main">
              <span class="task-priority-dot-wrap">
                <span class="priority-dot ${itemData.dotClass}" aria-hidden="true"></span>
              </span>
              <span class="task-option-name">${escapeHtml(itemData.name)}</span>
            </div>
            <i data-lucide="check" class="task-check-icon"></i>
          `;
        } else {
          item.innerHTML = `
            <div class="task-option-main">
              <span class="task-option-icon ${itemData.themeClass}">
                <i data-lucide="${itemData.icon}"></i>
              </span>
              <span class="task-option-name">${escapeHtml(itemData.name)}</span>
            </div>
            <i data-lucide="check" class="task-check-icon"></i>
          `;
        }

        item.addEventListener('click', (e) => {
          e.stopPropagation();
          selectValue(itemData.id);
          closeDropdown();
          triggerBtn.focus();
        });

        item.addEventListener('mouseenter', () => {
          setHighlightedIndex(idx);
        });

        optionsList.appendChild(item);
      });

      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons({ root: optionsList });
      }
    }

    function setHighlightedIndex(idx) {
      const items = optionsList.querySelectorAll('.task-option-item');
      items.forEach((it, i) => {
        if (i === idx) {
          it.classList.add('highlighted');
          it.scrollIntoView({ block: 'nearest' });
        } else {
          it.classList.remove('highlighted');
        }
      });
      highlightedIndex = idx;
    }

    function selectValue(val) {
      let found;
      if (type === 'priority') {
        const cleanVal = normalizePriority(val);
        found = itemsList.find(c => c.id === cleanVal) || itemsList[1];
      } else if (type === 'frequency') {
        const cleanVal = (val || '').trim().toLowerCase();
        found = itemsList.find(c => c.id === cleanVal) || itemsList[0];
      } else {
        const cleanVal = typeof val === 'string' ? val.trim().toLowerCase() : '';
        found = itemsList.find(c => c.id.toLowerCase() === cleanVal) || itemsList[0];
      }
      select.value = found.id;

      const triggerContent = triggerBtn.querySelector('.task-trigger-content');
      if (triggerContent) {
        if (type === 'priority') {
          triggerContent.innerHTML = `
            <span class="task-priority-dot-wrap">
              <span class="priority-dot ${found.dotClass}" aria-hidden="true"></span>
            </span>
            <span class="task-trigger-label">${escapeHtml(found.name)}</span>
          `;
        } else {
          triggerContent.innerHTML = `
            <span class="task-trigger-icon ${found.themeClass}">
              <i data-lucide="${found.icon}"></i>
            </span>
            <span class="task-trigger-label">${escapeHtml(found.name)}</span>
          `;
        }
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
          window.lucide.createIcons({ root: triggerContent });
        }
      }

      const items = optionsList.querySelectorAll('.task-option-item');
      items.forEach(it => {
        const itemVal = it.getAttribute('data-value');
        const isSel = itemVal === found.id;
        it.setAttribute('aria-selected', isSel ? 'true' : 'false');
        it.classList.toggle('selected', isSel);
      });

      select.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function updatePosition() {
      const rect = triggerBtn.getBoundingClientRect();
      const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
      const spaceBelow = viewportHeight - rect.bottom - 16;
      const spaceAbove = rect.top - 16;

      const openUpward = spaceBelow < 200 && spaceAbove > spaceBelow;
      if (openUpward) {
        menu.style.top = 'auto';
        menu.style.bottom = 'calc(100% + 4px)';
        if (optionsList) {
          const avail = Math.max(80, spaceAbove - 24);
          optionsList.style.maxHeight = Math.min(180, avail) + 'px';
        }
      } else {
        menu.style.top = 'calc(100% + 4px)';
        menu.style.bottom = 'auto';
        if (optionsList) {
          const avail = Math.max(80, spaceBelow - 24);
          optionsList.style.maxHeight = Math.min(180, avail) + 'px';
        }
      }
    }

    function openDropdown() {
      document.querySelectorAll('.custom-task-dropdown.is-open, .custom-category-dropdown.is-open').forEach(el => {
        if (el !== wrap) {
          el.classList.remove('is-open');
          const col = el.closest('.task-dropdown-col');
          if (col) col.classList.remove('dropdown-active');
          const m = el.querySelector('.task-dropdown-menu, .category-dropdown-menu');
          if (m) m.hidden = true;
          const b = el.querySelector('.task-dropdown-trigger, .category-dropdown-trigger');
          if (b) b.setAttribute('aria-expanded', 'false');
        }
      });

      updatePosition();

      wrap.classList.add('is-open');
      const parentCol = wrap.closest('.task-dropdown-col');
      if (parentCol) parentCol.classList.add('dropdown-active');

      menu.hidden = false;
      triggerBtn.setAttribute('aria-expanded', 'true');
      renderOptions();

      const currentVal = (type === 'priority')
        ? normalizePriority(select.value)
        : (select.value || '').trim().toLowerCase();
      const currIdx = itemsList.findIndex(c => c.id === currentVal);
      if (currIdx >= 0) {
        setHighlightedIndex(currIdx);
      }
      optionsList.focus();
    }

    function closeDropdown() {
      wrap.classList.remove('is-open');
      const parentCol = wrap.closest('.task-dropdown-col');
      if (parentCol) parentCol.classList.remove('dropdown-active');

      menu.hidden = true;
      triggerBtn.setAttribute('aria-expanded', 'false');
      highlightedIndex = -1;
    }

    function toggleDropdown() {
      if (menu.hidden) {
        openDropdown();
      } else {
        closeDropdown();
      }
    }

    triggerBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      toggleDropdown();
    });

    triggerBtn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (menu.hidden) {
          openDropdown();
        } else {
          closeDropdown();
        }
      }
    });

    optionsList.addEventListener('keydown', (e) => {
      const items = Array.from(optionsList.querySelectorAll('.task-option-item'));
      if (items.length === 0) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const next = highlightedIndex + 1 < items.length ? highlightedIndex + 1 : 0;
        setHighlightedIndex(next);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const prev = highlightedIndex - 1 >= 0 ? highlightedIndex - 1 : items.length - 1;
        setHighlightedIndex(prev);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (highlightedIndex >= 0 && items[highlightedIndex]) {
          const val = items[highlightedIndex].getAttribute('data-value');
          selectValue(val);
          closeDropdown();
          triggerBtn.focus();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeDropdown();
        triggerBtn.focus();
      } else if (e.key === 'Tab') {
        closeDropdown();
      }
    });

    document.addEventListener('click', (e) => {
      if (!wrap.contains(e.target)) {
        closeDropdown();
      }
    });

    const parentModal = wrap.closest('.modal-card') || wrap.closest('.modal-backdrop');
    if (parentModal) {
      parentModal.addEventListener('click', (e) => {
        if (!wrap.contains(e.target)) {
          closeDropdown();
        }
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !menu.hidden) {
        closeDropdown();
        triggerBtn.focus();
      }
    });

    renderOptions();
    selectValue(select.value || defaultVal);

    return {
      syncFromSelect: () => {
        selectValue(select.value || defaultVal);
      },
      selectValue,
      closeDropdown
    };
  }


  // =========================================================================
  // Custom Date Picker Implementation
  // =========================================================================
  function bindInputAutoSync(inputEl, datePickerInstance) {
    if (!inputEl) return;
    let internalVal = inputEl.value;
    try {
      Object.defineProperty(inputEl, 'value', {
        get() {
          return internalVal;
        },
        set(newVal) {
          internalVal = (newVal && typeof newVal === 'string') ? newVal.trim() : '';
          inputEl.setAttribute('value', internalVal);
          if (datePickerInstance && typeof datePickerInstance.syncFromInput === 'function') {
            datePickerInstance.syncFromInput();
          }
        },
        configurable: true
      });
    } catch (e) {
      // Fallback if property define fails
    }
  }

  function setupDatePicker({
    wrapId,
    triggerBtnId,
    popoverId,
    displayId,
    clearBtnId,
    inputId
  }) {
    const wrap = document.getElementById(wrapId);
    const triggerBtn = document.getElementById(triggerBtnId);
    const popover = document.getElementById(popoverId);
    const displayLabel = document.getElementById(displayId);
    const clearBtn = document.getElementById(clearBtnId);
    const hiddenInput = document.getElementById(inputId);

    if (!wrap || !triggerBtn || !popover || !displayLabel || !hiddenInput) return null;

    const MONTH_NAMES = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const WEEKDAY_NAMES = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

    function parseYMD(str) {
      if (!str || typeof str !== 'string') return null;
      const parts = str.trim().split('-');
      if (parts.length !== 3) return null;
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const d = parseInt(parts[2], 10);
      if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
      return { year: y, month: m, day: d };
    }

    function formatYMD(y, m, d) {
      const mm = String(m + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      return `${y}-${mm}-${dd}`;
    }

    function formatDisplayDate(y, m, d) {
      return `${SHORT_MONTHS[m]} ${d}, ${y}`;
    }

    function getLocalToday() {
      const now = new Date();
      return { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };
    }

    function isSameDate(d1, d2) {
      if (!d1 || !d2) return false;
      return d1.year === d2.year && d1.month === d2.month && d1.day === d2.day;
    }

    let selectedDate = parseYMD(hiddenInput.value);
    let viewDate = selectedDate ? { year: selectedDate.year, month: selectedDate.month } : getLocalToday();
    let focusedDate = selectedDate ? { ...selectedDate } : getLocalToday();

    function updateDisplay() {
      if (selectedDate) {
        displayLabel.textContent = formatDisplayDate(selectedDate.year, selectedDate.month, selectedDate.day);
        displayLabel.classList.add('has-value');
        if (clearBtn) clearBtn.hidden = false;
      } else {
        displayLabel.textContent = 'Select deadline...';
        displayLabel.classList.remove('has-value');
        if (clearBtn) clearBtn.hidden = true;
      }
    }

    function renderCalendar() {
      const today = getLocalToday();
      const currentYear = viewDate.year;
      const currentMonth = viewDate.month;

      const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay(); // 0 = Sun
      const daysInCurrentMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
      const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();

      let headerHtml = `
        <div class="datepicker-header">
          <button type="button" class="datepicker-nav-btn prev-month" aria-label="Previous month">
            <i data-lucide="chevron-left"></i>
          </button>
          <div class="datepicker-month-year" aria-live="polite">
            ${MONTH_NAMES[currentMonth]} ${currentYear}
          </div>
          <button type="button" class="datepicker-nav-btn next-month" aria-label="Next month">
            <i data-lucide="chevron-right"></i>
          </button>
        </div>
      `;

      let weekdaysHtml = `<div class="datepicker-weekdays-row" role="row">`;
      WEEKDAY_NAMES.forEach(w => {
        weekdaysHtml += `<div class="datepicker-weekday" role="columnheader">${w}</div>`;
      });
      weekdaysHtml += `</div>`;

      let daysHtml = `<div class="datepicker-days-grid" role="grid" tabindex="-1">`;

      // Previous month trailing days
      for (let i = firstDayOfMonth - 1; i >= 0; i--) {
        const d = daysInPrevMonth - i;
        const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
        const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;
        const cellDate = { year: prevYear, month: prevMonth, day: d };
        const ymd = formatYMD(prevYear, prevMonth, d);
        const isSel = isSameDate(cellDate, selectedDate);
        const isTod = isSameDate(cellDate, today);

        daysHtml += `
          <button type="button" class="datepicker-day-cell other-month ${isSel ? 'is-selected' : ''} ${isTod ? 'is-today' : ''}"
            data-date="${ymd}" data-year="${prevYear}" data-month="${prevMonth}" data-day="${d}"
            role="gridcell" aria-label="${formatDisplayDate(prevYear, prevMonth, d)}">
            ${d}
          </button>
        `;
      }

      // Current month days
      for (let d = 1; d <= daysInCurrentMonth; d++) {
        const cellDate = { year: currentYear, month: currentMonth, day: d };
        const ymd = formatYMD(currentYear, currentMonth, d);
        const isSel = isSameDate(cellDate, selectedDate);
        const isTod = isSameDate(cellDate, today);

        daysHtml += `
          <button type="button" class="datepicker-day-cell ${isSel ? 'is-selected' : ''} ${isTod ? 'is-today' : ''}"
            data-date="${ymd}" data-year="${currentYear}" data-month="${currentMonth}" data-day="${d}"
            role="gridcell" aria-label="${formatDisplayDate(currentYear, currentMonth, d)}"
            tabindex="${isSameDate(cellDate, focusedDate) ? '0' : '-1'}">
            ${d}
          </button>
        `;
      }

      // Next month leading days
      const totalCellsSoFar = firstDayOfMonth + daysInCurrentMonth;
      const targetTotal = totalCellsSoFar <= 35 ? 35 : 42;
      const remainingDays = targetTotal - totalCellsSoFar;
      for (let d = 1; d <= remainingDays; d++) {
        const nextMonth = currentMonth === 11 ? 0 : currentMonth + 1;
        const nextYear = currentMonth === 11 ? currentYear + 1 : currentYear;
        const cellDate = { year: nextYear, month: nextMonth, day: d };
        const ymd = formatYMD(nextYear, nextMonth, d);
        const isSel = isSameDate(cellDate, selectedDate);
        const isTod = isSameDate(cellDate, today);

        daysHtml += `
          <button type="button" class="datepicker-day-cell other-month ${isSel ? 'is-selected' : ''} ${isTod ? 'is-today' : ''}"
            data-date="${ymd}" data-year="${nextYear}" data-month="${nextMonth}" data-day="${d}"
            role="gridcell" aria-label="${formatDisplayDate(nextYear, nextMonth, d)}">
            ${d}
          </button>
        `;
      }

      daysHtml += `</div>`;

      // Footer: Clear & Today
      const footerHtml = `
        <div class="datepicker-footer">
          <button type="button" class="datepicker-footer-btn clear-action" aria-label="Clear deadline">Clear</button>
          <button type="button" class="datepicker-footer-btn today-action" aria-label="Select today">Today</button>
        </div>
      `;

      popover.innerHTML = headerHtml + weekdaysHtml + daysHtml + footerHtml;

      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons({ root: popover });
      }

      // Wire up inner events
      const prevBtn = popover.querySelector('.prev-month');
      if (prevBtn) {
        prevBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          changeMonth(-1);
        });
      }

      const nextBtn = popover.querySelector('.next-month');
      if (nextBtn) {
        nextBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          changeMonth(1);
        });
      }

      popover.querySelectorAll('.datepicker-day-cell').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const y = parseInt(btn.dataset.year, 10);
          const m = parseInt(btn.dataset.month, 10);
          const d = parseInt(btn.dataset.day, 10);
          selectDate(y, m, d);
        });
      });

      const clearActionBtn = popover.querySelector('.clear-action');
      if (clearActionBtn) {
        clearActionBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          clearDate();
        });
      }

      const todayActionBtn = popover.querySelector('.today-action');
      if (todayActionBtn) {
        todayActionBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const t = getLocalToday();
          selectDate(t.year, t.month, t.day);
        });
      }
    }

    function changeMonth(delta) {
      let m = viewDate.month + delta;
      let y = viewDate.year;
      if (m < 0) {
        m = 11;
        y--;
      } else if (m > 11) {
        m = 0;
        y++;
      }
      viewDate = { year: y, month: m };
      focusedDate = { year: y, month: m, day: 1 };
      renderCalendar();
      updatePosition();
    }

    function selectDate(y, m, d) {
      selectedDate = { year: y, month: m, day: d };
      viewDate = { year: y, month: m };
      focusedDate = { year: y, month: m, day: d };

      const ymd = formatYMD(y, m, d);
      hiddenInput.value = ymd;
      hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));
      hiddenInput.dispatchEvent(new Event('input', { bubbles: true }));

      updateDisplay();
      closeDatePicker();
      triggerBtn.focus();
    }

    function clearDate() {
      selectedDate = null;
      hiddenInput.value = '';
      hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));
      hiddenInput.dispatchEvent(new Event('input', { bubbles: true }));

      updateDisplay();
      closeDatePicker();
      triggerBtn.focus();
    }

    function updatePosition() {
      const rect = triggerBtn.getBoundingClientRect();
      const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
      const spaceBelow = viewportHeight - rect.bottom;
      const spaceAbove = rect.top;

      const popoverHeight = 330;
      const openUpward = spaceBelow < popoverHeight && spaceAbove > spaceBelow;

      if (openUpward) {
        popover.style.top = 'auto';
        popover.style.bottom = 'calc(100% + 6px)';
      } else {
        popover.style.top = 'calc(100% + 6px)';
        popover.style.bottom = 'auto';
      }

      popover.style.left = 'auto';
      popover.style.right = '0';
    }

    function openDatePicker() {
      document.querySelectorAll('.custom-task-dropdown.is-open, .custom-category-dropdown.is-open, .custom-datepicker-wrap.is-open').forEach(el => {
        if (el !== wrap) {
          el.classList.remove('is-open');
          const col = el.closest('.task-dropdown-col');
          if (col) col.classList.remove('dropdown-active');
          const p = el.querySelector('.datepicker-popover, .task-dropdown-menu, .category-dropdown-menu');
          if (p) p.hidden = true;
          const b = el.querySelector('.datepicker-trigger-btn, .task-dropdown-trigger, .category-dropdown-trigger');
          if (b) b.setAttribute('aria-expanded', 'false');
        }
      });

      selectedDate = parseYMD(hiddenInput.value);
      viewDate = selectedDate ? { year: selectedDate.year, month: selectedDate.month } : getLocalToday();
      focusedDate = selectedDate ? { ...selectedDate } : getLocalToday();

      renderCalendar();
      updatePosition();

      wrap.classList.add('is-open');
      const parentCol = wrap.closest('.task-dropdown-col');
      if (parentCol) parentCol.classList.add('dropdown-active');

      popover.hidden = false;
      triggerBtn.setAttribute('aria-expanded', 'true');

      setTimeout(() => {
        const targetCell = popover.querySelector('.datepicker-day-cell.is-selected') ||
                           popover.querySelector('.datepicker-day-cell.is-today') ||
                           popover.querySelector('.datepicker-day-cell:not(.other-month)');
        if (targetCell) targetCell.focus();
      }, 30);
    }

    function closeDatePicker() {
      wrap.classList.remove('is-open');
      const parentCol = wrap.closest('.task-dropdown-col');
      if (parentCol) parentCol.classList.remove('dropdown-active');

      popover.hidden = true;
      triggerBtn.setAttribute('aria-expanded', 'false');
    }

    function toggleDatePicker() {
      if (popover.hidden) {
        openDatePicker();
      } else {
        closeDatePicker();
      }
    }

    triggerBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      toggleDatePicker();
    });

    if (clearBtn) {
      clearBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        clearDate();
      });
    }

    triggerBtn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (popover.hidden) openDatePicker();
        else closeDatePicker();
      }
    });

    popover.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDatePicker();
        triggerBtn.focus();
        return;
      }

      const activeElement = document.activeElement;
      if (!activeElement || !activeElement.classList.contains('datepicker-day-cell')) return;

      let y = parseInt(activeElement.dataset.year, 10);
      let m = parseInt(activeElement.dataset.month, 10);
      let d = parseInt(activeElement.dataset.day, 10);
      let handled = false;

      if (e.key === 'ArrowLeft') {
        d--;
        handled = true;
      } else if (e.key === 'ArrowRight') {
        d++;
        handled = true;
      } else if (e.key === 'ArrowUp') {
        d -= 7;
        handled = true;
      } else if (e.key === 'ArrowDown') {
        d += 7;
        handled = true;
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectDate(y, m, d);
        return;
      }

      if (handled) {
        e.preventDefault();
        const newDate = new Date(y, m, d);
        y = newDate.getFullYear();
        m = newDate.getMonth();
        d = newDate.getDate();

        if (y !== viewDate.year || m !== viewDate.month) {
          viewDate = { year: y, month: m };
          focusedDate = { year: y, month: m, day: d };
          renderCalendar();
          updatePosition();
          setTimeout(() => {
            const nextCell = popover.querySelector(`.datepicker-day-cell[data-year="${y}"][data-month="${m}"][data-day="${d}"]`);
            if (nextCell) nextCell.focus();
          }, 20);
        } else {
          focusedDate = { year: y, month: m, day: d };
          const nextCell = popover.querySelector(`.datepicker-day-cell[data-year="${y}"][data-month="${m}"][data-day="${d}"]`);
          if (nextCell) nextCell.focus();
        }
      }
    });

    document.addEventListener('click', (e) => {
      if (!wrap.contains(e.target)) {
        closeDatePicker();
      }
    });

    const parentModal = wrap.closest('.modal-card') || wrap.closest('.modal-backdrop');
    if (parentModal) {
      parentModal.addEventListener('click', (e) => {
        if (!wrap.contains(e.target)) {
          closeDatePicker();
        }
      });
    }

    function syncFromInput() {
      selectedDate = parseYMD(hiddenInput.value);
      viewDate = selectedDate ? { year: selectedDate.year, month: selectedDate.month } : getLocalToday();
      focusedDate = selectedDate ? { ...selectedDate } : getLocalToday();
      updateDisplay();
    }

    syncFromInput();

    return {
      syncFromInput,
      openDatePicker,
      closeDatePicker,
      selectDate,
      clearDate,
      getSelectedDate: () => selectedDate ? formatYMD(selectedDate.year, selectedDate.month, selectedDate.day) : null
    };
  }

  window.setupDatePicker = setupDatePicker;

  // Run on DOM ready



  if (document.readyState === 'loading') {



    document.addEventListener('DOMContentLoaded', init);



  } else {



    init();



  }



})();
