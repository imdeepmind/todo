/**
 * Minimal TODO - Theme Manager
 */
window.TodoApp = window.TodoApp || {};

TodoApp.theme = (() => {
    let isDarkMode = localStorage.getItem('theme') === 'dark';

    const getToggleElements = () => {
        const toggle = document.getElementById('theme-toggle');
        const sun = toggle ? toggle.querySelector('.sun-icon') : null;
        const moon = toggle ? toggle.querySelector('.moon-icon') : null;
        return { toggle, sun, moon };
    };

    const updateTheme = () => {
        const { sun, moon } = getToggleElements();
        if (isDarkMode) {
            document.body.classList.add('dark-mode');
            document.body.classList.remove('light-mode');
            if (sun) sun.style.display = 'none';
            if (moon) moon.style.display = 'block';
        } else {
            document.body.classList.add('light-mode');
            document.body.classList.remove('dark-mode');
            if (sun) sun.style.display = 'block';
            if (moon) moon.style.display = 'none';
        }
        localStorage.setItem('theme', isDarkMode ? 'dark' : 'light');
    };

    const toggleTheme = () => {
        isDarkMode = !isDarkMode;
        updateTheme();
    };

    const initTheme = () => {
        updateTheme();
        const { toggle } = getToggleElements();
        if (toggle && !toggle._hasThemeListener) {
            toggle.addEventListener('click', toggleTheme);
            toggle._hasThemeListener = true;
        }
    };

    return {
        initTheme,
        toggleTheme,
        isDark: () => isDarkMode
    };
})();

