/**
 * Minimal TODO - Configuration Constants
 */
window.TodoApp = window.TodoApp || {};

TodoApp.config = {
    API_BASE_URL: 'http://127.0.0.1:4001/api/v1',
    DEFAULT_FOLDER_NAME: 'Inbox',
    STORAGE_KEYS: {
        AUTH_TOKEN: 'auth_token',
        AUTH_USER: 'auth_user',
        THEME: 'theme',
        CACHED_FOLDERS: 'cached_folders',
        CACHED_TODOS: 'cached_todos',
        ACTIVE_FOLDER_ID: 'activeFolderId',
    }
};

