// Global state
let dataGrid = null;
let fullData = [];
let currentTheme = localStorage.getItem('explorerTheme') || 'light-mode';
let selectedRows = new Set();
let globalSearchActive = false;
// ✅ ADD THIS:
const API_BASE_URL =
  window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:8000'
    : 'https://ad-analyzer-g1au.onrender.com';
// DOM elements
const gridElement = document.getElementById('dataGrid');
const globalSearchInput = document.getElementById('globalSearch');
const pageSizeSelector = document.getElementById('pageSizeSelector');
const resetFiltersBtn = document.getElementById('resetFiltersBtn');
const themeToggleBtn = document.getElementById('themToggleBtn');
const backBtn = document.getElementById('backBtn');
const gridInfo = document.getElementById('gridInfo');
const selectionInfo = document.getElementById('selectionInfo');
const selectedCount = document.getElementById('selectedCount');
const toastContainer = document.getElementById('toastContainer');

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    initializeTheme();
    setupEventListeners();
    loadDataFromSessionStorage();
});

function initializeTheme() {
    document.body.className = currentTheme;
    updateThemeIcon();
}

function updateThemeIcon() {
    if (themeToggleBtn) {
        const isDark = currentTheme === 'dark-mode';
        themeToggleBtn.innerHTML = isDark ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
        themeToggleBtn.title = isDark ? 'Switch to light mode' : 'Switch to dark mode';
    }
}

function setupEventListeners() {
    if (globalSearchInput) {
        globalSearchInput.addEventListener('input', event => {
            applyGlobalSearch(event.target.value);
        });
    }

    if (pageSizeSelector) {
        pageSizeSelector.addEventListener('change', event => {
            updatePageSize(event.target.value);
        });
    }

    if (resetFiltersBtn) {
        resetFiltersBtn.addEventListener('click', resetAllFilters);
    }

    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', toggleTheme);
    }

    if (backBtn) {
        backBtn.addEventListener('click', goBack);
    }

    // Keyboard shortcuts
    document.addEventListener('keydown', event => {
        if (event.ctrlKey || event.metaKey) {
            if (event.key === 'a') {
                event.preventDefault();
                selectAllRows();
            }
        }
    });
}

function loadDataFromSessionStorage() {
    try {
        const urlParams = new URLSearchParams(window.location.search);
        const dataKey = urlParams.get('data');

        if (dataKey) {
            const storedData = sessionStorage.getItem(dataKey);
            if (storedData) {
                fullData = JSON.parse(storedData);
                sessionStorage.removeItem(dataKey);
                initializeGrid(fullData);
                return;
            }
        }

        // Fallback: try to get from window object (for direct page loads)
        if (window.explorerData && Array.isArray(window.explorerData)) {
            fullData = window.explorerData;
            initializeGrid(fullData);
            return;
        }

        showToast('No data available. Please run an analysis first.', 'warning');
        gridInfo.textContent = 'No data loaded';
    } catch (error) {
        console.error('Error loading data:', error);
        showToast('Error loading data: ' + error.message, 'error');
        gridInfo.textContent = 'Error loading data';
    }
}

function initializeGrid(rows) {
    if (!rows || rows.length === 0) {
        gridInfo.textContent = 'No data available';
        return;
    }

    const columns = buildColumns(rows[0]);
    const pageSize = parseInt(pageSizeSelector.value) || 25;

    if (dataGrid) {
        dataGrid.destroy();
    }

    dataGrid = new Tabulator(gridElement, {
        data: rows,
        columns: columns,
        layout: 'fitDataFill',
        virtualDom: true,
        virtualDomBuffer: 10,
        pagination: pageSize === 'all' ? false : 'local',
        paginationSize: pageSize === 'all' ? rows.length : pageSize,
        paginationSizeSelector: false,
        movableColumns: true,
        movableRows: false,
        resizableColumns: true,
        selectableRows: false,
        selectable: false,
        headerSortTristate: true,
        editable: false,
        columnDefaults: {
            headerSortTristate: true,
            headerFilter: 'input',
            headerFilterPlaceholder: 'Filter...',
            headerHozAlign: 'left',
            hozAlign: 'left',
            minWidth: 100,
            formatter: cellFormatter,
            editor: false
        },
        placeholder: 'No data available',
        height: '100%'
    });

    updateGridInfo(rows.length);
    showToast(`Loaded ${rows.length.toLocaleString()} rows`, 'success');
}

// ✅ CHANGED: columns are now non-editable, no editor assigned
function buildColumns(sampleRow) {
    return Object.keys(sampleRow).map(key => ({
        title: formatColumnTitle(key),
        field: key,
        width: calculateColumnWidth(key)
        // no editor / editorParams here
    }));
}

