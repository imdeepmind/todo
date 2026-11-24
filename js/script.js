document.addEventListener('DOMContentLoaded', () => {
    const API_BASE_URL = 'http://127.0.0.1:4001/api/v1';

    // Route Protection: verify authenticated session
    const token = localStorage.getItem('auth_token');
    if (!token) {
        window.location.href = 'login.html';
        return;
    }

    // Centralized authenticated API fetch helper
    const apiFetch = async (endpoint, options = {}) => {
        const currentToken = localStorage.getItem('auth_token');
        if (!currentToken) {
            window.location.href = 'login.html';
            return null;
        }

        const headers = {
            'Authorization': `Bearer ${currentToken}`,
            'Content-Type': 'application/json',
            ...(options.headers || {})
        };

        try {
            const response = await fetch(`${API_BASE_URL}${endpoint}`, {
                ...options,
                headers
            });

            if (response.status === 401) {
                localStorage.removeItem('auth_token');
                localStorage.removeItem('auth_user');
                localStorage.removeItem('cached_folders');
                localStorage.removeItem('cached_todos');
                localStorage.removeItem('activeFolderId');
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

    // Lightweight minimalist toast notification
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

    // Verify token validity and cache user info
    apiFetch('/auth/user/me').then((res) => {
        if (res?.ok && res.data?.data) {
            localStorage.setItem('auth_user', JSON.stringify(res.data.data));
        }
    });

    const todoList = document.getElementById('todo-list');
    const emptyState = document.getElementById('empty-state');
    const addBtn = document.getElementById('add-btn');
    const modalOverlay = document.getElementById('modal-overlay');
    const todoInput = document.getElementById('todo-input');
    const confirmBtn = document.getElementById('confirm-btn');
    const cancelBtn = document.getElementById('cancel-btn');
    const themeToggle = document.getElementById('theme-toggle');
    const sunIcon = themeToggle.querySelector('.sun-icon');
    const moonIcon = themeToggle.querySelector('.moon-icon');
    const clearAllBtn = document.getElementById('clear-all-btn');
    const tagFiltersContainer = document.getElementById('tag-filters-container');
    const modalFolderIndicator = document.getElementById('modal-folder-indicator');

    // Folders Elements
    const folderBtn = document.getElementById('folder-btn');
    const activeFolderIndicator = document.getElementById('active-folder-indicator');
    const currentFolderName = document.getElementById('current-folder-name');
    const foldersModalOverlay = document.getElementById('folders-modal-overlay');
    const foldersCloseBtn = document.getElementById('folders-close-btn');
    const createFolderForm = document.getElementById('create-folder-form');
    const createFolderInput = document.getElementById('create-folder-input');
    const folderCardsGrid = document.getElementById('folder-cards-grid');

    // Profile Elements
    const profileBtn = document.getElementById('profile-btn');
    const profileModalOverlay = document.getElementById('profile-modal-overlay');
    const profileCloseBtn = document.getElementById('profile-close-btn');
    const profileEmail = document.getElementById('profile-email');
    const profileUserId = document.getElementById('profile-user-id');
    const profileStatus = document.getElementById('profile-status');
    const profilePasswordForm = document.getElementById('profile-password-form');
    const profileAlert = document.getElementById('profile-alert');
    const logoutBtn = document.getElementById('logout-btn');
    const deleteAccountBtn = document.getElementById('delete-account-btn');

    // Initialize State from Cache for Instant First Paint
    let folders = [];
    try {
        const cached = localStorage.getItem('cached_folders');
        if (cached) folders = JSON.parse(cached);
    } catch (_) {}
    if (!Array.isArray(folders) || folders.length === 0) {
        folders = [{ id: 0, name: 'Inbox', is_default: true }];
    }

    let activeFolderId = null;
    const savedActiveFolderId = localStorage.getItem('activeFolderId');
    if (savedActiveFolderId !== null && savedActiveFolderId !== undefined && savedActiveFolderId !== '') {
        const parsed = parseInt(savedActiveFolderId, 10);
        if (!isNaN(parsed)) {
            activeFolderId = parsed;
        }
    }
    if (activeFolderId === null || !folders.some(f => f.id === activeFolderId)) {
        const def = folders.find(f => f.is_default) || folders[0];
        activeFolderId = def ? def.id : 0;
    }

    let todos = [];
    try {
        const cachedTodos = localStorage.getItem('cached_todos');
        if (cachedTodos) todos = JSON.parse(cachedTodos);
    } catch (_) {}
    if (!Array.isArray(todos)) todos = [];

    let isDarkMode = localStorage.getItem('theme') === 'dark';
    let activeFilters = new Set();

    const saveCache = () => {
        try {
            localStorage.setItem('cached_folders', JSON.stringify(folders));
            localStorage.setItem('cached_todos', JSON.stringify(todos));
            localStorage.setItem('activeFolderId', activeFolderId !== null ? String(activeFolderId) : '');
        } catch (_) {}
    };

    const getActiveFolder = () => {
        return folders.find(f => f.id === activeFolderId) || folders.find(f => f.is_default) || folders[0] || { id: 0, name: 'Inbox', is_default: true };
    };

    // Helper to fetch all folders across pages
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

    // Helper to fetch all todos across pages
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

    // Helper to extract clean tag names from a title
    const extractTagNames = (title) => {
        if (!title) return [];
        const matches = title.match(/(?:^|\s)#([a-zA-Z0-9_-]+)/g);
        if (!matches) return [];
        return Array.from(new Set(matches.map(m => m.trim().toLowerCase().substring(1))));
    };

    // Helper to sync tags for a todo into backend todo_tags and todo_todo_tags
    const syncTagsForTodo = async (todoId, title) => {
        const tagNames = extractTagNames(title);
        if (tagNames.length === 0 || !todoId) return;

        // Fetch existing user tags from backend
        const tagsRes = await apiFetch('/todo_tags/?limit=100');
        let existingTags = tagsRes?.data?.data?.data || [];

        for (const tagName of tagNames) {
            let tag = existingTags.find(t => t.name.toLowerCase() === tagName);
            if (!tag) {
                // Create tag in backend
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
                // Link in todo_todo_tags
                await apiFetch('/todo_todo_tags/', {
                    method: 'POST',
                    body: JSON.stringify({ todo_id: todoId, tag_id: tag.id })
                });
            }
        }
    };

    // Initialize Theme
    const updateTheme = () => {
        if (isDarkMode) {
            document.body.classList.add('dark-mode');
            document.body.classList.remove('light-mode');
            sunIcon.style.display = 'none';
            moonIcon.style.display = 'block';
        } else {
            document.body.classList.add('light-mode');
            document.body.classList.remove('dark-mode');
            sunIcon.style.display = 'block';
            moonIcon.style.display = 'none';
        }
        localStorage.setItem('theme', isDarkMode ? 'dark' : 'light');
    };

    updateTheme();

    themeToggle.addEventListener('click', () => {
        isDarkMode = !isDarkMode;
        updateTheme();
    });

    // Convert a word to a deterministic, high-contrast HSL color
    const stringToColor = (word) => {
        let hash = 0;
        for (let i = 0; i < word.length; i++) {
            hash = word.charCodeAt(i) + ((hash << 5) - hash);
        }
        const hue = Math.abs(hash) % 360;
        const sat = 70 + (Math.abs(hash >> 3) % 15);
        const light = 40 + (Math.abs(hash >> 6) % 10);
        return `hsl(${hue}, ${sat}%, ${light}%)`;
    };

    // Generate color configuration for a tag
    const getTagColorConfig = (tag) => {
        let hash = 0;
        for (let i = 0; i < tag.length; i++) {
            hash = tag.charCodeAt(i) + ((hash << 5) - hash);
        }
        const hue = Math.abs(hash) % 360;
        const sat = 70 + (Math.abs(hash >> 3) % 15);
        const light = 40 + (Math.abs(hash >> 6) % 10);
        
        return {
            color: `hsl(${hue}, ${sat}%, ${light}%)`,
            inactive: `hsla(${hue}, ${sat}%, ${light}%, 0.08)`,
            inactiveHover: `hsla(${hue}, ${sat}%, ${light}%, 0.18)`,
            border: `hsla(${hue}, ${sat}%, ${light}%, 0.3)`,
            glow: `hsla(${hue}, ${sat}%, ${light}%, 0.35)`
        };
    };

    // Helper to escape HTML and prevent XSS
    const escapeHTML = (str) => {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    };

    // Parse todo title, escape it, and replace hashtag words with dynamic styled chips
    const parseTitleWithHashtags = (title) => {
        const escaped = escapeHTML(title);
        return escaped.replace(/(^|\s)(#([a-zA-Z0-9_-]+))/g, (match, space, hashtag, word) => {
            const color = stringToColor(word.toLowerCase());
            return `${space}<span class="hashtag-chip" style="background-color: ${color};">${hashtag}</span>`;
        });
    };

    // Extract unique tags from todo titles in the current active folder
    const getUniqueTags = () => {
        const tags = new Set();
        todos.forEach(todo => {
            if (todo.folder_id !== activeFolderId) return;
            const matches = todo.title.match(/(?:^|\s)#([a-zA-Z0-9_-]+)/g);
            if (matches) {
                matches.forEach(match => {
                    tags.add(match.trim().toLowerCase().substring(1));
                });
            }
        });
        return Array.from(tags).sort();
    };

    // Check if todo matches active filters
    const matchesFilters = (todo) => {
        if (activeFilters.size === 0) return true;
        const matches = todo.title.match(/(?:^|\s)#([a-zA-Z0-9_-]+)/g);
        if (!matches) return false;
        const todoTags = matches.map(m => m.trim().toLowerCase().substring(1));
        return todoTags.some(tag => activeFilters.has(tag));
    };

    // Update filter UI checkbox list
    const updateFilters = () => {
        const uniqueTags = getUniqueTags();
        
        activeFilters.forEach(tag => {
            if (!uniqueTags.includes(tag)) {
                activeFilters.delete(tag);
            }
        });

        if (uniqueTags.length === 0) {
            tagFiltersContainer.classList.remove('visible');
            tagFiltersContainer.innerHTML = '';
            return;
        }

        tagFiltersContainer.classList.add('visible');

        tagFiltersContainer.innerHTML = uniqueTags.map(tag => {
            const isChecked = activeFilters.has(tag);
            const colorConfig = getTagColorConfig(tag);
            return `
                <label class="tag-filter-item" style="--tag-bg-color: ${colorConfig.color}; --tag-bg-inactive: ${colorConfig.inactive}; --tag-bg-inactive-hover: ${colorConfig.inactiveHover}; --tag-bg-border: ${colorConfig.border}; --tag-glow-color: ${colorConfig.glow};">
                    <input type="checkbox" data-tag="${tag}" ${isChecked ? 'checked' : ''}>
                    <span class="tag-filter-chip">
                        <span class="tag-filter-checkmark"></span>
                        <span class="tag-text">#${tag}</span>
                    </span>
                </label>
            `;
        }).join('');
    };

    tagFiltersContainer.addEventListener('change', (e) => {
        const target = e.target;
        if (target.type === 'checkbox' && target.dataset.tag) {
            const tag = target.dataset.tag;
            if (target.checked) {
                activeFilters.add(tag);
            } else {
                activeFilters.delete(tag);
            }
            renderTodos();
        }
    });

    // Update Header Current Folder Indicator
    const updateFolderHeader = () => {
        const activeFolder = getActiveFolder();
        if (currentFolderName) {
            currentFolderName.textContent = activeFolder.name;
        }
    };

    // Render Small Folder Cards inside the Folders Modal
    const renderFolderCards = () => {
        if (!folderCardsGrid) return;

        folderCardsGrid.innerHTML = folders.map(folder => {
            const isActive = folder.id === activeFolderId;
            const folderTodos = todos.filter(t => t.folder_id === folder.id);
            const pendingCount = folderTodos.filter(t => !t.completed).length;
            const completedCount = folderTodos.filter(t => t.completed).length;
            const totalCount = folderTodos.length;

            const statsText = totalCount === 0 
                ? 'EMPTY' 
                : `${pendingCount} PENDING · ${completedCount} DONE`;

            return `
                <div class="folder-card ${isActive ? 'active' : ''}" data-folder-id="${folder.id}" role="button" tabindex="0">
                    <div class="folder-card-top">
                        <div class="folder-card-title-group">
                            <span class="folder-card-name" title="${escapeHTML(folder.name)}">${escapeHTML(folder.name)}</span>
                            ${isActive ? '<span class="folder-card-badge">Active</span>' : ''}
                        </div>
                        ${!folder.is_default ? `
                            <button class="folder-card-delete" data-delete-id="${folder.id}" title="Delete folder" aria-label="Delete ${escapeHTML(folder.name)} folder">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="square">
                                    <line x1="18" y1="6" x2="6" y2="18"></line>
                                    <line x1="6" y1="6" x2="18" y2="18"></line>
                                </svg>
                            </button>
                        ` : ''}
                    </div>
                    <div class="folder-card-stats">
                        <span>${statsText}</span>
                    </div>
                </div>
            `;
        }).join('');
    };

    // Folders Modal Controls
    const openFoldersModal = () => {
        foldersModalOverlay.classList.add('active');
        renderFolderCards();
        createFolderInput.value = '';
        setTimeout(() => {
            createFolderInput.focus();
        }, 50);
    };

    const closeFoldersModal = () => {
        foldersModalOverlay.classList.remove('active');
    };

    folderBtn.addEventListener('click', openFoldersModal);
    activeFolderIndicator.addEventListener('click', openFoldersModal);
    foldersCloseBtn.addEventListener('click', closeFoldersModal);

    foldersModalOverlay.addEventListener('click', (e) => {
        if (e.target === foldersModalOverlay) {
            closeFoldersModal();
        }
    });

    // Create New Folder
    createFolderForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = createFolderInput.value.trim();
        if (!name) return;

        const existing = folders.find(f => f.name.toLowerCase() === name.toLowerCase());
        if (existing) {
            activeFolderId = existing.id;
            saveCache();
            activeFilters.clear();
            updateFolderHeader();
            updateFilters();
            renderTodos();
            closeFoldersModal();
            return;
        }

        const submitBtn = createFolderForm.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;

        const res = await apiFetch('/todo_folders/', {
            method: 'POST',
            body: JSON.stringify({ name, is_default: false })
        });

        if (submitBtn) submitBtn.disabled = false;

        if (res?.ok) {
            const fetched = await fetchAllFolders();
            folders = fetched.map(f => ({
                id: f.id,
                name: f.name,
                is_default: Boolean(f.is_default)
            }));
            const created = folders.find(f => f.name.toLowerCase() === name.toLowerCase());
            if (created) {
                activeFolderId = created.id;
            }
            saveCache();
            activeFilters.clear();
            updateFolderHeader();
            renderFolderCards();
            updateFilters();
            renderTodos();
            closeFoldersModal();
        } else {
            const msg = res?.data?.message || 'Failed to create folder.';
            showToast(msg, 'error');
        }
    });

    // Card Click & Delete Event Delegation
    folderCardsGrid.addEventListener('click', async (e) => {
        const deleteBtn = e.target.closest('.folder-card-delete');
        if (deleteBtn) {
            e.stopPropagation();
            const folderIdToDelete = parseInt(deleteBtn.dataset.deleteId, 10);
            const targetFolder = folders.find(f => f.id === folderIdToDelete);
            if (!targetFolder || targetFolder.is_default) return;

            const defaultFolder = folders.find(f => f.is_default) || folders[0];
            deleteBtn.disabled = true;

            // Reassign tasks in this folder to default inbox
            await apiFetch(`/todo_todos/user_id/0?folder_id_eq=${folderIdToDelete}`, {
                method: 'PATCH',
                body: JSON.stringify({ folder_id: defaultFolder.id })
            });

            // Delete folder record
            const delRes = await apiFetch(`/todo_folders/id/${folderIdToDelete}`, {
                method: 'DELETE'
            });

            if (delRes?.ok) {
                // Safely migrate tasks in local state
                todos.forEach(todo => {
                    if (todo.folder_id === folderIdToDelete) {
                        todo.folder_id = defaultFolder.id;
                    }
                });

                folders = folders.filter(f => f.id !== folderIdToDelete);
                if (activeFolderId === folderIdToDelete) {
                    activeFolderId = defaultFolder.id;
                }

                saveCache();
                activeFilters.clear();
                updateFolderHeader();
                renderFolderCards();
                updateFilters();
                renderTodos();
            } else {
                deleteBtn.disabled = false;
                showToast(delRes?.data?.message || 'Failed to delete folder.', 'error');
            }
            return;
        }

        const card = e.target.closest('.folder-card');
        if (card && card.dataset.folderId) {
            const selectedFolderId = parseInt(card.dataset.folderId, 10);
            if (!isNaN(selectedFolderId) && selectedFolderId !== activeFolderId) {
                activeFolderId = selectedFolderId;
                saveCache();
                activeFilters.clear();
                updateFolderHeader();
                updateFilters();
                renderTodos();
            }
            closeFoldersModal();
        }
    });

    // Profile Modal Controls
    const showProfileAlert = (message, type = 'error') => {
        if (!profileAlert) return;
        profileAlert.textContent = message;
        profileAlert.className = `auth-alert visible ${type}`;
    };

    const clearProfileAlert = () => {
        if (!profileAlert) return;
        profileAlert.textContent = '';
        profileAlert.className = 'auth-alert';
    };

    const openProfileModal = async () => {
        clearProfileAlert();
        const authToken = localStorage.getItem('auth_token');
        if (!authToken) {
            window.location.href = 'login.html';
            return;
        }

        // Populate from cached user info first
        try {
            const cachedUser = JSON.parse(localStorage.getItem('auth_user'));
            const email = cachedUser?.username || 'user@example.com';
            const userId = cachedUser?.id ? `#${cachedUser.id}` : '-';
            const isVerified = cachedUser?.verified ?? true;
            const provider = cachedUser?.provider || 'up-auth';

            if (profileEmail) profileEmail.textContent = email;
            if (profileUserId) profileUserId.textContent = userId;
            if (profileStatus) {
                profileStatus.textContent = isVerified ? 'Verified' : 'Unverified';
                profileStatus.className = `profile-badge ${isVerified ? 'verified' : 'unverified'}`;
            }
            const profileProvider = document.getElementById('profile-provider');
            if (profileProvider) profileProvider.textContent = provider === 'up-auth' ? 'Email & Password' : provider;
        } catch (_) {}

        if (profilePasswordForm) profilePasswordForm.reset();
        profileModalOverlay.classList.add('active');

        // Fetch fresh profile from backend
        const res = await apiFetch('/auth/user/me');
        if (res?.ok && res.data?.data) {
            const u = res.data.data;
            localStorage.setItem('auth_user', JSON.stringify(u));
            if (profileEmail) profileEmail.textContent = u.username;
            if (profileUserId) profileUserId.textContent = `#${u.id}`;
            if (profileStatus) {
                profileStatus.textContent = u.verified ? 'Verified' : 'Unverified';
                profileStatus.className = `profile-badge ${u.verified ? 'verified' : 'unverified'}`;
            }
            const profileProvider = document.getElementById('profile-provider');
            if (profileProvider) profileProvider.textContent = u.provider === 'up-auth' ? 'Email & Password' : u.provider;
        }
    };

    const closeProfileModal = () => {
        if (profileModalOverlay) {
            profileModalOverlay.classList.remove('active');
        }
    };

    if (profileBtn) profileBtn.addEventListener('click', openProfileModal);
    if (profileCloseBtn) profileCloseBtn.addEventListener('click', closeProfileModal);

    if (profileModalOverlay) {
        profileModalOverlay.addEventListener('click', (e) => {
            if (e.target === profileModalOverlay) {
                closeProfileModal();
            }
        });
    }

    if (profilePasswordForm) {
        profilePasswordForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            clearProfileAlert();
            const currentPass = document.getElementById('profile-current-password')?.value;
            const newPass = document.getElementById('profile-new-password')?.value;
            const confirmPass = document.getElementById('profile-confirm-password')?.value;
            const submitBtn = document.getElementById('profile-password-submit-btn') || profilePasswordForm.querySelector('button[type="submit"]');

            if (!currentPass || !newPass || !confirmPass) {
                showProfileAlert('Please fill in all password fields.');
                return;
            }

            if (newPass.length < 6) {
                showProfileAlert('New password must be at least 6 characters.');
                return;
            }

            if (newPass !== confirmPass) {
                showProfileAlert('New passwords do not match.');
                return;
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Updating...';
            }

            const res = await apiFetch('/auth/change-password', {
                method: 'POST',
                body: JSON.stringify({
                    existingPassword: currentPass,
                    newPassword: newPass,
                }),
            });

            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = 'Update Password';
            }

            if (!res?.ok) {
                const message = res?.data?.message || 'Failed to update password.';
                showProfileAlert(message);
            } else {
                showProfileAlert('Password updated successfully!', 'success');
                profilePasswordForm.reset();
            }
        });
    }

    if (deleteAccountBtn) {
        deleteAccountBtn.addEventListener('click', async () => {
            const confirmed = window.confirm('Are you sure you want to permanently delete your account? All your tasks and folders will be deleted permanently.');
            if (!confirmed) return;

            deleteAccountBtn.disabled = true;
            deleteAccountBtn.textContent = 'Deleting...';

            const res = await apiFetch('/auth/user/me', {
                method: 'DELETE',
            });

            if (!res?.ok) {
                const message = res?.data?.message || 'Failed to delete account.';
                showProfileAlert(message);
                deleteAccountBtn.disabled = false;
                deleteAccountBtn.textContent = 'Delete Account';
            } else {
                localStorage.removeItem('auth_token');
                localStorage.removeItem('auth_user');
                localStorage.removeItem('cached_todos');
                localStorage.removeItem('cached_folders');
                localStorage.removeItem('activeFolderId');
                localStorage.removeItem('todos');
                localStorage.removeItem('folders');
                window.location.href = 'login.html?deleted=true';
            }
        });
    }

    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('auth_token');
            localStorage.removeItem('auth_user');
            localStorage.removeItem('cached_todos');
            localStorage.removeItem('cached_folders');
            localStorage.removeItem('activeFolderId');
            window.location.href = 'login.html';
        });
    }

    // Render Todos
    const renderTodos = () => {
        todoList.innerHTML = '';
        const currentFolderTodos = todos.filter(t => t.folder_id === activeFolderId);
        
        if (currentFolderTodos.length >= 2) {
            clearAllBtn.classList.add('visible');
        } else {
            clearAllBtn.classList.remove('visible');
        }
        
        const filteredTodos = currentFolderTodos.filter(matchesFilters);
        
        if (filteredTodos.length === 0) {
            const activeFolder = getActiveFolder();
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
                    <span class="todo-title">${parseTitleWithHashtags(todo.title)}</span>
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

    // Todo Modal Controls
    const openModal = () => {
        modalOverlay.classList.add('active');
        const activeFolder = getActiveFolder();
        if (modalFolderIndicator) {
            modalFolderIndicator.innerHTML = `Folder: <span class="folder-badge">${escapeHTML(activeFolder.name)}</span>`;
        }
        todoInput.value = '';
        setTimeout(() => {
            todoInput.focus();
        }, 50);
    };

    const closeModal = () => {
        modalOverlay.classList.remove('active');
    };

    addBtn.addEventListener('click', openModal);
    cancelBtn.addEventListener('click', closeModal);

    modalOverlay.addEventListener('click', (e) => {
        if (e.target === modalOverlay) {
            closeModal();
        }
    });

    const addTodo = async () => {
        const title = todoInput.value.trim();
        if (!title) return;

        confirmBtn.disabled = true;
        const activeFolder = getActiveFolder();

        const res = await apiFetch('/todo_todos/', {
            method: 'POST',
            body: JSON.stringify({
                title,
                folder_id: activeFolder.id,
                completed: false
            })
        });

        confirmBtn.disabled = false;

        if (res?.ok) {
            const fetched = await fetchAllTodos();
            todos = fetched.map(t => ({
                id: t.id,
                folder_id: t.folder_id,
                title: t.title,
                completed: Boolean(t.completed)
            }));

            // Sync tags to backend todo_tags and todo_todo_tags
            const createdTodo = todos.find(t => t.folder_id === activeFolder.id && t.title === title);
            if (createdTodo) {
                syncTagsForTodo(createdTodo.id, title).catch(console.error);
            }

            saveCache();
            updateFilters();
            renderTodos();
            closeModal();
        } else {
            showToast(res?.data?.message || 'Failed to add task.', 'error');
        }
    };

    confirmBtn.addEventListener('click', addTodo);
    todoInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') addTodo();
    });

    // Event Delegation for list actions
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
                
                if (newState) {
                    todoItem.classList.add('completed');
                } else {
                    todoItem.classList.remove('completed');
                }
                saveCache();

                const res = await apiFetch(`/todo_todos/user_id/0?id_eq=${todoId}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ completed: newState })
                });

                if (!res?.ok) {
                    todo.completed = previousState;
                    target.checked = previousState;
                    if (previousState) {
                        todoItem.classList.add('completed');
                    } else {
                        todoItem.classList.remove('completed');
                    }
                    saveCache();
                    showToast('Failed to update task status.', 'error');
                }
            }
        }
        
        // Delete Button
        const deleteBtn = target.closest('.delete-btn');
        if (deleteBtn) {
            const todoItem = deleteBtn.closest('.todo-item');
            const todoId = parseInt(deleteBtn.dataset.id, 10);
            
            if (!isNaN(todoId)) {
                todoItem.style.pointerEvents = 'none';
                todoItem.classList.add('deleting');
                
                const res = await apiFetch(`/todo_todos/id/${todoId}`, {
                    method: 'DELETE'
                });

                if (res?.ok) {
                    setTimeout(() => {
                        todos = todos.filter(t => t.id !== todoId);
                        saveCache();
                        updateFilters();
                        renderTodos();
                    }, 280);
                } else {
                    todoItem.style.pointerEvents = 'auto';
                    todoItem.classList.remove('deleting');
                    showToast(res?.data?.message || 'Failed to delete task.', 'error');
                }
            }
        }
    });

    // Clear All Button Logic
    clearAllBtn.addEventListener('click', async () => {
        const activeFolder = getActiveFolder();
        const items = document.querySelectorAll('.todo-item');
        items.forEach(item => {
            item.style.pointerEvents = 'none';
            item.classList.add('deleting');
        });

        const res = await apiFetch(`/todo_todos/folder_id/${activeFolder.id}`, {
            method: 'DELETE'
        });

        if (res?.ok) {
            setTimeout(() => {
                todos = todos.filter(t => t.folder_id !== activeFolder.id);
                saveCache();
                updateFilters();
                renderTodos();
            }, 280);
        } else {
            items.forEach(item => {
                item.style.pointerEvents = 'auto';
                item.classList.remove('deleting');
            });
            showToast(res?.data?.message || 'Failed to clear tasks.', 'error');
        }
    });

    // Folder cycling helper for keyboard shortcuts
    const cycleFolder = (direction) => {
        if (folders.length <= 1) return;
        const currentIndex = folders.findIndex(f => f.id === activeFolderId);
        if (currentIndex === -1) return;
        const nextIndex = (currentIndex + direction + folders.length) % folders.length;
        activeFolderId = folders[nextIndex].id;
        saveCache();
        activeFilters.clear();
        updateFolderHeader();
        updateFilters();
        renderTodos();
    };

    // Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
        // Handle modal escapes
        if (foldersModalOverlay.classList.contains('active')) {
            if (e.key === 'Escape') {
                closeFoldersModal();
                return;
            }
        }

        if (modalOverlay.classList.contains('active')) {
            if (e.key === 'Escape') {
                closeModal();
                return;
            }
        }

        if (profileModalOverlay && profileModalOverlay.classList.contains('active')) {
            if (e.key === 'Escape') {
                closeProfileModal();
                return;
            }
        }

        // Avoid triggering shortcuts if user is typing in any input
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
            return;
        }

        const key = e.key.toLowerCase();

        // 'a' - Open Add Task Modal
        if (key === 'a') {
            e.preventDefault();
            openModal();
        }
        // 'f' - Open Folders Modal
        else if (key === 'f') {
            e.preventDefault();
            openFoldersModal();
        }
        // 'p' - Open Profile Settings Modal
        else if (key === 'p') {
            e.preventDefault();
            openProfileModal();
        }
        // '[' - Previous Folder
        else if (e.key === '[') {
            e.preventDefault();
            cycleFolder(-1);
        }
        // ']' - Next Folder
        else if (e.key === ']') {
            e.preventDefault();
            cycleFolder(1);
        }
        // 'c' - Clear All Todos in active folder
        else if (key === 'c') {
            clearAllBtn.click();
        }
        // '1'-'9' - Toggle ith Todo in current view
        else if (key >= '1' && key <= '9') {
            const index = parseInt(key) - 1;
            const checkboxes = todoList.querySelectorAll('input[type="checkbox"]');
            if (checkboxes[index]) {
                checkboxes[index].click();
            }
        }
    });

    // Background Synchronization with Backend
    const syncWithBackend = async () => {
        // 1. Fetch folders
        let fetchedFolders = await fetchAllFolders();
        if (!Array.isArray(fetchedFolders) || fetchedFolders.length === 0 || !fetchedFolders.some(f => f.is_default)) {
            // Ensure default Inbox folder exists
            const createInboxRes = await apiFetch('/todo_folders/', {
                method: 'POST',
                body: JSON.stringify({ name: 'Inbox', is_default: true })
            });
            if (createInboxRes?.ok) {
                fetchedFolders = await fetchAllFolders();
            }
        }

        folders = fetchedFolders.map(f => ({
            id: f.id,
            name: f.name,
            is_default: Boolean(f.is_default)
        }));

        // Reconcile activeFolderId
        if (!folders.some(f => f.id === activeFolderId)) {
            const def = folders.find(f => f.is_default) || folders[0];
            activeFolderId = def ? def.id : 0;
        }

        // 2. Fetch all todos for the current user
        const fetchedTodos = await fetchAllTodos();
        todos = fetchedTodos.map(t => ({
            id: t.id,
            folder_id: t.folder_id,
            title: t.title,
            completed: Boolean(t.completed)
        }));

        // Reconcile and backfill any tags from existing tasks into backend
        for (const t of todos) {
            if (extractTagNames(t.title).length > 0) {
                syncTagsForTodo(t.id, t.title).catch(() => {});
            }
        }

        saveCache();
        updateFolderHeader();
        renderFolderCards();
        updateFilters();
        renderTodos();
    };

    // Initial render from local cache, then sync live data from backend
    updateFolderHeader();
    updateFilters();
    renderTodos();
    syncWithBackend();
});
