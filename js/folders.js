/**
 * Minimal TODO - Folders Manager
 */
window.TodoApp = window.TodoApp || {};

TodoApp.folders = (() => {
    const { STORAGE_KEYS } = TodoApp.config;
    const { api } = TodoApp;

    let folders = [];
    let activeFolderId = null;

    const loadCached = () => {
        try {
            const raw = localStorage.getItem(STORAGE_KEYS.CACHED_FOLDERS);
            if (raw) folders = JSON.parse(raw);
        } catch (_) {}

        if (!Array.isArray(folders) || folders.length === 0) {
            folders = [{ id: 0, name: 'Inbox', is_default: true }];
        }

        const saved = localStorage.getItem(STORAGE_KEYS.ACTIVE_FOLDER_ID);
        if (saved !== null && saved !== undefined && saved !== '') {
            const parsed = parseInt(saved, 10);
            if (!isNaN(parsed)) {
                activeFolderId = parsed;
            }
        }

        if (activeFolderId === null || !folders.some(f => f.id === activeFolderId)) {
            const def = folders.find(f => f.is_default) || folders[0];
            activeFolderId = def ? def.id : 0;
        }
    };

    const saveCache = () => {
        try {
            localStorage.setItem(STORAGE_KEYS.CACHED_FOLDERS, JSON.stringify(folders));
            localStorage.setItem(STORAGE_KEYS.ACTIVE_FOLDER_ID, activeFolderId !== null ? String(activeFolderId) : '');
        } catch (_) {}
    };

    const getActiveFolder = () => {
        return folders.find(f => f.id === activeFolderId) || folders.find(f => f.is_default) || folders[0] || { id: 0, name: 'Inbox', is_default: true };
    };

    const updateFolderHeader = () => {
        const activeFolder = getActiveFolder();
        const headerEl = document.getElementById('current-folder-name');
        if (headerEl) {
            headerEl.textContent = activeFolder.name;
        }
    };

    const renderFolderCards = (todos = []) => {
        const grid = document.getElementById('folder-cards-grid');
        if (!grid) return;

        grid.innerHTML = folders.map(folder => {
            const isActive = folder.id === activeFolderId;
            const folderTodos = todos.filter(t => t.folder_id === folder.id);
            const pendingCount = folderTodos.filter(t => !t.completed).length;
            const completedCount = folderTodos.filter(t => t.completed).length;
            const totalCount = folderTodos.length;

            const statsText = totalCount === 0 
                ? 'EMPTY' 
                : `${pendingCount} PENDING · ${completedCount} DONE`;

            const escapedName = TodoApp.tags.escapeHTML(folder.name);

            return `
                <div class="folder-card ${isActive ? 'active' : ''}" data-folder-id="${folder.id}" role="button" tabindex="0">
                    <div class="folder-card-top">
                        <div class="folder-card-title-group">
                            <span class="folder-card-name" title="${escapedName}">${escapedName}</span>
                            ${isActive ? '<span class="folder-card-badge">Active</span>' : ''}
                        </div>
                        ${!folder.is_default ? `
                            <button class="folder-card-delete" data-delete-id="${folder.id}" title="Delete folder" aria-label="Delete ${escapedName} folder">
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

    const openFoldersModal = (todos = []) => {
        const modal = document.getElementById('folders-modal-overlay');
        const input = document.getElementById('create-folder-input');
        if (!modal) return;

        modal.classList.add('active');
        renderFolderCards(todos);
        if (input) {
            input.value = '';
            setTimeout(() => input.focus(), 50);
        }
    };

    const closeFoldersModal = () => {
        const modal = document.getElementById('folders-modal-overlay');
        if (modal) modal.classList.remove('active');
    };

    const cycleFolder = (direction, onSwitch) => {
        if (folders.length <= 1) return;
        const currentIndex = folders.findIndex(f => f.id === activeFolderId);
        if (currentIndex === -1) return;

        const nextIndex = (currentIndex + direction + folders.length) % folders.length;
        activeFolderId = folders[nextIndex].id;
        saveCache();
        updateFolderHeader();
        if (typeof onSwitch === 'function') onSwitch(activeFolderId);
    };

    const bindFolderEvents = ({ getTodos, onFolderChange }) => {
        const folderBtn = document.getElementById('folder-btn');
        const activeFolderIndicator = document.getElementById('active-folder-indicator');
        const foldersCloseBtn = document.getElementById('folders-close-btn');
        const foldersModalOverlay = document.getElementById('folders-modal-overlay');
        const createFolderForm = document.getElementById('create-folder-form');
        const createFolderInput = document.getElementById('create-folder-input');
        const folderCardsGrid = document.getElementById('folder-cards-grid');

        if (folderBtn) folderBtn.addEventListener('click', () => openFoldersModal(getTodos()));
        if (activeFolderIndicator) activeFolderIndicator.addEventListener('click', () => openFoldersModal(getTodos()));
        if (foldersCloseBtn) foldersCloseBtn.addEventListener('click', closeFoldersModal);

        if (foldersModalOverlay) {
            foldersModalOverlay.addEventListener('click', (e) => {
                if (e.target === foldersModalOverlay) closeFoldersModal();
            });
        }

        if (createFolderForm) {
            createFolderForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const name = createFolderInput ? createFolderInput.value.trim() : '';
                if (!name) return;

                const existing = folders.find(f => f.name.toLowerCase() === name.toLowerCase());
                if (existing) {
                    activeFolderId = existing.id;
                    saveCache();
                    updateFolderHeader();
                    closeFoldersModal();
                    if (typeof onFolderChange === 'function') onFolderChange(activeFolderId);
                    return;
                }

                const submitBtn = createFolderForm.querySelector('button[type="submit"]');
                if (submitBtn) submitBtn.disabled = true;

                const res = await api.createFolder(name, false);
                if (submitBtn) submitBtn.disabled = false;

                if (res?.ok) {
                    const fetched = await api.fetchAllFolders();
                    folders = fetched.map(f => ({
                        id: f.id,
                        name: f.name,
                        is_default: Boolean(f.is_default)
                    }));

                    const created = folders.find(f => f.name.toLowerCase() === name.toLowerCase());
                    if (created) activeFolderId = created.id;

                    saveCache();
                    updateFolderHeader();
                    renderFolderCards(getTodos());
                    closeFoldersModal();
                    if (typeof onFolderChange === 'function') onFolderChange(activeFolderId);
                } else {
                    api.showToast(res?.data?.message || 'Failed to create folder.', 'error');
                }
            });
        }

        if (folderCardsGrid) {
            folderCardsGrid.addEventListener('click', async (e) => {
                const deleteBtn = e.target.closest('.folder-card-delete');
                if (deleteBtn) {
                    e.stopPropagation();
                    const folderIdToDelete = parseInt(deleteBtn.dataset.deleteId, 10);
                    const targetFolder = folders.find(f => f.id === folderIdToDelete);
                    if (!targetFolder || targetFolder.is_default) return;

                    const defaultFolder = folders.find(f => f.is_default) || folders[0];
                    deleteBtn.disabled = true;

                    // Reassign tasks in this folder to default folder
                    await api.migrateFolderTodos(folderIdToDelete, defaultFolder.id);

                    // Delete folder
                    const delRes = await api.deleteFolder(folderIdToDelete);
                    if (delRes?.ok) {
                        const currentTodos = getTodos();
                        currentTodos.forEach(todo => {
                            if (todo.folder_id === folderIdToDelete) {
                                todo.folder_id = defaultFolder.id;
                            }
                        });

                        folders = folders.filter(f => f.id !== folderIdToDelete);
                        if (activeFolderId === folderIdToDelete) {
                            activeFolderId = defaultFolder.id;
                        }

                        saveCache();
                        updateFolderHeader();
                        renderFolderCards(currentTodos);
                        if (typeof onFolderChange === 'function') onFolderChange(activeFolderId);
                    } else {
                        deleteBtn.disabled = false;
                        api.showToast(delRes?.data?.message || 'Failed to delete folder.', 'error');
                    }
                    return;
                }

                const card = e.target.closest('.folder-card');
                if (card && card.dataset.folderId) {
                    const selectedFolderId = parseInt(card.dataset.folderId, 10);
                    if (!isNaN(selectedFolderId) && selectedFolderId !== activeFolderId) {
                        activeFolderId = selectedFolderId;
                        saveCache();
                        updateFolderHeader();
                        if (typeof onFolderChange === 'function') onFolderChange(activeFolderId);
                    }
                    closeFoldersModal();
                }
            });
        }
    };

    return {
        loadCached,
        saveCache,
        getActiveFolder,
        updateFolderHeader,
        renderFolderCards,
        openFoldersModal,
        closeFoldersModal,
        cycleFolder,
        bindFolderEvents,
        getFolders: () => folders,
        setFolders: (newFolders) => { folders = newFolders; saveCache(); },
        getActiveFolderId: () => activeFolderId,
        setActiveFolderId: (id) => { activeFolderId = id; saveCache(); updateFolderHeader(); }
    };
})();

