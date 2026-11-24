/**
 * Minimal TODO - Main Application Orchestrator
 */
document.addEventListener('DOMContentLoaded', () => {
    const { api, theme, tags, folders, todos, profile, shortcuts } = TodoApp;

    // Route Protection: verify authenticated session
    const token = api.getToken();
    if (!token) {
        window.location.href = 'login.html';
        return;
    }

    // Verify token validity with backend in background
    api.apiFetch('/auth/user/me').then((res) => {
        if (res?.ok && res.data?.data) {
            api.setUser(res.data.data);
        }
    });

    // Initialize Theme
    theme.initTheme();

    // Load State from Cache for Instant First Paint
    folders.loadCached();
    todos.loadCached();

    const refreshUI = () => {
        const activeFolderId = folders.getActiveFolderId();
        const currentTodos = todos.getTodos();

        folders.updateFolderHeader();
        tags.updateFiltersUI(currentTodos, activeFolderId);
        todos.renderTodos(activeFolderId);
    };

    // Event Bindings
    tags.bindTagFilterEvents(refreshUI);

    folders.bindFolderEvents({
        getTodos: () => todos.getTodos(),
        onFolderChange: () => {
            tags.clearActiveFilters();
            refreshUI();
        }
    });

    todos.bindTodoEvents({
        onTodoChange: () => {
            refreshUI();
            folders.renderFolderCards(todos.getTodos());
        }
    });

    profile.bindProfileEvents();

    shortcuts.initShortcuts({
        onFolderCycle: () => {
            tags.clearActiveFilters();
            refreshUI();
        }
    });

    // Background Synchronization with Backend
    const syncWithBackend = async () => {
        // 1. Fetch folders
        let fetchedFolders = await api.fetchAllFolders();
        if (!Array.isArray(fetchedFolders) || fetchedFolders.length === 0 || !fetchedFolders.some(f => f.is_default)) {
            const createInboxRes = await api.createFolder('Inbox', true);
            if (createInboxRes?.ok) {
                fetchedFolders = await api.fetchAllFolders();
            }
        }

        folders.setFolders(fetchedFolders.map(f => ({
            id: f.id,
            name: f.name,
            is_default: Boolean(f.is_default)
        })));

        const currentFolders = folders.getFolders();
        let activeId = folders.getActiveFolderId();
        if (!currentFolders.some(f => f.id === activeId)) {
            const def = currentFolders.find(f => f.is_default) || currentFolders[0];
            folders.setActiveFolderId(def ? def.id : 0);
        }

        // 2. Fetch todos
        const fetchedTodos = await api.fetchAllTodos();
        todos.setTodos(fetchedTodos.map(t => ({
            id: t.id,
            folder_id: t.folder_id,
            title: t.title,
            completed: Boolean(t.completed)
        })));

        // 3. Backfill / reconcile any tags in todos with backend
        for (const t of todos.getTodos()) {
            if (tags.extractTagNames(t.title).length > 0) {
                api.syncTagsForTodo(t.id, t.title).catch(() => {});
            }
        }

        refreshUI();
    };

    // Initial render from local cache, then live sync
    refreshUI();
    syncWithBackend();
});
