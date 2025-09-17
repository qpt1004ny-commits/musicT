// State
let tasks = [];
let currentFilter = 'all';
let searchQuery = '';
let isEditing = false;
let editingId = null;
let currentMonth = new Date();

// DOM refs
const form = document.getElementById('todo-form');
const titleInput = document.getElementById('title');
const dateInput = document.getElementById('date');
const descriptionInput = document.getElementById('description');
const submitBtn = document.getElementById('submit-btn');
const cancelEditBtn = document.getElementById('cancel-edit-btn');

const tabListBtn = document.getElementById('tab-list');
const tabCalendarBtn = document.getElementById('tab-calendar');
const panelList = document.getElementById('panel-list');
const panelCalendar = document.getElementById('panel-calendar');

const listContainer = document.getElementById('todo-list');
const chipButtons = document.querySelectorAll('.chip');
const searchInput = document.getElementById('search');

const calendarTitle = document.getElementById('calendar-title');
const calendarCells = document.getElementById('calendar-cells');
const prevMonthBtn = document.getElementById('prev-month');
const nextMonthBtn = document.getElementById('next-month');

// Utils
function generateId() {
  return 't_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function saveTasks() {
  localStorage.setItem('todos', JSON.stringify(tasks));
}

function loadTasks() {
  try {
    const raw = localStorage.getItem('todos');
    tasks = raw ? JSON.parse(raw) : [];
  } catch (e) {
    tasks = [];
  }
}

