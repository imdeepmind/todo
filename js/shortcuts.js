/**
 * Minimal TODO - Keyboard Shortcuts Service
 */
window.TodoApp = window.TodoApp || {};

TodoApp.shortcuts = (() => {
    const initShortcuts = ({ onFolderCycle }) => {
        document.addEventListener('keydown', (e) => {
            const foldersModal = document.getElementById('folders-modal-overlay');
            const todoModal = document.getElementById('modal-overlay');
            const profileModal = document.getElementById('profile-modal-overlay');

            // Handle modal escape keys
            if (foldersModal && foldersModal.classList.contains('active')) {
                if (e.key === 'Escape') {
                    TodoApp.folders.closeFoldersModal();
                    return;
                }
            }

            if (todoModal && todoModal.classList.contains('active')) {
                if (e.key === 'Escape') {
                    TodoApp.todos.closeTodoModal();
                    return;
                }
            }

            if (profileModal && profileModal.classList.contains('active')) {
                if (e.key === 'Escape') {
                    TodoApp.profile.closeProfileModal();
                    return;
                }
            }

            // Avoid shortcuts if user is typing in inputs or textareas
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
                return;
            }

            const key = e.key.toLowerCase();

            // 'a' - Open Add Task Modal
            if (key === 'a') {
                e.preventDefault();
                TodoApp.todos.openTodoModal();
            }
            // 'f' - Open Folders Modal
            else if (key === 'f') {
                e.preventDefault();
                TodoApp.folders.openFoldersModal(TodoApp.todos.getTodos());
            }
            // 'p' - Open Profile Settings Modal
            else if (key === 'p') {
                e.preventDefault();
                TodoApp.profile.openProfileModal();
            }
            // '[' - Previous Folder
            else if (e.key === '[') {
                e.preventDefault();
                TodoApp.folders.cycleFolder(-1, onFolderCycle);
            }
            // ']' - Next Folder
            else if (e.key === ']') {
                e.preventDefault();
                TodoApp.folders.cycleFolder(1, onFolderCycle);
            }
            // 'c' - Clear All in active folder
            else if (key === 'c') {
                const clearAllBtn = document.getElementById('clear-all-btn');
                if (clearAllBtn) clearAllBtn.click();
            }
            // '1'-'9' - Toggle ith Todo in current view
            else if (key >= '1' && key <= '9') {
                const index = parseInt(key, 10) - 1;
                const checkboxes = document.querySelectorAll('#todo-list input[type="checkbox"]');
                if (checkboxes[index]) {
                    checkboxes[index].click();
                }
            }
        });
    };

    return {
        initShortcuts
    };
})();