function formatColumnTitle(key) {
    if (!key) return '';
    return key
        .replace(/_/g, ' ')
        .replace(/\b\w/g, letter => letter.toUpperCase());
}

function calculateColumnWidth(key) {
    const baseWidth = 120;
    const longFields = ['ad_copy', 'title', 'description', 'cta', 'page_name'];
    if (longFields.includes(key)) {
        return 250;
    }
    return baseWidth;
}

// ---- helper to detect safe HTTP/HTTPS URLs ----
function isSafeHttpUrl(str) {
    try {
        const url = new URL(str);
        return url.protocol === 'http:' || url.protocol === 'https:';
    } catch (e) {
        return false;
    }
}

// ---- formatter renders URLs as clickable links ----
function cellFormatter(cell) {
    const value = cell.getValue();
    if (value === null || value === undefined) return '';

    const str = value.toString().trim();

    // If the entire cell value is a URL, render as clickable link
    if (isSafeHttpUrl(str)) {
        const safeUrl = escapeHtml(str);

        let displayText = str;
        if (displayText.length > 100) {
            displayText = displayText.substring(0, 100) + '…';
        }
        displayText = escapeHtml(displayText);

        return `
            <a href="${safeUrl}"
               target="_blank"
               rel="noopener noreferrer"
               title="${safeUrl}">
                ${displayText}
            </a>
        `;
    }

    // Default behavior for non-URL text
    if (str.length > 100) {
        return `<span title="${escapeHtml(str)}">${escapeHtml(str.substring(0, 100))}…</span>`;
    }
    return escapeHtml(str);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function applyGlobalSearch(query) {
    if (!dataGrid) return;

    const term = (query || '').trim().toLowerCase();

    if (term) {
        dataGrid.setFilter((data) => {
            return Object.values(data).some(value => {
                if (value === null || value === undefined) return false;
                return value.toString().toLowerCase().includes(term);
            });
        });
        globalSearchActive = true;
    } else {
        dataGrid.clearFilter();
        globalSearchActive = false;
    }
}

function updatePageSize(size) {
    if (!dataGrid) return;

    if (size === 'all') {
        dataGrid.setPageSize(fullData.length);
    } else {
        dataGrid.setPageSize(parseInt(size));
    }
}

function resetAllFilters() {
    if (!dataGrid) return;

    dataGrid.clearFilter();
    dataGrid.clearHeaderFilter();
    dataGrid.clearSort();

    if (globalSearchInput) {
        globalSearchInput.value = '';
    }

    globalSearchActive = false;
    showToast('All filters cleared', 'info');
}

function toggleTheme() {
    currentTheme = currentTheme === 'light-mode' ? 'dark-mode' : 'light-mode';
    document.body.className = currentTheme;
    localStorage.setItem('explorerTheme', currentTheme);
    updateThemeIcon();
}

function onRowSelectionChanged(data) {
    selectedRows = new Set(data.map(row => row.id || JSON.stringify(row)));

    if (selectedRows.size > 0) {
        selectedCount.textContent = selectedRows.size;
        selectionInfo.style.display = 'block';
    } else {
        selectionInfo.style.display = 'none';
    }
}

function selectAllRows() {
    if (!dataGrid) return;
    dataGrid.selectRow('all');
}

function updateGridInfo(totalRows) {
    const filteredRows = dataGrid ? dataGrid.getRows().length : totalRows;
    gridInfo.textContent = `Showing ${filteredRows.toLocaleString()} of ${totalRows.toLocaleString()} rows`;
}

function goBack() {
    if (document.referrer && document.referrer.includes(window.location.hostname)) {
        window.history.back();
    } else {
        window.location.href = '/';
    }
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const icons = {
        success: 'fas fa-check-circle',
        error: 'fas fa-exclamation-circle',
        warning: 'fas fa-exclamation-triangle',
        info: 'fas fa-info-circle'
    };

    const titles = {
        success: 'Success',
        error: 'Error',
        warning: 'Warning',
        info: 'Info'
    };

    toast.innerHTML = `
        <div class="toast-icon">
            <i class="${icons[type]}"></i>
        </div>
        <div class="toast-content">
            <h4>${titles[type]}</h4>
            <p>${message}</p>
        </div>
    `;

    toastContainer.appendChild(toast);
    setTimeout(() => toast.classList.add('show'), 10);

    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => {
            if (toast.parentNode) {
                if (toast.parentNode) {
                    toast.parentNode.removeChild(toast);
                }
            }
        }, 300);
    }, 5000);
}