function formatDateYYYYMMDD(date) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function koreanMonthTitle(date) {
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월`;
}

function getVisibleTasks() {
  return tasks.filter(t => {
    if (currentFilter === 'active' && t.completed) return false;
    if (currentFilter === 'completed' && !t.completed) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const hay = `${t.title} ${t.description || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

// CRUD
function addTask({ title, date, description }) {
  const newTask = {
    id: generateId(),
    title: title.trim(),
    date: formatDateYYYYMMDD(date),
    description: (description || '').trim(),
    completed: false,
    createdAt: Date.now(),
  };
  tasks.push(newTask);
  saveTasks();
  render();
}

function updateTask(id, updates) {
  const idx = tasks.findIndex(t => t.id === id);
  if (idx === -1) return;
  tasks[idx] = { ...tasks[idx], ...updates };
  saveTasks();
  render();
}

function deleteTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  saveTasks();
  render();
}

function toggleComplete(id, completed) {
  updateTask(id, { completed });
}

// Rendering - List
function renderList() {
  const visible = getVisibleTasks().sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
  listContainer.innerHTML = '';
  if (visible.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'todo-item';
    empty.innerHTML = '<div style="grid-column: 1 / -1; text-align:center; color: var(--muted);">할 일이 비어있습니다</div>';
    listContainer.appendChild(empty);
    return;
  }

  for (const t of visible) {
    const li = document.createElement('li');
    li.className = 'todo-item' + (t.completed ? ' is-completed' : '');

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'todo-complete';
    checkbox.checked = t.completed;
    checkbox.addEventListener('change', () => toggleComplete(t.id, checkbox.checked));

    const content = document.createElement('div');
    const title = document.createElement('div');
    title.className = 'todo-title';
    title.textContent = t.title;
    const meta = document.createElement('div');
    meta.className = 'todo-meta';
    meta.textContent = `${t.date}${t.description ? ' · ' + t.description : ''}`;
    content.appendChild(title);
    content.appendChild(meta);

    const actions = document.createElement('div');
    actions.className = 'todo-actions';
    const editBtn = document.createElement('button');
    editBtn.className = 'icon-btn';
    editBtn.title = '수정';
    editBtn.textContent = '✏️';
    editBtn.addEventListener('click', () => beginEdit(t));

    const delBtn = document.createElement('button');
    delBtn.className = 'icon-btn';
    delBtn.title = '삭제';
    delBtn.textContent = '🗑️';
    delBtn.addEventListener('click', () => {
      if (confirm('삭제하시겠어요?')) deleteTask(t.id);
    });

    actions.appendChild(editBtn);
    actions.appendChild(delBtn);

    li.appendChild(checkbox);
    li.appendChild(content);
    li.appendChild(actions);
    listContainer.appendChild(li);
  }
}

// Rendering - Calendar
function renderCalendar() {
  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth(); // 0-indexed
  const firstDay = new Date(year, month, 1);
  const startDayIdx = firstDay.getDay(); // 0=Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  calendarTitle.textContent = koreanMonthTitle(currentMonth);
  calendarCells.innerHTML = '';

  // Leading blanks
  for (let i = 0; i < startDayIdx; i++) {
    const cell = document.createElement('div');
    cell.className = 'calendar__cell';
    calendarCells.appendChild(cell);
  }

  const tasksByDate = groupTasksByDate();

  for (let day = 1; day <= daysInMonth; day++) {
    const cell = document.createElement('div');
    cell.className = 'calendar__cell';
    const dateLabel = document.createElement('div');
    dateLabel.className = 'calendar__date';
    dateLabel.textContent = String(day);
    const pills = document.createElement('div');
    pills.className = 'calendar__pills';
    const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const items = (tasksByDate.get(key) || []).slice();

    // Apply current filters to calendar as well
    const filteredItems = items.filter(t => {
      if (currentFilter === 'active' && t.completed) return false;
      if (currentFilter === 'completed' && !t.completed) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const hay = `${t.title} ${t.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const maxVisible = 3;
    filteredItems.slice(0, maxVisible).forEach(t => {
      const pill = document.createElement('div');
      pill.className = 'pill pill--task';
      pill.title = t.description || '';
      pill.textContent = t.title;
      pill.addEventListener('click', () => beginEdit(t));
      pills.appendChild(pill);
    });
    const hiddenCount = filteredItems.length - Math.min(filteredItems.length, maxVisible);
    if (hiddenCount > 0) {
      const more = document.createElement('div');
      more.className = 'pill pill--more';
      more.textContent = `+${hiddenCount} 더보기`;
      more.addEventListener('click', () => {
        // Switch to list view filtered by this date
        switchToList();
        searchInput.value = '';
        searchQuery = '';
        currentFilter = 'all';
        chipSync();
        // Quick filter by date via search bar prefix
        searchInput.value = `date:${key}`;
        searchQuery = `date:${key}`;
        render();
      });
      pills.appendChild(more);
    }

    cell.appendChild(dateLabel);
    cell.appendChild(pills);
    calendarCells.appendChild(cell);
  }
}

function groupTasksByDate() {
  const map = new Map();
  for (const t of tasks) {
    const key = t.date || '';
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(t);
  }
  return map;
}

// View switching
function switchToList() {
  tabListBtn.classList.add('is-active');
  tabCalendarBtn.classList.remove('is-active');
  panelList.hidden = false;
  panelCalendar.hidden = true;
  panelList.classList.add('is-active');
  panelCalendar.classList.remove('is-active');
  tabListBtn.setAttribute('aria-selected', 'true');
  tabCalendarBtn.setAttribute('aria-selected', 'false');
}
function switchToCalendar() {
  tabCalendarBtn.classList.add('is-active');
  tabListBtn.classList.remove('is-active');
  panelCalendar.hidden = false;
  panelList.hidden = true;
  panelCalendar.classList.add('is-active');
  panelList.classList.remove('is-active');
  tabCalendarBtn.setAttribute('aria-selected', 'true');
  tabListBtn.setAttribute('aria-selected', 'false');
}

// Edit mode
function beginEdit(task) {
  isEditing = true;
  editingId = task.id;
  titleInput.value = task.title;
  dateInput.value = task.date;
  descriptionInput.value = task.description || '';
  submitBtn.textContent = '수정 완료';
  cancelEditBtn.hidden = false;
  switchToList();
}

function endEdit() {
  isEditing = false;
  editingId = null;
  submitBtn.textContent = '추가';
  cancelEditBtn.hidden = true;
  form.reset();
}

// Event wiring
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const title = titleInput.value.trim();
  const date = dateInput.value;
  const description = descriptionInput.value.trim();
  if (!title || !date) return;
  if (isEditing && editingId) {
    updateTask(editingId, { title, date: formatDateYYYYMMDD(date), description });
    endEdit();
  } else {
    addTask({ title, date, description });
    form.reset();
  }
});

cancelEditBtn.addEventListener('click', endEdit);

tabListBtn.addEventListener('click', switchToList);
tabCalendarBtn.addEventListener('click', () => { switchToCalendar(); renderCalendar(); });

chipButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    chipButtons.forEach(b => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    currentFilter = btn.dataset.filter;
    render();
  });
});

function chipSync() {
  chipButtons.forEach(b => {
    b.classList.toggle('is-active', b.dataset.filter === currentFilter);
  });
}

searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value.trim();
  render();
});

prevMonthBtn.addEventListener('click', () => {
  currentMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1);
  renderCalendar();
});
nextMonthBtn.addEventListener('click', () => {
  currentMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1);
  renderCalendar();
});

// Global render
function render() {
  renderList();
  if (!panelCalendar.hidden) renderCalendar();
}

// Startup
function init() {
  loadTasks();
  // Default date to today
  dateInput.value = formatDateYYYYMMDD(new Date());

  // Enhance search: support date:YYYY-MM-DD prefix to filter by exact date
  const originalGetVisible = getVisibleTasks;
  // Monkey patch search processing for date: prefix when rendering list
  window.getVisibleTasks = function() {
    const base = originalGetVisible();
    if (!searchQuery.startsWith('date:')) return base;
    const dateKey = searchQuery.slice(5);
    return base.filter(t => t.date === dateKey);
  };

  render();
  renderCalendar();
}

document.addEventListener('DOMContentLoaded', init);


