/**
 * Minimal TODO - Configuration Constants
 */
window.TodoApp = window.TodoApp || {};

TodoApp.config = {
    API_BASE_URL: 'https://api.imdeepmind.com/api/v1',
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
