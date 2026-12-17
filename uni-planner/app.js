(() => {
  'use strict';

  const STORAGE_KEY = 'uniflow_data_v1';
  const THEME_KEY = 'uniflow_theme_v1';
  const BANNER_DISMISSED_KEY = 'uniflow_banner_dismissed_v1';

  const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const CATEGORY_LABELS = {
    assignment: 'Assignment',
    tutorial: 'Tutorial Task',
    exam: 'Exam / Quiz',
    event: 'Event',
  };
  const CLASS_TYPE_LABELS = {
    lecture: 'Lecture',
    tutorial: 'Tutorial',
    lab: 'Lab',
    seminar: 'Seminar',
    other: 'Other',
  };
  const PRIORITY_WEIGHT = { urgent: 4, high: 3, medium: 2, low: 1 };

  // Application State
  let state = {
    classes: [],
    items: [],
    isSample: false,
  };

  let ui = {
    view: 'overview',
    search: '',
    timetableDays: 5, // 5 = Mon-Fri, 7 = Mon-Sun
    timetableTypeFilter: 'all',
    filterCategory: 'all',
    filterStatus: 'active',
    filterPriority: 'all',
    filterCourse: 'all',
    sortTasks: 'date-asc',
    calYear: new Date().getFullYear(),
    calMonth: new Date().getMonth(),
    calSelectedDate: toDateStr(new Date()),
    calShowClasses: true,
  };

  // Utilities
  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function toDateStr(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function addDays(date, days) {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    return d;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function timeToMinutes(hhmm) {
    if (!hhmm || !hhmm.includes(':')) return 0;
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  }

  function formatTime12(hhmm) {
    if (!hhmm) return '';
    const [h, m] = hhmm.split(':').map(Number);
    const period = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 || 12;
    return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
  }

  function parseItemDateTime(item) {
    if (!item.date) return new Date(2999, 11, 31, 23, 59, 0);
    const time = item.time || '23:59';
    return new Date(`${item.date}T${time}:00`);
  }

  function isItemOverdue(item) {
    if (item.status === 'done' || !item.date) return false;
    return parseItemDateTime(item).getTime() < Date.now();
  }

  function formatDueRelative(item) {
    if (!item.date) return { text: 'No date', cls: 'badge-due-normal' };
    if (item.status === 'done') return { text: 'Completed', cls: 'badge-due-normal' };

    const todayStr = toDateStr(new Date());
    const tomorrowStr = toDateStr(addDays(new Date(), 1));
    const dt = parseItemDateTime(item);
    const diffMs = dt.getTime() - Date.now();

    if (diffMs < 0) {
      const hoursOver = Math.floor(Math.abs(diffMs) / 3600000);
      const daysOver = Math.floor(hoursOver / 24);
      const label = daysOver >= 1 ? `Overdue ${daysOver}d` : hoursOver >= 1 ? `Overdue ${hoursOver}h` : 'Overdue';
      return { text: label, cls: 'badge-due-overdue' };
    }
    if (item.date === todayStr) {
      const hoursLeft = Math.max(0, Math.floor(diffMs / 3600000));
      return {
        text: hoursLeft <= 1 ? 'Due < 1h' : `Today (${formatTime12(item.time || '23:59')})`,
        cls: 'badge-due-soon',
      };
    }
    if (item.date === tomorrowStr) {
      return { text: 'Tomorrow', cls: 'badge-due-soon' };
    }
    const todayMidnight = new Date(`${todayStr}T00:00:00`);
    const itemMidnight = new Date(`${item.date}T00:00:00`);
    const days = Math.round((itemMidnight - todayMidnight) / 86400000);
    if (days <= 7) {
      return { text: `In ${days} days`, cls: 'badge-due-normal' };
    }
    return { text: formatReadableDate(item.date), cls: 'badge-due-normal' };
  }

  function formatReadableDate(dateStr) {
    if (!dateStr) return '';
    const d = new Date(`${dateStr}T00:00:00`);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }

  // Sample Data
  function createSampleData() {
    const today = new Date();
    return {
      isSample: true,
      classes: [
        {
          id: uid('cls'),
          code: 'CS201',
          name: 'Data Structures & Algorithms',
          type: 'lecture',
          day: 1,
          start: '09:00',
          end: '11:00',
          location: 'Hall A-204',
          lecturer: 'Dr. Tan',
          color: '#4f46e5',
          notes: 'Bring laptop for live coding demos.',
        },
        {
          id: uid('cls'),
          code: 'CS201',
          name: 'Data Structures Tutorial',
          type: 'tutorial',
          day: 3,
          start: '14:00',
          end: '15:00',
          location: 'Tutorial Room 3B',
          lecturer: 'Ms. Lim',
          color: '#0284c7',
          notes: 'Weekly problem sheet discussion.',
        },
        {
          id: uid('cls'),
          code: 'MA104',
          name: 'Linear Algebra',
          type: 'lecture',
          day: 2,
          start: '10:00',
          end: '12:00',
          location: 'Science Block LT1',
          lecturer: 'Prof. Kumar',
          color: '#059669',
          notes: '',
        },
        {
          id: uid('cls'),
          code: 'SE210',
          name: 'Software Engineering Lab',
          type: 'lab',
          day: 4,
          start: '13:00',
          end: '15:00',
          location: 'Comp Lab 2',
          lecturer: 'Mr. Wong',
          color: '#7c3aed',
          notes: 'Git workflow & unit testing lab.',
        },
        {
          id: uid('cls'),
          code: 'UX105',
          name: 'Human-Computer Interaction',
          type: 'seminar',
          day: 5,
          start: '11:00',
          end: '12:30',
          location: 'Design Studio 1',
          lecturer: 'Dr. Mei',
          color: '#d97706',
          notes: '',
        },
      ],
      items: [
        {
          id: uid('itm'),
          title: 'Binary Trees & Heaps Problem Set',
          category: 'tutorial',
          course: 'CS201',
          date: toDateStr(today),
          time: '18:00',
          endTime: '',
          priority: 'high',
          status: 'todo',
          location: 'Tutorial Room 3B',
          notes: 'Complete Questions 1 to 4 before tutorial session.',
        },
        {
          id: uid('itm'),
          title: 'Assignment 2: Graph Pathfinding Visualizer',
          category: 'assignment',
          course: 'CS201',
          date: toDateStr(addDays(today, 2)),
          time: '23:59',
          endTime: '',
          priority: 'urgent',
          status: 'in-progress',
          location: 'Canvas Submission Portal',
          notes: 'Implement Dijkstra & A*, write complexity report PDF.',
        },
        {
          id: uid('itm'),
          title: 'Linear Algebra Midterm Quiz',
          category: 'exam',
          course: 'MA104',
          date: toDateStr(addDays(today, 4)),
          time: '10:00',
          endTime: '11:30',
          priority: 'high',
          status: 'todo',
          location: 'Science Block LT1',
          notes: 'Covers eigenvalues, eigenvectors, and orthogonality.',
        },
        {
          id: uid('itm'),
          title: 'Hackathon Team Sync-Up',
          category: 'event',
          course: 'Tech Club',
          date: toDateStr(addDays(today, 1)),
          time: '16:30',
          endTime: '17:30',
          priority: 'medium',
          status: 'todo',
          location: 'Student Hub Level 2',
          notes: 'Finalize UI wireframe and API split.',
        },
        {
          id: uid('itm'),
          title: 'HCI Prototype Usability Reflection',
          category: 'assignment',
          course: 'UX105',
          date: toDateStr(addDays(today, 6)),
          time: '23:59',
          endTime: '',
          priority: 'medium',
          status: 'todo',
          location: 'Moodle',
          notes: '500-word reflection + 3 user test screenshots.',
        },
      ],
    };
  }

  // Persistence
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        state = createSampleData();
        saveState();
        return;
      }
      const parsed = JSON.parse(raw);
      state = {
        classes: Array.isArray(parsed.classes) ? parsed.classes : [],
        items: Array.isArray(parsed.items) ? parsed.items : [],
        isSample: Boolean(parsed.isSample),
      };
    } catch {
      state = { classes: [], items: [], isSample: false };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      showToast('Could not save to browser storage.');
      console.error(err);
    }
  }

  // Theme
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY) || 'light';
    applyTheme(saved);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
    const isDark = theme === 'dark';
    document.getElementById('theme-icon-sun').hidden = !isDark;
    document.getElementById('theme-icon-moon').hidden = isDark;
    document.getElementById('theme-label').textContent = isDark ? 'Light Mode' : 'Dark Mode';
  }

  // Toast with optional Undo
  function showToast(message, undoFn = null) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';

    const span = document.createElement('span');
    span.textContent = message;
    toast.appendChild(span);

    if (undoFn) {
      const btn = document.createElement('button');
      btn.className = 'toast-undo';
      btn.textContent = 'Undo';
      btn.addEventListener('click', () => {
        undoFn();
        toast.remove();
      });
      toast.appendChild(btn);
    }

    container.appendChild(toast);
    setTimeout(() => {
      if (toast.isConnected) toast.remove();
    }, 5200);
  }

  // Search matching
  function matchesSearch(obj, query) {
    if (!query) return true;
    const q = query.toLowerCase();
    const fields = Object.values(obj).filter((v) => typeof v === 'string');
    return fields.some((f) => f.toLowerCase().includes(q));
  }

  // Course Suggestions
  function updateCourseMetadata() {
    const courses = new Set();
    state.classes.forEach((c) => c.code && courses.add(c.code.trim()));
    state.items.forEach((i) => i.course && courses.add(i.course.trim()));
    const sorted = Array.from(courses).sort((a, b) => a.localeCompare(b));

    const datalist = document.getElementById('course-suggestions');
    datalist.innerHTML = sorted.map((c) => `<option value="${escapeHtml(c)}"></option>`).join('');

    const filterCourse = document.getElementById('filter-course');
    const prevVal = ui.filterCourse;
    filterCourse.innerHTML =
      `<option value="all">All Courses</option>` +
      sorted.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    filterCourse.value = sorted.includes(prevVal) ? prevVal : 'all';
    ui.filterCourse = filterCourse.value;
  }

  // Badges & Banner
  function updateBadgesAndBanner() {
    const activeItems = state.items.filter((i) => i.status !== 'done');
    const todayStr = toDateStr(new Date());
    const todayDueOrOverdue = activeItems.filter((i) => i.date && i.date <= todayStr).length;

    const badgeToday = document.getElementById('badge-today');
    badgeToday.textContent = todayDueOrOverdue;
    badgeToday.hidden = todayDueOrOverdue === 0;

    document.getElementById('badge-classes').textContent = state.classes.length;
    document.getElementById('badge-pending').textContent = activeItems.length;

    ['assignment', 'tutorial', 'exam', 'event'].forEach((cat) => {
      const count = activeItems.filter((i) => i.category === cat).length;
      document.getElementById(`count-${cat}`).textContent = count;
    });

    const dismissed = localStorage.getItem(BANNER_DISMISSED_KEY) === '1';
    document.getElementById('sample-banner').hidden = !(state.isSample && !dismissed);
  }

  // Render All
  function render() {
    updateCourseMetadata();
    updateBadgesAndBanner();

    const now = new Date();
    document.getElementById('today-subtitle').textContent = now.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

    if (ui.view === 'overview') renderOverview();
    if (ui.view === 'timetable') renderTimetable();
    if (ui.view === 'tasks') renderTasksView();
    if (ui.view === 'calendar') renderCalendar();
  }

  // 1. OVERVIEW RENDER
  function renderOverview() {
    const today = new Date();
    const todayDow = today.getDay();
    const todayStr = toDateStr(today);

    const activeItems = state.items.filter((i) => i.status !== 'done');
    const overdueCount = activeItems.filter(isItemOverdue).length;
    const todayClasses = state.classes
      .filter((c) => Number(c.day) === todayDow && matchesSearch(c, ui.search))
      .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));

    const assignmentsPending = activeItems.filter((i) => i.category === 'assignment').length;
    const tutorialsPending = activeItems.filter((i) => i.category === 'tutorial').length;
    const completedCount = state.items.filter((i) => i.status === 'done').length;

    const statsEl = document.getElementById('overview-stats');
    statsEl.innerHTML = `
      <div class="stat-card">
        <span class="stat-label">Classes Today</span>
        <span class="stat-value">${todayClasses.length}</span>
        <span class="stat-note">${state.classes.length} total weekly slots</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Assignments Left</span>
        <span class="stat-value">${assignmentsPending}</span>
        <span class="stat-note ${overdueCount > 0 ? 'urgent' : ''}">
          ${overdueCount > 0 ? `${overdueCount} overdue item${overdueCount > 1 ? 's' : ''}` : 'All on track'}
        </span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Tutorial Tasks Left</span>
        <span class="stat-value">${tutorialsPending}</span>
        <span class="stat-note">${activeItems.filter((i) => i.category === 'exam').length} upcoming exam/quiz</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Completed</span>
        <span class="stat-value">${completedCount}</span>
        <span class="stat-note">${activeItems.filter((i) => i.date === todayStr).length} due today</span>
      </div>
    `;

    // Today's Classes
    document.getElementById('today-day-label').textContent = `${DAY_NAMES[todayDow]} Schedule`;
    const todayClassesEl = document.getElementById('today-classes-list');
    if (todayClasses.length === 0) {
      todayClassesEl.innerHTML = `<div class="empty-state">No classes scheduled for ${DAY_NAMES[todayDow]}. Click <strong>Add Class</strong> to insert one.</div>`;
    } else {
      todayClassesEl.innerHTML = todayClasses.map((c) => renderClassRowHtml(c, false)).join('');
    }

    // Upcoming Deadlines & Tasks
    const upcoming = activeItems
      .filter((i) => matchesSearch(i, ui.search))
      .sort((a, b) => parseItemDateTime(a) - parseItemDateTime(b))
      .slice(0, 8);

    const upcomingEl = document.getElementById('upcoming-tasks-list');
    if (upcoming.length === 0) {
      upcomingEl.innerHTML = `<div class="empty-state">No pending assignments, tutorial tasks, or events. Use Quick Add above!</div>`;
    } else {
      upcomingEl.innerHTML = upcoming.map((i) => renderTaskCardHtml(i)).join('');
    }
  }

  function renderClassRowHtml(cls, showDay = true) {
    const typeLabel = CLASS_TYPE_LABELS[cls.type] || cls.type;
    return `
      <div class="class-row" data-edit-class="${escapeHtml(cls.id)}" title="Click to edit or delete">
        <div class="class-color-bar" style="background:${escapeHtml(cls.color || '#4f46e5')}"></div>
        <div class="class-row-time">
          ${showDay ? `<strong>${DAY_SHORT[Number(cls.day)]}</strong> · ` : ''}${escapeHtml(cls.start)}–${escapeHtml(cls.end)}
        </div>
        <div class="class-row-main">
          <div class="class-row-title">${escapeHtml(cls.code)} — ${escapeHtml(cls.name)}</div>
          <div class="class-row-meta">
            ${escapeHtml(typeLabel)}${cls.location ? ` · ${escapeHtml(cls.location)}` : ''}${cls.lecturer ? ` · ${escapeHtml(cls.lecturer)}` : ''}
          </div>
        </div>
      </div>
    `;
  }

  // 2. TIMETABLE RENDER
  function renderTimetable() {
    const daysOrder = ui.timetableDays === 7 ? [1, 2, 3, 4, 5, 6, 0] : [1, 2, 3, 4, 5];
    const filteredClasses = state.classes.filter((c) => {
      if (ui.timetableTypeFilter !== 'all' && c.type !== ui.timetableTypeFilter) return false;
      if (!matchesSearch(c, ui.search)) return false;
      return true;
    });

    // Determine hour range dynamically
    let minHour = 8;
    let maxHour = 20;
    filteredClasses.forEach((c) => {
      const sh = Math.floor(timeToMinutes(c.start) / 60);
      const eh = Math.ceil(timeToMinutes(c.end) / 60);
      if (sh < minHour) minHour = Math.max(0, sh);
      if (eh > maxHour) maxHour = Math.min(24, eh);
    });

    const hourHeight = 56;
    const totalHours = maxHour - minHour;
    const todayDow = new Date().getDay();
    const colTemplate = `74px repeat(${daysOrder.length}, minmax(120px, 1fr))`;

    let headerHtml = `<div class="tt-head-cell">Time</div>`;
    daysOrder.forEach((d) => {
      headerHtml += `<div class="tt-head-cell ${d === todayDow ? 'is-today' : ''}">${DAY_NAMES[d]}</div>`;
    });

    let timeColHtml = `<div class="tt-time-col">`;
    for (let h = minHour; h < maxHour; h++) {
      timeColHtml += `<div class="tt-hour-label">${String(h).padStart(2, '0')}:00</div>`;
    }
    timeColHtml += `</div>`;

    let dayColsHtml = '';
    daysOrder.forEach((dayNum) => {
      const dayClasses = filteredClasses
        .filter((c) => Number(c.day) === dayNum)
        .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));

      const positioned = layoutOverlappingClasses(dayClasses);

      let slotsHtml = '';
      for (let h = minHour; h < maxHour; h++) {
        slotsHtml += `<div class="tt-slot" data-slot-day="${dayNum}" data-slot-hour="${h}" title="Click to add class on ${DAY_NAMES[dayNum]} at ${String(h).padStart(2, '0')}:00"></div>`;
      }

      let blocksHtml = '';
      positioned.forEach(({ cls, lane, totalLanes }) => {
        const startMin = timeToMinutes(cls.start) - minHour * 60;
        const endMin = Math.max(timeToMinutes(cls.end) - minHour * 60, startMin + 30);
        const top = (startMin / 60) * hourHeight;
        const height = Math.max(((endMin - startMin) / 60) * hourHeight - 3, 28);
        const widthPct = 100 / totalLanes;
        const leftPct = lane * widthPct;

        blocksHtml += `
          <div class="tt-class-block"
               data-edit-class="${escapeHtml(cls.id)}"
               style="top:${top}px; height:${height}px; left:calc(${leftPct}% + 3px); width:calc(${widthPct}% - 6px); background:${escapeHtml(cls.color || '#4f46e5')};"
               title="${escapeHtml(cls.code)} ${escapeHtml(cls.name)} (${escapeHtml(cls.start)}-${escapeHtml(cls.end)})">
            <div class="tt-class-code">
              <span>${escapeHtml(cls.code)}</span>
              <span class="tt-class-type">${escapeHtml(CLASS_TYPE_LABELS[cls.type] || cls.type)}</span>
            </div>
            <div class="tt-class-name">${escapeHtml(cls.name)}</div>
            <div class="tt-class-meta">${escapeHtml(cls.start)}–${escapeHtml(cls.end)}${cls.location ? ` · ${escapeHtml(cls.location)}` : ''}</div>
          </div>
        `;
      });

      dayColsHtml += `
        <div class="tt-day-col ${dayNum === todayDow ? 'is-today' : ''}" style="height:${totalHours * hourHeight}px;">
          ${slotsHtml}
          ${blocksHtml}
        </div>
      `;
    });

    const wrapper = document.getElementById('timetable-wrapper');
    wrapper.innerHTML = `
      <div class="timetable-grid" style="grid-template-columns:${colTemplate};">
        ${headerHtml}
      </div>
      <div class="timetable-grid tt-body" style="grid-template-columns:${colTemplate};">
        ${timeColHtml}
        ${dayColsHtml}
      </div>
    `;

    // List below grid
    const listEl = document.getElementById('classes-list-view');
    const sortedAll = [...filteredClasses].sort((a, b) => {
      const da = Number(a.day) === 0 ? 7 : Number(a.day);
      const db = Number(b.day) === 0 ? 7 : Number(b.day);
      if (da !== db) return da - db;
      return timeToMinutes(a.start) - timeToMinutes(b.start);
    });

    if (sortedAll.length === 0) {
      listEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">No classes match your filter. Click <strong>Add Class</strong> or click a slot on the grid.</div>`;
    } else {
      listEl.innerHTML = sortedAll.map((c) => renderClassRowHtml(c, true)).join('');
    }
  }

  function layoutOverlappingClasses(classes) {
    // Assign lanes to overlapping intervals within the same day
    const result = [];
    const active = [];

    classes.forEach((cls) => {
      const start = timeToMinutes(cls.start);
      const end = Math.max(timeToMinutes(cls.end), start + 15);

      for (let i = active.length - 1; i >= 0; i--) {
        if (active[i].end <= start) active.splice(i, 1);
      }

      const usedLanes = new Set(active.map((a) => a.lane));
      let lane = 0;
      while (usedLanes.has(lane)) lane++;

      const item = { cls, start, end, lane, totalLanes: 1 };
      active.push(item);
      result.push(item);

      const maxLane = Math.max(...active.map((a) => a.lane)) + 1;
      active.forEach((a) => {
        a.totalLanes = Math.max(a.totalLanes, maxLane);
      });
    });

    // Second pass to unify totalLanes across overlapping clusters
    for (let i = 0; i < result.length; i++) {
      for (let j = i + 1; j < result.length; j++) {
        if (result[j].start < result[i].end && result[j].end > result[i].start) {
          const maxL = Math.max(result[i].totalLanes, result[j].totalLanes);
          result[i].totalLanes = maxL;
          result[j].totalLanes = maxL;
        }
      }
    }
    return result;
  }

  // 3. TASKS & EVENTS VIEW
  function renderTasksView() {
    let filtered = state.items.filter((item) => {
      if (ui.filterCategory !== 'all' && item.category !== ui.filterCategory) return false;
      if (ui.filterPriority !== 'all' && item.priority !== ui.filterPriority) return false;
      if (ui.filterCourse !== 'all' && (item.course || '').trim() !== ui.filterCourse) return false;
      if (!matchesSearch(item, ui.search)) return false;

      if (ui.filterStatus === 'active') return item.status !== 'done';
      if (ui.filterStatus === 'overdue') return isItemOverdue(item);
      if (ui.filterStatus !== 'all' && item.status !== ui.filterStatus) return false;
      return true;
    });

    filtered.sort((a, b) => {
      if (ui.sortTasks === 'date-asc') return parseItemDateTime(a) - parseItemDateTime(b);
      if (ui.sortTasks === 'date-desc') return parseItemDateTime(b) - parseItemDateTime(a);
      if (ui.sortTasks === 'priority') return (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
      if (ui.sortTasks === 'course') return (a.course || 'zzz').localeCompare(b.course || 'zzz');
      return 0;
    });

    const container = document.getElementById('tasks-container');
    if (filtered.length === 0) {
      container.innerHTML = `<div class="card"><div class="empty-state">No tasks, deadlines, or events match the current filters.</div></div>`;
      return;
    }

    if (ui.sortTasks === 'date-asc' && (ui.filterStatus === 'active' || ui.filterStatus === 'all')) {
      const todayStr = toDateStr(new Date());
      const weekEndStr = toDateStr(addDays(new Date(), 7));
      const groups = [
        { key: 'overdue', title: 'Overdue', items: [] },
        { key: 'today', title: 'Due Today', items: [] },
        { key: 'week', title: 'Next 7 Days', items: [] },
        { key: 'later', title: 'Later', items: [] },
        { key: 'done', title: 'Completed', items: [] },
      ];

      filtered.forEach((item) => {
        if (item.status === 'done') groups[4].items.push(item);
        else if (isItemOverdue(item)) groups[0].items.push(item);
        else if (item.date === todayStr) groups[1].items.push(item);
        else if (item.date <= weekEndStr) groups[2].items.push(item);
        else groups[3].items.push(item);
      });

      container.innerHTML = groups
        .filter((g) => g.items.length > 0)
        .map(
          (g) => `
          <div class="card">
            <div class="task-group-header">
              <h2 class="task-group-title">${escapeHtml(g.title)} <span class="badge badge-due-normal">${g.items.length}</span></h2>
            </div>
            <div class="stack-list">
              ${g.items.map((i) => renderTaskCardHtml(i)).join('')}
            </div>
          </div>
        `
        )
        .join('');
    } else {
      container.innerHTML = `
        <div class="card">
          <div class="stack-list">
            ${filtered.map((i) => renderTaskCardHtml(i)).join('')}
          </div>
        </div>
      `;
    }
  }

  function renderTaskCardHtml(item) {
    const isDone = item.status === 'done';
    const due = formatDueRelative(item);
    const catLabel = CATEGORY_LABELS[item.category] || item.category;
    const statusLabel = item.status === 'in-progress' ? ' · In Progress' : '';

    return `
      <div class="task-card ${isDone ? 'is-done' : ''}">
        <button class="task-check ${isDone ? 'checked' : ''}" data-toggle-item="${escapeHtml(item.id)}" aria-label="Toggle completed" title="Mark as ${isDone ? 'incomplete' : 'done'}">
          ${isDone ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>' : ''}
        </button>
        <div class="task-body">
          <div class="task-top-line">
            <span class="task-title">${escapeHtml(item.title)}</span>
            <span class="badge badge-${escapeHtml(item.category)}">${escapeHtml(catLabel)}</span>
            ${item.course ? `<span class="badge badge-course">${escapeHtml(item.course)}</span>` : ''}
            <span class="badge badge-priority-${escapeHtml(item.priority || 'medium')}">${escapeHtml((item.priority || 'medium').toUpperCase())}</span>
            <span class="badge ${due.cls}">${escapeHtml(due.text)}</span>
          </div>
          <div class="task-meta">
            <span>${escapeHtml(formatReadableDate(item.date))}${item.time ? ` · ${escapeHtml(formatTime12(item.time))}` : ''}${item.endTime ? ` – ${escapeHtml(formatTime12(item.endTime))}` : ''}</span>
            ${item.location ? `<span>📍 ${escapeHtml(item.location)}</span>` : ''}
            ${statusLabel ? `<span><strong>${statusLabel.slice(3)}</strong></span>` : ''}
          </div>
          ${item.notes ? `<div class="task-notes-preview">${escapeHtml(item.notes)}</div>` : ''}
        </div>
        <div class="task-actions">
          <button class="icon-btn-sm" data-edit-item="${escapeHtml(item.id)}" title="Edit" aria-label="Edit item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="icon-btn-sm delete" data-delete-item="${escapeHtml(item.id)}" title="Delete" aria-label="Delete item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      </div>
    `;
  }

  // 4. CALENDAR RENDER
  function renderCalendar() {
    const firstDay = new Date(ui.calYear, ui.calMonth, 1);
    const monthLabel = firstDay.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    document.getElementById('cal-month-label').textContent = monthLabel;

    // Start calendar on Monday
    const startOffset = (firstDay.getDay() + 6) % 7;
    const gridStart = addDays(firstDay, -startOffset);
    const todayStr = toDateStr(new Date());

    const headers = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      .map((d) => `<div class="cal-weekday">${d}</div>`)
      .join('');

    let cellsHtml = '';
    for (let i = 0; i < 42; i++) {
      const cellDate = addDays(gridStart, i);
      const dateStr = toDateStr(cellDate);
      const inMonth = cellDate.getMonth() === ui.calMonth;
      const dow = cellDate.getDay();

      const dayItems = state.items.filter((it) => it.date === dateStr && matchesSearch(it, ui.search));
      const dayClasses = ui.calShowClasses
        ? state.classes.filter((c) => Number(c.day) === dow && matchesSearch(c, ui.search))
        : [];

      const chips = [];
      dayItems.forEach((it) => {
        const bg =
          it.category === 'assignment'
            ? 'var(--danger-soft); color:var(--danger)'
            : it.category === 'tutorial'
            ? 'var(--info-soft); color:var(--info)'
            : it.category === 'exam'
            ? 'var(--warning-soft); color:var(--warning)'
            : 'var(--violet-soft); color:var(--violet)';
        chips.push(`<div class="cal-chip ${it.status === 'done' ? 'done' : ''}" style="background:${bg}">${escapeHtml(it.title)}</div>`);
      });
      dayClasses.forEach((cls) => {
        chips.push(`<div class="cal-chip" style="background:${escapeHtml(cls.color || '#4f46e5')}22; color:${escapeHtml(cls.color || '#4f46e5')}">${escapeHtml(cls.code)} ${escapeHtml(cls.start)}</div>`);
      });

      const visibleChips = chips.slice(0, 3).join('');
      const moreCount = chips.length > 3 ? `<div class="cal-more">+${chips.length - 3} more</div>` : '';

      cellsHtml += `
        <div class="cal-cell ${inMonth ? '' : 'other-month'} ${dateStr === todayStr ? 'is-today' : ''} ${dateStr === ui.calSelectedDate ? 'is-selected' : ''}" data-cal-date="${dateStr}">
          <div class="cal-day-num">${cellDate.getDate()}</div>
          ${visibleChips}
          ${moreCount}
        </div>
      `;
    }

    document.getElementById('calendar-grid').innerHTML = headers + cellsHtml;
    renderCalendarDayPanel();
  }

  function renderCalendarDayPanel() {
    const dateStr = ui.calSelectedDate || toDateStr(new Date());
    const dt = new Date(`${dateStr}T00:00:00`);
    document.getElementById('cal-selected-date-title').textContent = dt.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });

    const dow = dt.getDay();
    const dayItems = state.items
      .filter((it) => it.date === dateStr)
      .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    const dayClasses = state.classes
      .filter((c) => Number(c.day) === dow)
      .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));

    document.getElementById('cal-selected-date-sub').textContent = `${dayClasses.length} class${dayClasses.length === 1 ? '' : 'es'} · ${dayItems.length} task/event${dayItems.length === 1 ? '' : 's'}`;

    const container = document.getElementById('cal-day-items');
    if (dayClasses.length === 0 && dayItems.length === 0) {
      container.innerHTML = `<div class="empty-state">Nothing scheduled on this day. Click <strong>+ Add</strong> to add a deadline, tutorial task, or event.</div>`;
      return;
    }

    let html = '';
    if (dayItems.length > 0) {
      html += dayItems.map((i) => renderTaskCardHtml(i)).join('');
    }
    if (dayClasses.length > 0) {
      html += dayClasses.map((c) => renderClassRowHtml(c, false)).join('');
    }
    container.innerHTML = html;
  }

  // Modal Helpers
  function openModal(id) {
    document.getElementById(id).hidden = false;
  }

  function closeModal(id) {
    document.getElementById(id).hidden = true;
  }

  function openClassModal(classObj = null, prefill = {}) {
    const form = document.getElementById('class-form');
    form.reset();

    const isEdit = Boolean(classObj);
    document.getElementById('class-modal-title').textContent = isEdit ? 'Edit Timetable Class' : 'Add Timetable Class';
    document.getElementById('delete-class-btn').hidden = !isEdit;

    document.getElementById('class-id').value = isEdit ? classObj.id : '';
    document.getElementById('class-code').value = isEdit ? classObj.code : '';
    document.getElementById('class-name').value = isEdit ? classObj.name : '';
    document.getElementById('class-type').value = isEdit ? classObj.type : 'lecture';
    document.getElementById('class-day').value = isEdit ? String(classObj.day) : String(prefill.day ?? 1);
    document.getElementById('class-start').value = isEdit ? classObj.start : prefill.start || '09:00';
    document.getElementById('class-end').value = isEdit ? classObj.end : prefill.end || '11:00';
    document.getElementById('class-location').value = isEdit ? classObj.location || '' : '';
    document.getElementById('class-lecturer').value = isEdit ? classObj.lecturer || '' : '';
    document.getElementById('class-notes').value = isEdit ? classObj.notes || '' : '';

    const color = isEdit ? classObj.color || '#4f46e5' : '#4f46e5';
    selectColorSwatch(color);
    openModal('class-modal');
    document.getElementById('class-code').focus();
  }

  function selectColorSwatch(color) {
    document.getElementById('class-color').value = color;
    document.querySelectorAll('#class-color-swatches .swatch').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.color === color);
    });
  }

  function openItemModal(itemObj = null, prefill = {}) {
    const form = document.getElementById('item-form');
    form.reset();

    const isEdit = Boolean(itemObj);
    document.getElementById('item-modal-title').textContent = isEdit ? 'Edit Task / Event' : 'Add Task / Event';
    document.getElementById('delete-item-btn').hidden = !isEdit;

    document.getElementById('item-id').value = isEdit ? itemObj.id : '';
    document.getElementById('item-title').value = isEdit ? itemObj.title : '';
    document.getElementById('item-category').value = isEdit ? itemObj.category : prefill.category || 'assignment';
    document.getElementById('item-course').value = isEdit ? itemObj.course || '' : '';
    document.getElementById('item-date').value = isEdit ? itemObj.date : prefill.date || toDateStr(new Date());
    document.getElementById('item-time').value = isEdit ? itemObj.time || '' : '23:59';
    document.getElementById('item-end-time').value = isEdit ? itemObj.endTime || '' : '';
    document.getElementById('item-priority').value = isEdit ? itemObj.priority || 'medium' : 'medium';
    document.getElementById('item-status').value = isEdit ? itemObj.status || 'todo' : 'todo';
    document.getElementById('item-location').value = isEdit ? itemObj.location || '' : '';
    document.getElementById('item-notes').value = isEdit ? itemObj.notes || '' : '';

    openModal('item-modal');
    document.getElementById('item-title').focus();
  }

  // CRUD Actions
  function deleteItemById(id) {
    const idx = state.items.findIndex((i) => i.id === id);
    if (idx === -1) return;
    const [removed] = state.items.splice(idx, 1);
    saveState();
    render();
    showToast(`Deleted "${removed.title}"`, () => {
      state.items.splice(idx, 0, removed);
      saveState();
      render();
    });
  }

  function deleteClassById(id) {
    const idx = state.classes.findIndex((c) => c.id === id);
    if (idx === -1) return;
    const [removed] = state.classes.splice(idx, 1);
    saveState();
    render();
    showToast(`Removed class "${removed.code}"`, () => {
      state.classes.splice(idx, 0, removed);
      saveState();
      render();
    });
  }

  function switchView(viewName) {
    ui.view = viewName;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    document.querySelectorAll('.view-panel').forEach((panel) => {
      const active = panel.id === `view-${viewName}`;
      panel.hidden = !active;
      panel.classList.toggle('active', active);
    });

    const titles = {
      overview: 'Overview',
      timetable: 'University Timetable',
      tasks: 'Tasks, Deadlines & Events',
      calendar: 'Academic Calendar',
    };
    document.getElementById('view-title').textContent = titles[viewName] || 'UniFlow';
    closeMobileSidebar();
    render();
  }

  function closeMobileSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-backdrop').classList.remove('open');
  }

  // Event Listeners Setup
  function bindEvents() {
    // Mobile sidebar
    document.getElementById('open-sidebar-btn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.add('open');
      document.getElementById('sidebar-backdrop').classList.add('open');
    });
    document.getElementById('close-sidebar-btn').addEventListener('click', closeMobileSidebar);
    document.getElementById('sidebar-backdrop').addEventListener('click', closeMobileSidebar);

    // Nav tabs
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    document.querySelectorAll('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.goto));
    });

    // Quick category sidebar filters
    document.querySelectorAll('.pill-filter').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.filterCategory = btn.dataset.quickCategory;
        document.getElementById('filter-category').value = ui.filterCategory;
        switchView('tasks');
      });
    });

    // Global search
    document.getElementById('global-search').addEventListener('input', (e) => {
      ui.search = e.target.value.trim();
      render();
    });

    // Topbar add buttons
    document.getElementById('add-class-btn').addEventListener('click', () => openClassModal());
    document.getElementById('add-item-btn').addEventListener('click', () => openItemModal());

    // Quick Add Form
    document.getElementById('qa-date').value = toDateStr(new Date());
    document.getElementById('quick-add-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('qa-title').value.trim();
      if (!title) return;
      state.items.push({
        id: uid('itm'),
        title,
        category: document.getElementById('qa-category').value,
        course: document.getElementById('qa-course').value.trim(),
        date: document.getElementById('qa-date').value || toDateStr(new Date()),
        time: document.getElementById('qa-time').value || '23:59',
        endTime: '',
        priority: 'medium',
        status: 'todo',
        location: '',
        notes: '',
      });
      saveState();
      document.getElementById('qa-title').value = '';
      render();
      showToast(`Added "${title}"`);
    });

    // Timetable controls
    document.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.timetableDays = Number(btn.dataset.days);
        document.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
        renderTimetable();
      });
    });
    document.getElementById('timetable-type-filter').addEventListener('change', (e) => {
      ui.timetableTypeFilter = e.target.value;
      renderTimetable();
    });

    // Tasks view filters
    document.getElementById('filter-category').addEventListener('change', (e) => {
      ui.filterCategory = e.target.value;
      renderTasksView();
    });
    document.getElementById('filter-status').addEventListener('change', (e) => {
      ui.filterStatus = e.target.value;
      renderTasksView();
    });
    document.getElementById('filter-priority').addEventListener('change', (e) => {
      ui.filterPriority = e.target.value;
      renderTasksView();
    });
    document.getElementById('filter-course').addEventListener('change', (e) => {
      ui.filterCourse = e.target.value;
      renderTasksView();
    });
    document.getElementById('sort-tasks').addEventListener('change', (e) => {
      ui.sortTasks = e.target.value;
      renderTasksView();
    });
    document.getElementById('clear-completed-btn').addEventListener('click', () => {
      const doneItems = state.items.filter((i) => i.status === 'done');
      if (doneItems.length === 0) {
        showToast('No completed items to clear.');
        return;
      }
      const backup = [...state.items];
      state.items = state.items.filter((i) => i.status !== 'done');
      saveState();
      render();
      showToast(`Cleared ${doneItems.length} completed item(s)`, () => {
        state.items = backup;
        saveState();
        render();
      });
    });

    // Calendar controls
    document.getElementById('cal-prev-btn').addEventListener('click', () => {
      ui.calMonth -= 1;
      if (ui.calMonth < 0) {
        ui.calMonth = 11;
        ui.calYear -= 1;
      }
      renderCalendar();
    });
    document.getElementById('cal-next-btn').addEventListener('click', () => {
      ui.calMonth += 1;
      if (ui.calMonth > 11) {
        ui.calMonth = 0;
        ui.calYear += 1;
      }
      renderCalendar();
    });
    document.getElementById('cal-today-btn').addEventListener('click', () => {
      const now = new Date();
      ui.calYear = now.getFullYear();
      ui.calMonth = now.getMonth();
      ui.calSelectedDate = toDateStr(now);
      renderCalendar();
    });
    document.getElementById('cal-show-classes').addEventListener('change', (e) => {
      ui.calShowClasses = e.target.checked;
      renderCalendar();
    });
    document.getElementById('cal-add-for-day-btn').addEventListener('click', () => {
      openItemModal(null, { date: ui.calSelectedDate });
    });

    // Delegated clicks inside main content
    document.querySelector('.content-scroll').addEventListener('click', (e) => {
      const toggleBtn = e.target.closest('[data-toggle-item]');
      if (toggleBtn) {
        const id = toggleBtn.dataset.toggleItem;
        const item = state.items.find((i) => i.id === id);
        if (item) {
          item.status = item.status === 'done' ? 'todo' : 'done';
          saveState();
          render();
        }
        return;
      }

      const editItemBtn = e.target.closest('[data-edit-item]');
      if (editItemBtn) {
        const item = state.items.find((i) => i.id === editItemBtn.dataset.editItem);
        if (item) openItemModal(item);
        return;
      }

      const delItemBtn = e.target.closest('[data-delete-item]');
      if (delItemBtn) {
        deleteItemById(delItemBtn.dataset.deleteItem);
        return;
      }

      const editClassEl = e.target.closest('[data-edit-class]');
      if (editClassEl) {
        const cls = state.classes.find((c) => c.id === editClassEl.dataset.editClass);
        if (cls) openClassModal(cls);
        return;
      }

      const slotEl = e.target.closest('[data-slot-day]');
      if (slotEl) {
        const day = Number(slotEl.dataset.slotDay);
        const hour = Number(slotEl.dataset.slotHour);
        const start = `${String(hour).padStart(2, '0')}:00`;
        const end = `${String(Math.min(hour + 1, 23)).padStart(2, '0')}:00`;
        openClassModal(null, { day, start, end });
        return;
      }

      const calCell = e.target.closest('[data-cal-date]');
      if (calCell) {
        ui.calSelectedDate = calCell.dataset.calDate;
        renderCalendar();
      }
    });

    // Color swatches
    document.querySelectorAll('#class-color-swatches .swatch').forEach((btn) => {
      btn.addEventListener('click', () => selectColorSwatch(btn.dataset.color));
    });

    // Class Form Submit & Delete
    document.getElementById('class-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const start = document.getElementById('class-start').value;
      const end = document.getElementById('class-end').value;
      if (timeToMinutes(end) <= timeToMinutes(start)) {
        alert('End time must be after start time.');
        return;
      }

      const id = document.getElementById('class-id').value;
      const payload = {
        id: id || uid('cls'),
        code: document.getElementById('class-code').value.trim(),
        name: document.getElementById('class-name').value.trim(),
        type: document.getElementById('class-type').value,
        day: Number(document.getElementById('class-day').value),
        start,
        end,
        location: document.getElementById('class-location').value.trim(),
        lecturer: document.getElementById('class-lecturer').value.trim(),
        color: document.getElementById('class-color').value || '#4f46e5',
        notes: document.getElementById('class-notes').value.trim(),
      };

      if (id) {
        const idx = state.classes.findIndex((c) => c.id === id);
        if (idx !== -1) state.classes[idx] = payload;
        showToast(`Updated class "${payload.code}"`);
      } else {
        state.classes.push(payload);
        showToast(`Added class "${payload.code}"`);
      }
      saveState();
      closeModal('class-modal');
      render();
    });

    document.getElementById('delete-class-btn').addEventListener('click', () => {
      const id = document.getElementById('class-id').value;
      if (!id) return;
      closeModal('class-modal');
      deleteClassById(id);
    });

    // Item Form Submit & Delete
    document.getElementById('item-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('item-id').value;
      const payload = {
        id: id || uid('itm'),
        title: document.getElementById('item-title').value.trim(),
        category: document.getElementById('item-category').value,
        course: document.getElementById('item-course').value.trim(),
        date: document.getElementById('item-date').value,
        time: document.getElementById('item-time').value,
        endTime: document.getElementById('item-end-time').value,
        priority: document.getElementById('item-priority').value,
        status: document.getElementById('item-status').value,
        location: document.getElementById('item-location').value.trim(),
        notes: document.getElementById('item-notes').value.trim(),
      };

      if (id) {
        const idx = state.items.findIndex((i) => i.id === id);
        if (idx !== -1) state.items[idx] = payload;
        showToast(`Updated "${payload.title}"`);
      } else {
        state.items.push(payload);
        showToast(`Added "${payload.title}"`);
      }
      saveState();
      closeModal('item-modal');
      render();
    });

    document.getElementById('delete-item-btn').addEventListener('click', () => {
      const id = document.getElementById('item-id').value;
      if (!id) return;
      closeModal('item-modal');
      deleteItemById(id);
    });

    // Close modal buttons & backdrop click & Escape
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.hidden = true;
      });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop').forEach((m) => (m.hidden = true));
      }
    });

    // Theme toggle
    document.getElementById('theme-toggle-btn').addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });

    // Export / Import / Sample / Clear All
    document.getElementById('export-btn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `uniflow-backup-${toDateStr(new Date())}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Exported schedule & tasks JSON.');
    });

    document.getElementById('import-input').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!Array.isArray(parsed.classes) || !Array.isArray(parsed.items)) {
            throw new Error('Invalid backup format');
          }
          state = {
            classes: parsed.classes,
            items: parsed.items,
            isSample: false,
          };
          saveState();
          render();
          showToast(`Imported ${state.classes.length} classes & ${state.items.length} tasks/events.`);
        } catch {
          alert('Invalid JSON backup file. Please select a valid UniFlow export.');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    document.getElementById('sample-data-btn').addEventListener('click', () => {
      if (
        (state.classes.length > 0 || state.items.length > 0) &&
        !confirm('Replace your current timetable and tasks with sample university data?')
      ) {
        return;
      }
      localStorage.removeItem(BANNER_DISMISSED_KEY);
      state = createSampleData();
      saveState();
      render();
      showToast('Sample university data loaded.');
    });

    const clearAll = () => {
      if (!confirm('Clear all classes, assignments, tutorial tasks, and events?')) return;
      const backup = JSON.parse(JSON.stringify(state));
      state = { classes: [], items: [], isSample: false };
      saveState();
      render();
      showToast('Cleared all data.', () => {
        state = backup;
        saveState();
        render();
      });
    };

    document.getElementById('clear-data-btn').addEventListener('click', clearAll);
    document.getElementById('clear-sample-btn').addEventListener('click', clearAll);
    document.getElementById('dismiss-sample-banner').addEventListener('click', () => {
      localStorage.setItem(BANNER_DISMISSED_KEY, '1');
      updateBadgesAndBanner();
    });
  }

  // Initialize
  initTheme();
  loadState();
  bindEvents();
  render();
})();
