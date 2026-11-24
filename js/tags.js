/**
 * Minimal TODO - Tag Parsing & Filter Service
 */
window.TodoApp = window.TodoApp || {};

TodoApp.tags = (() => {
    let activeFilters = new Set();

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

    const escapeHTML = (str) => {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    };

    const parseTitleWithHashtags = (title) => {
        const escaped = escapeHTML(title);
        return escaped.replace(/(^|\s)(#([a-zA-Z0-9_-]+))/g, (match, space, hashtag, word) => {
            const color = stringToColor(word.toLowerCase());
            return `${space}<span class="hashtag-chip" style="background-color: ${color};">${hashtag}</span>`;
        });
    };

    const extractTagNames = (title) => {
        if (!title) return [];
        const matches = title.match(/(?:^|\s)#([a-zA-Z0-9_-]+)/g);
        if (!matches) return [];
        return Array.from(new Set(matches.map(m => m.trim().toLowerCase().substring(1))));
    };

    const getUniqueTags = (todos, activeFolderId) => {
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

    const matchesFilters = (todo) => {
        if (activeFilters.size === 0) return true;
        const matches = todo.title.match(/(?:^|\s)#([a-zA-Z0-9_-]+)/g);
        if (!matches) return false;
        const todoTags = matches.map(m => m.trim().toLowerCase().substring(1));
        return todoTags.some(tag => activeFilters.has(tag));
    };

    const updateFiltersUI = (todos, activeFolderId) => {
        const container = document.getElementById('tag-filters-container');
        if (!container) return;

        const uniqueTags = getUniqueTags(todos, activeFolderId);
        
        activeFilters.forEach(tag => {
            if (!uniqueTags.includes(tag)) {
                activeFilters.delete(tag);
            }
        });

        if (uniqueTags.length === 0) {
            container.classList.remove('visible');
            container.innerHTML = '';
            return;
        }

        container.classList.add('visible');
        container.innerHTML = uniqueTags.map(tag => {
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

    const bindTagFilterEvents = (onFilterChange) => {
        const container = document.getElementById('tag-filters-container');
        if (!container || container._hasFilterListener) return;

        container.addEventListener('change', (e) => {
            const target = e.target;
            if (target.type === 'checkbox' && target.dataset.tag) {
                const tag = target.dataset.tag;
                if (target.checked) {
                    activeFilters.add(tag);
                } else {
                    activeFilters.delete(tag);
                }
                if (typeof onFilterChange === 'function') {
                    onFilterChange();
                }
            }
        });
        container._hasFilterListener = true;
    };

    return {
        stringToColor,
        getTagColorConfig,
        escapeHTML,
        parseTitleWithHashtags,
        extractTagNames,
        getUniqueTags,
        matchesFilters,
        updateFiltersUI,
        bindTagFilterEvents,
        clearActiveFilters: () => activeFilters.clear(),
        hasActiveFilters: () => activeFilters.size > 0
    };
})();

