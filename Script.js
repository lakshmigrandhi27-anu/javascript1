(() => {
  'use strict';

  /* ------------------------------------------------------------------ */
  /*  STATE                                                             */
  /* ------------------------------------------------------------------ */
  const STORAGE_KEY = 'todo-app.tasks';

  /** @type {{id: string, text: string, completed: boolean, createdAt: number}[]} */
  let tasks = loadTasks();
  let currentFilter = 'all'; // 'all' | 'active' | 'completed'
  let editingId = null;      // id of task currently being edited, or null

  /* ------------------------------------------------------------------ */
  /*  DOM REFERENCES                                                    */
  /* ------------------------------------------------------------------ */
  const form = document.getElementById('task-form');
  const input = document.getElementById('task-input');
  const list = document.getElementById('task-list');
  const emptyState = document.getElementById('empty-state');
  const itemsLeftEl = document.getElementById('items-left');
  const summaryEl = document.getElementById('task-summary');
  const clearCompletedBtn = document.getElementById('clear-completed');
  const filterBtns = document.querySelectorAll('.filter-btn');

  /* ------------------------------------------------------------------ */
  /*  PERSISTENCE (localStorage)                                        */
  /* ------------------------------------------------------------------ */
  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (err) {
      console.error('Failed to load tasks from localStorage:', err);
      return [];
    }
  }

  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (err) {
      console.error('Failed to save tasks to localStorage:', err);
    }
  }

  /* ------------------------------------------------------------------ */
  /*  CRUD OPERATIONS                                                    */
  /* ------------------------------------------------------------------ */
  function createTask(text) {
    const trimmed = text.trim();
    if (!trimmed) return;

    tasks.push({
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
      text: trimmed,
      completed: false,
      createdAt: Date.now(),
    });

    saveTasks();
    render();
  }

  function updateTaskText(id, newText) {
    const trimmed = newText.trim();
    const task = tasks.find((t) => t.id === id);
    if (!task) return;

    // Empty edit = delete the task (common UX convention)
    if (!trimmed) {
      deleteTask(id);
      return;
    }

    task.text = trimmed;
    saveTasks();
    render();
  }

  function toggleTaskCompleted(id) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    task.completed = !task.completed;
    saveTasks();
    render();
  }

  function deleteTask(id) {
    tasks = tasks.filter((t) => t.id !== id);
    saveTasks();
    render();
  }

  function clearCompleted() {
    tasks = tasks.filter((t) => !t.completed);
    saveTasks();
    render();
  }

  /* ------------------------------------------------------------------ */
  /*  FILTERING                                                          */
  /* ------------------------------------------------------------------ */
  function getFilteredTasks() {
    switch (currentFilter) {
      case 'active':
        return tasks.filter((t) => !t.completed);
      case 'completed':
        return tasks.filter((t) => t.completed);
      default:
        return tasks;
    }
  }

  function setFilter(filter) {
    currentFilter = filter;
    filterBtns.forEach((btn) => {
      const isActive = btn.dataset.filter === filter;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });
    render();
  }

  /* ------------------------------------------------------------------ */
  /*  RENDERING (dynamic DOM creation)                                   */
  /* ------------------------------------------------------------------ */
  function render() {
    const filtered = getFilteredTasks();

    list.innerHTML = '';

    if (tasks.length === 0) {
      emptyState.hidden = false;
      emptyState.textContent = 'Nothing here yet. Add your first task above.';
    } else if (filtered.length === 0) {
      emptyState.hidden = false;
      emptyState.textContent = `No ${currentFilter} tasks.`;
    } else {
      emptyState.hidden = true;
      const fragment = document.createDocumentFragment();
      filtered.forEach((task) => fragment.appendChild(buildTaskElement(task)));
      list.appendChild(fragment);
    }

    const activeCount = tasks.filter((t) => !t.completed).length;
    const completedCount = tasks.length - activeCount;
    itemsLeftEl.textContent = `${activeCount} item${activeCount === 1 ? '' : 's'} left`;
    summaryEl.textContent = `${tasks.length} total · ${completedCount} completed`;
    clearCompletedBtn.disabled = completedCount === 0;
  }

  function buildTaskElement(task) {
    const li = document.createElement('li');
    li.className = 'task-item' + (task.completed ? ' is-completed' : '');
    li.dataset.id = task.id;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'task-item__checkbox';
    checkbox.checked = task.completed;
    checkbox.setAttribute('aria-label', `Mark "${task.text}" as ${task.completed ? 'active' : 'completed'}`);
    li.appendChild(checkbox);

    if (editingId === task.id) {
      const editInput = document.createElement('input');
      editInput.type = 'text';
      editInput.className = 'task-item__edit-input';
      editInput.value = task.text;
      editInput.maxLength = 200;
      li.appendChild(editInput);
      // Focus after insertion
      requestAnimationFrame(() => {
        editInput.focus();
        editInput.select();
      });
    } else {
      const label = document.createElement('span');
      label.className = 'task-item__label';
      label.textContent = task.text;
      label.title = 'Double-click to edit';
      li.appendChild(label);
    }

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'task-item__delete';
    deleteBtn.innerHTML = '&times;';
    deleteBtn.setAttribute('aria-label', `Delete "${task.text}"`);
    li.appendChild(deleteBtn);

    return li;
  }

  /* ------------------------------------------------------------------ */
  /*  EVENT HANDLING (delegated on the list container)                   */
  /* ------------------------------------------------------------------ */
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    createTask(input.value);
    input.value = '';
    input.focus();
  });

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => setFilter(btn.dataset.filter));
  });

  clearCompletedBtn.addEventListener('click', clearCompleted);

  // Single delegated click listener handles checkbox toggle + delete for every task item.
  list.addEventListener('click', (e) => {
    const li = e.target.closest('.task-item');
    if (!li) return;
    const id = li.dataset.id;

    if (e.target.classList.contains('task-item__checkbox')) {
      toggleTaskCompleted(id);
    } else if (e.target.classList.contains('task-item__delete')) {
      deleteTask(id);
    }
  });

  // Double-click a label to enter edit mode (delegated).
  list.addEventListener('dblclick', (e) => {
    const label = e.target.closest('.task-item__label');
    if (!label) return;
    const li = e.target.closest('.task-item');
    editingId = li.dataset.id;
    render();
  });

  // Delegated keydown/blur handling for the edit input (Enter = save, Escape = cancel).
  list.addEventListener('keydown', (e) => {
    if (!e.target.classList.contains('task-item__edit-input')) return;
    const li = e.target.closest('.task-item');
    const id = li.dataset.id;

    if (e.key === 'Enter') {
      updateTaskText(id, e.target.value);
      editingId = null;
    } else if (e.key === 'Escape') {
      editingId = null;
      render();
    }
  });

  list.addEventListener(
    'blur',
    (e) => {
      if (!e.target.classList.contains('task-item__edit-input')) return;
      const li = e.target.closest('.task-item');
      const id = li.dataset.id;
      if (editingId === id) {
        updateTaskText(id, e.target.value);
        editingId = null;
      }
    },
    true // capture, since blur doesn't bubble
  );

  /* ------------------------------------------------------------------ */
  /*  INIT                                                               */
  /* ------------------------------------------------------------------ */
  render();
})();