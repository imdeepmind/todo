/**
 * Minimal TODO - Todos Manager
 */
window.TodoApp = window.TodoApp || {};

TodoApp.todos = (() => {
    const { STORAGE_KEYS } = TodoApp.config;
    const { api, tags } = TodoApp;

    let todos = [];

    const loadCached = () => {
        try {
            const raw = localStorage.getItem(STORAGE_KEYS.CACHED_TODOS);
            if (raw) todos = JSON.parse(raw);
        } catch (_) {}
        if (!Array.isArray(todos)) todos = [];
    };

    const saveCache = () => {
        try {
            localStorage.setItem(STORAGE_KEYS.CACHED_TODOS, JSON.stringify(todos));
        } catch (_) {}
    };

    const renderTodos = (activeFolderId) => {
        const todoList = document.getElementById('todo-list');
        const emptyState = document.getElementById('empty-state');
        const clearAllBtn = document.getElementById('clear-all-btn');
        if (!todoList || !emptyState) return;

        todoList.innerHTML = '';
        const currentFolderTodos = todos.filter(t => t.folder_id === activeFolderId);

        if (clearAllBtn) {
            if (currentFolderTodos.length >= 2) {
                clearAllBtn.classList.add('visible');
            } else {
                clearAllBtn.classList.remove('visible');
            }
        }

        const filteredTodos = currentFolderTodos.filter(tags.matchesFilters);

        if (filteredTodos.length === 0) {
            const activeFolder = TodoApp.folders.getActiveFolder();
            if (currentFolderTodos.length === 0) {
                emptyState.textContent = activeFolder.is_default 
                    ? 'No tasks for today.' 
                    : `No tasks in ${activeFolder.name}.`;
            } else {
                emptyState.textContent = 'No tasks matching selected filters.';
            }
            emptyState.classList.add('active');
        } else {
            emptyState.classList.remove('active');
            filteredTodos.forEach((todo) => {
                const todoItem = document.createElement('div');
                todoItem.className = `todo-item ${todo.completed ? 'completed' : ''}`;
                todoItem.innerHTML = `
                    <label class="checkbox-container">
                        <input type="checkbox" ${todo.completed ? 'checked' : ''} data-id="${todo.id}">
                        <span class="checkmark"></span>
                    </label>
                    <span class="todo-title">${tags.parseTitleWithHashtags(todo.title)}</span>
                    <button class="icon-btn delete-btn" data-id="${todo.id}" aria-label="Delete todo">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter">
                            <line x1="18" y1="6" x2="6" y2="18"></line>
                            <line x1="6" y1="6" x2="18" y2="18"></line>
                        </svg>
                    </button>
                `;
                todoList.appendChild(todoItem);
            });
        }
    };

    const openTodoModal = () => {
        const modal = document.getElementById('modal-overlay');
        const indicator = document.getElementById('modal-folder-indicator');
        const input = document.getElementById('todo-input');
        if (!modal) return;

        modal.classList.add('active');
        const activeFolder = TodoApp.folders.getActiveFolder();
        if (indicator) {
            indicator.innerHTML = `Folder: <span class="folder-badge">${tags.escapeHTML(activeFolder.name)}</span>`;
        }
        if (input) {
            input.value = '';
            setTimeout(() => input.focus(), 50);
        }
    };

    const closeTodoModal = () => {
        const modal = document.getElementById('modal-overlay');
        if (modal) modal.classList.remove('active');
    };

    const bindTodoEvents = ({ onTodoChange }) => {
        const addBtn = document.getElementById('add-btn');
        const cancelBtn = document.getElementById('cancel-btn');
        const confirmBtn = document.getElementById('confirm-btn');
        const modalOverlay = document.getElementById('modal-overlay');
        const todoInput = document.getElementById('todo-input');
        const todoList = document.getElementById('todo-list');
        const clearAllBtn = document.getElementById('clear-all-btn');

        if (addBtn) addBtn.addEventListener('click', openTodoModal);
        if (cancelBtn) cancelBtn.addEventListener('click', closeTodoModal);

        if (modalOverlay) {
            modalOverlay.addEventListener('click', (e) => {
                if (e.target === modalOverlay) closeTodoModal();
            });
        }

        const handleAddTodo = async () => {
            const title = todoInput ? todoInput.value.trim() : '';
            if (!title) return;

            if (confirmBtn) confirmBtn.disabled = true;
            const activeFolder = TodoApp.folders.getActiveFolder();

            const res = await api.createTodo(title, activeFolder.id);
            if (confirmBtn) confirmBtn.disabled = false;

            if (res?.ok) {
                const fetched = await api.fetchAllTodos();
                todos = fetched.map(t => ({
                    id: t.id,
                    folder_id: t.folder_id,
                    title: t.title,
                    completed: Boolean(t.completed)
                }));

                const createdTodo = todos.find(t => t.folder_id === activeFolder.id && t.title === title);
                if (createdTodo) {
                    api.syncTagsForTodo(createdTodo.id, title).catch(console.error);
                }

                saveCache();
                closeTodoModal();
                if (typeof onTodoChange === 'function') onTodoChange();
            } else {
                api.showToast(res?.data?.message || 'Failed to add task.', 'error');
            }
        };

        if (confirmBtn) confirmBtn.addEventListener('click', handleAddTodo);
        if (todoInput) {
            todoInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') handleAddTodo();
            });
        }

        if (todoList) {
            todoList.addEventListener('click', async (e) => {
                const target = e.target;

                // Toggle Checkbox
                if (target.type === 'checkbox') {
                    const todoItem = target.closest('.todo-item');
                    const todoId = parseInt(target.dataset.id, 10);
                    const todo = todos.find(t => t.id === todoId);

                    if (todo) {
                        const previousState = todo.completed;
                        const newState = target.checked;
                        todo.completed = newState;

                        if (todoItem) {
                            if (newState) todoItem.classList.add('completed');
                            else todoItem.classList.remove('completed');
                        }
                        saveCache();

                        const res = await api.updateTodoStatus(todoId, newState);
                        if (!res?.ok) {
                            todo.completed = previousState;
                            target.checked = previousState;
                            if (todoItem) {
                                if (previousState) todoItem.classList.add('completed');
                                else todoItem.classList.remove('completed');
                            }
                            saveCache();
                            api.showToast('Failed to update task status.', 'error');
                        }
                    }
                }

                // Delete Button
                const deleteBtn = target.closest('.delete-btn');
                if (deleteBtn) {
                    const todoItem = deleteBtn.closest('.todo-item');
                    const todoId = parseInt(deleteBtn.dataset.id, 10);

                    if (!isNaN(todoId)) {
                        if (todoItem) {
                            todoItem.style.pointerEvents = 'none';
                            todoItem.classList.add('deleting');
                        }

                        const res = await api.deleteTodo(todoId);
                        if (res?.ok) {
                            setTimeout(() => {
                                todos = todos.filter(t => t.id !== todoId);
                                saveCache();
                                if (typeof onTodoChange === 'function') onTodoChange();
                            }, 280);
                        } else {
                            if (todoItem) {
                                todoItem.style.pointerEvents = 'auto';
                                todoItem.classList.remove('deleting');
                            }
                            api.showToast(res?.data?.message || 'Failed to delete task.', 'error');
                        }
                    }
                }
            });
        }

        if (clearAllBtn) {
            clearAllBtn.addEventListener('click', async () => {
                const activeFolder = TodoApp.folders.getActiveFolder();
                const items = document.querySelectorAll('.todo-item');
                items.forEach(item => {
                    item.style.pointerEvents = 'none';
                    item.classList.add('deleting');
                });

                const res = await api.clearFolderTodos(activeFolder.id);
                if (res?.ok) {
                    setTimeout(() => {
                        todos = todos.filter(t => t.folder_id !== activeFolder.id);
                        saveCache();
                        if (typeof onTodoChange === 'function') onTodoChange();
                    }, 280);
                } else {
                    items.forEach(item => {
                        item.style.pointerEvents = 'auto';
                        item.classList.remove('deleting');
                    });
                    api.showToast(res?.data?.message || 'Failed to clear tasks.', 'error');
                }
            });
        }
    };

    return {
        loadCached,
        saveCache,
        renderTodos,
        openTodoModal,
        closeTodoModal,
        bindTodoEvents,
        getTodos: () => todos,
        setTodos: (newTodos) => { todos = newTodos; saveCache(); }
    };
})();

