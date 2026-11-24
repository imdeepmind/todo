/**
 * Minimal TODO - API Client & Session Service
 */
window.TodoApp = window.TodoApp || {};

TodoApp.api = (() => {
    const { API_BASE_URL, STORAGE_KEYS } = TodoApp.config;

    const getToken = () => localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
    const setToken = (token) => localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, token);

    const getUser = () => {
        try {
            const raw = localStorage.getItem(STORAGE_KEYS.AUTH_USER);
            return raw ? JSON.parse(raw) : null;
        } catch (_) {
            return null;
        }
    };

    const setUser = (user) => {
        try {
            localStorage.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(user));
        } catch (_) {}
    };

    const clearSession = () => {
        localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
        localStorage.removeItem(STORAGE_KEYS.AUTH_USER);
        localStorage.removeItem(STORAGE_KEYS.CACHED_FOLDERS);
        localStorage.removeItem(STORAGE_KEYS.CACHED_TODOS);
        localStorage.removeItem(STORAGE_KEYS.ACTIVE_FOLDER_ID);
        localStorage.removeItem('todos');
        localStorage.removeItem('folders');
    };

    const showToast = (message, type = 'info') => {
        let toast = document.getElementById('app-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'app-toast';
            toast.style.position = 'fixed';
            toast.style.bottom = '24px';
            toast.style.left = '50%';
            toast.style.transform = 'translateX(-50%)';
            toast.style.padding = '8px 16px';
            toast.style.fontSize = '12px';
            toast.style.fontWeight = '600';
            toast.style.letterSpacing = '0.05em';
            toast.style.textTransform = 'uppercase';
            toast.style.zIndex = '99999';
            toast.style.borderRadius = '0';
            toast.style.border = '1px solid var(--border-color)';
            toast.style.transition = 'opacity 0.2s';
            toast.style.pointerEvents = 'none';
            document.body.appendChild(toast);
        }
        toast.textContent = message;
        if (type === 'error') {
            toast.style.background = '#dc2626';
            toast.style.color = '#ffffff';
        } else {
            toast.style.background = 'var(--text-color)';
            toast.style.color = 'var(--bg-color)';
        }
        toast.style.opacity = '1';
        clearTimeout(toast._timeout);
        toast._timeout = setTimeout(() => {
            toast.style.opacity = '0';
        }, 3000);
    };

    const apiFetch = async (endpoint, options = {}) => {
        const token = getToken();
        if (!token && !options.public) {
            window.location.href = 'login.html';
            return null;
        }

        const headers = {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
            ...(options.headers || {})
        };

        try {
            const response = await fetch(`${API_BASE_URL}${endpoint}`, {
                ...options,
                headers
            });

            if (response.status === 401 && !options.public) {
                clearSession();
                window.location.href = 'login.html';
                return null;
            }

            const data = await response.json().catch(() => null);
            return { ok: response.ok, status: response.status, data };
        } catch (err) {
            console.error('API Fetch error:', err);
            return { ok: false, status: 0, error: err };
        }
    };

    // Folders API
    const fetchAllFolders = async () => {
        let allFolders = [];
        let page = 1;
        let totalPages = 1;
        while (page <= totalPages) {
            const res = await apiFetch(`/todo_folders/?limit=100&page=${page}`);
            if (!res?.ok || !res.data?.data) break;
            const pageItems = res.data.data.data || [];
            allFolders.push(...pageItems);
            totalPages = res.data.data.pagination?.totalPages || 1;
            page++;
        }
        return allFolders;
    };

    const createFolder = async (name, isDefault = false) => {
        return await apiFetch('/todo_folders/', {
            method: 'POST',
            body: JSON.stringify({ name, is_default: isDefault })
        });
    };

    const deleteFolder = async (id) => {
        return await apiFetch(`/todo_folders/id/${id}`, {
            method: 'DELETE'
        });
    };

    // Todos API
    const fetchAllTodos = async () => {
        let allTodos = [];
        let page = 1;
        let totalPages = 1;
        while (page <= totalPages) {
            const res = await apiFetch(`/todo_todos/?limit=100&page=${page}&orderBy=id&orderDir=asc`);
            if (!res?.ok || !res.data?.data) break;
            const pageItems = res.data.data.data || [];
            allTodos.push(...pageItems);
            totalPages = res.data.data.pagination?.totalPages || 1;
            page++;
        }
        return allTodos;
    };

    const createTodo = async (title, folderId) => {
        return await apiFetch('/todo_todos/', {
            method: 'POST',
            body: JSON.stringify({
                title,
                folder_id: folderId,
                completed: false
            })
        });
    };

    const updateTodoStatus = async (id, completed) => {
        return await apiFetch(`/todo_todos/user_id/0?id_eq=${id}`, {
            method: 'PATCH',
            body: JSON.stringify({ completed })
        });
    };

    const deleteTodo = async (id) => {
        return await apiFetch(`/todo_todos/id/${id}`, {
            method: 'DELETE'
        });
    };

    const clearFolderTodos = async (folderId) => {
        return await apiFetch(`/todo_todos/folder_id/${folderId}`, {
            method: 'DELETE'
        });
    };

    const migrateFolderTodos = async (fromFolderId, toFolderId) => {
        return await apiFetch(`/todo_todos/user_id/0?folder_id_eq=${fromFolderId}`, {
            method: 'PATCH',
            body: JSON.stringify({ folder_id: toFolderId })
        });
    };

    // Tags API
    const syncTagsForTodo = async (todoId, title) => {
        if (!todoId || !title) return;
        const matches = title.match(/(?:^|\s)#([a-zA-Z0-9_-]+)/g);
        if (!matches) return;
        const tagNames = Array.from(new Set(matches.map(m => m.trim().toLowerCase().substring(1))));
        if (tagNames.length === 0) return;

        const tagsRes = await apiFetch('/todo_tags/?limit=100');
        let existingTags = tagsRes?.data?.data?.data || [];

        for (const tagName of tagNames) {
            let tag = existingTags.find(t => t.name.toLowerCase() === tagName);
            if (!tag) {
                const createRes = await apiFetch('/todo_tags/', {
                    method: 'POST',
                    body: JSON.stringify({ name: tagName })
                });
                if (createRes?.ok || createRes?.status === 409) {
                    const refetch = await apiFetch(`/todo_tags/?name_eq=${encodeURIComponent(tagName)}`);
                    tag = refetch?.data?.data?.data?.[0];
                    if (tag) existingTags.push(tag);
                }
            }

            if (tag && tag.id) {
                await apiFetch('/todo_todo_tags/', {
                    method: 'POST',
                    body: JSON.stringify({ todo_id: todoId, tag_id: tag.id })
                });
            }
        }
    };

    return {
        getToken,
        setToken,
        getUser,
        setUser,
        clearSession,
        showToast,
        apiFetch,
        fetchAllFolders,
        createFolder,
        deleteFolder,
        fetchAllTodos,
        createTodo,
        updateTodoStatus,
        deleteTodo,
        clearFolderTodos,
        migrateFolderTodos,
        syncTagsForTodo
    };
})();

