// Global variables
let currentAnalysisId = null;
let currentAnalysisData = null;
let adTypeChart = null;
let platformChart = null;
let dataGrid = null;
let fullAdsData = [];
let globalSearchActive = false;
const globalSearchFilterParams = { term: '' };
const globalSearchFilter = function(data, filterParams) {
    const term = (filterParams?.term || '').trim();
    if (!term) return true;
    const lowered = term.toLowerCase();
    return Object.values(data || {}).some(value => {
        if (value === null || value === undefined) return false;
        return value.toString().toLowerCase().includes(lowered);
    });
};
// ✅ ADD THIS:
const API_BASE_URL =
  window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:8000'
    : 'https://ad-analyzer-g1au.onrender.com';
// DOM elements
const analysisForm = document.getElementById('analysisForm');
const analyzeBtn = document.getElementById('analyzeBtn');
const btnLoader = document.getElementById('btnLoader');
const loadingOverlay = document.getElementById('loadingOverlay');
const resultsSection = document.getElementById('resultsSection');
const toastContainer = document.getElementById('toastContainer');
const previewHead = document.getElementById('previewHead');
const previewBody = document.getElementById('previewBody');
const previewInfo = document.getElementById('previewInfo');
const expandDataGridBtn = document.getElementById('expandDataGridBtn');

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    loadCountries();
    setupEventListeners();
    setupDataGridInteractions();
});

// Load countries from API
async function loadCountries() {
    try {
        const countrySelect = document.getElementById('country');
        if (!countrySelect) {
            console.warn('Country select element not found');
            return;
        }
        
        const response = await fetch(`${API_BASE_URL}/api/options`);
        const data = await response.json();
        
        countrySelect.innerHTML = '';
        
        data.countries.forEach(country => {
            const option = document.createElement('option');
            option.value = country.code;
            option.textContent = country.name;
            if (country.code === 'ALL') {
                option.selected = true;
            }
            countrySelect.appendChild(option);
        });
    } catch (error) {
        console.error('Error loading countries:', error);
        if (typeof showToast === 'function') {
            showToast('Error loading countries', 'error');
        }
    }
}

// Setup event listeners
function setupEventListeners() {
    // Analysis form submission
    if (analysisForm) {
        analysisForm.addEventListener('submit', handleAnalysis);
    }
    
    // Export functionality - add listeners only if elements exist
    const selectAllBtn = document.getElementById('selectAllBtn');
    const deselectAllBtn = document.getElementById('deselectAllBtn');
    const exportExcelBtn = document.getElementById('exportExcelBtn');
    const exportCsvBtn = document.getElementById('exportCsvBtn');
    const copyJsonBtn = document.getElementById('copyJsonBtn');
    
    if (selectAllBtn) selectAllBtn.addEventListener('click', selectAllColumns);
    if (deselectAllBtn) deselectAllBtn.addEventListener('click', deselectAllColumns);
    if (exportExcelBtn) exportExcelBtn.addEventListener('click', exportToExcel);
    if (exportCsvBtn) exportCsvBtn.addEventListener('click', exportToCsv);
    if (copyJsonBtn) copyJsonBtn.addEventListener('click', copyJsonData);
}

function setupDataGridInteractions() {
    if (expandDataGridBtn) {
        expandDataGridBtn.addEventListener('click', openDataGridModal);
    }
}

// Handle analysis form submission
async function handleAnalysis(event) {
    event.preventDefault();
    
    const formData = new FormData(analysisForm);
    const requestData = {
        page_url: formData.get('pageUrl'),
        country: formData.get('country'),
        active_status: formData.get('activeStatus'),
        ad_type: formData.get('adType'),
        media_type: formData.get('mediaType'),
        is_targeted_country: 'false'
    };
    
    // Validate URL
    if (!isValidFacebookUrl(requestData.page_url)) {
        showToast('Please enter a valid Facebook page URL', 'error');
        return;
    }
    
    // Show loading state
    showLoading(true);
    setButtonLoading(true);
    
    try {
        const response = await fetch(`${API_BASE_URL}/api/analyze`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestData)
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.detail || 'Analysis failed');
        }
        
        const data = await response.json();
        // ✅ Save the page URL the user entered
        sessionStorage.setItem('pageUrl', requestData.page_url);
        currentAnalysisId = data.analysis_id;
        currentAnalysisData = data;
        
        displayResults(data);
        showToast('Analysis completed successfully!', 'success');
        
    } catch (error) {
        showToast(`Analysis failed: ${error.message}`, 'error');
        console.error('Analysis error:', error);
    } finally {
        showLoading(false);
        setButtonLoading(false);
    }
}

// Validate Facebook URL
function isValidFacebookUrl(url) {
    const facebookUrlPattern = /^https:\/\/(www\.)?facebook\.com\/[a-zA-Z0-9._-]+\/?$/;
    return facebookUrlPattern.test(url);
}

// Display analysis results
function displayResults(data) {
    if (!data) {
        showToast('No analysis data available', 'error');
        return;
    }
    
    // Store analysis data in sessionStorage and redirect to dashboard
    sessionStorage.setItem('analysisData', JSON.stringify(data));
    currentAnalysisId = data.analysis_id;
    
    // Redirect to dashboard (file is in the same folder as index.html)
    window.location.href = 'analysis_dashboard.html';
}

function renderPreviewTable(rows = []) {
    if (!previewHead || !previewBody) return;
    previewHead.innerHTML = '';
    previewBody.innerHTML = '';
    if (!rows.length) {
        if (previewInfo) {
            previewInfo.textContent = 'No ad data available yet. Run an analysis to see results here.';
        }
        return;
    }
    const limitedRows = rows.slice(0, 6);
    const columns = Object.keys(limitedRows[0]);
    const headerRow = document.createElement('tr');
    columns.forEach(col => {
        const th = document.createElement('th');
        th.textContent = formatColumnTitle(col);
        headerRow.appendChild(th);
    });
    previewHead.appendChild(headerRow);
    limitedRows.forEach(row => {
        const tr = document.createElement('tr');
        columns.forEach(col => {
            const td = document.createElement('td');
            td.textContent = formatCellValue(row[col]);
            tr.appendChild(td);
        });
        previewBody.appendChild(tr);
    });
    if (previewInfo) {
        previewInfo.textContent = `Showing ${limitedRows.length} of ${rows.length} rows. Expand for full spreadsheet controls.`;
    }
}

function formatColumnTitle(key) {
    if (!key) return '';
    return key
        .replace(/_/g, ' ')
        .replace(/\b\w/g, letter => letter.toUpperCase());
}

function formatCellValue(value) {
    if (value === null || value === undefined) return '';
    const str = value.toString();
    return str.length > 120 ? `${str.substring(0, 120)}…` : str;
}

function updateExpandButtonState(enabled) {
    if (!expandDataGridBtn) return;
    expandDataGridBtn.disabled = !enabled;
    if (enabled) {
        expandDataGridBtn.setAttribute('aria-disabled', 'false');
    } else {
        expandDataGridBtn.setAttribute('aria-disabled', 'true');
    }
}

function openDataGridModal() {
    if (!fullAdsData || !fullAdsData.length) {
        showToast('No ad data available to explore', 'warning');
        return;
    }
    const dataKey = `explorer_data_${Date.now()}`;
    sessionStorage.setItem(dataKey, JSON.stringify(fullAdsData));
    // ✅ data_explorer.html is also in the same folder now
    window.location.href = `data_explorer.html?data=${dataKey}`;
}

// Create charts
function createCharts(summary) {
    // Ad Type Chart
    const adTypeCtx = document.getElementById('adTypeChart').getContext('2d');
    if (adTypeChart) {
        adTypeChart.destroy();
    }
    
    const adTypeData = Object.entries(summary.ad_types_distribution || {});
    adTypeChart = new Chart(adTypeCtx, {
        type: 'doughnut',
        data: {
            labels: adTypeData.map(([type]) => (type || '').replace('_', ' ').toUpperCase()),
            datasets: [{
                data: adTypeData.map(([, count]) => count),
                backgroundColor: [
                    '#8b5cf6',  // Purple
                    '#ec4899',  // Pink
                    '#f59e0b',  // Amber
                    '#10b981',  // Emerald
                    '#3b82f6',  // Blue
                    '#ef4444',  // Red
                    '#06b6d4',  // Cyan
                    '#f97316'   // Orange
                ],
                borderWidth: 2,
                borderColor: '#ffffff',
                hoverOffset: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 20,
                        usePointStyle: true
                    }
                }
            }
        }
    });
    
    // Platform Chart
    const platformCtx = document.getElementById('platformChart').getContext('2d');
    if (platformChart) {
        platformChart.destroy();
    }
    
    const platformData = Object.entries(summary.platforms_distribution || {});
    
    // Create gradient colors for each bar
    const platformColors = platformData.map((_, index) => {
        const colors = [
            '#06b6d4',  // Cyan
            '#8b5cf6',  // Purple  
            '#10b981',  // Emerald
            '#f59e0b',  // Amber
            '#ec4899',  // Pink
            '#3b82f6'   // Blue
        ];
        return colors[index % colors.length];
    });
    
    platformChart = new Chart(platformCtx, {
        type: 'bar',
        data: {
            labels: platformData.map(([platform]) => (platform || '').toUpperCase()),
            datasets: [{
                label: 'Ads Count',
                data: platformData.map(([, count]) => count),
                backgroundColor: platformColors,
                borderRadius: 8,
                borderSkipped: false,
                hoverBackgroundColor: platformColors.map(color => color + 'dd'),
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    padding: 12,
                    cornerRadius: 8,
                    titleFont: {
                        size: 14,
                        weight: 'bold'
                    },
                    bodyFont: {
                        size: 13
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1
                    },
                    grid: {
                        color: 'rgba(0, 0, 0, 0.05)'
                    }
                },
                x: {
                    grid: {
                        display: false
                    }
                }
            }
        }
    });
}

// Load column selector
async function loadColumnSelector() {
    if (!currentAnalysisId) return;
    
    try {
        const response = await fetch(`${API_BASE_URL}/api/analysis/${currentAnalysisId}/columns`);
        const data = await response.json();
        
        const columnList = document.getElementById('columnList');
        columnList.innerHTML = '';
        
        data.columns.forEach(column => {
            const columnItem = document.createElement('div');
            columnItem.className = 'column-item';
            
            columnItem.innerHTML = `
                <input type="checkbox" class="column-checkbox" id="col_${column.key}" value="${column.key}" checked>
                <div class="column-info">
                    <h4>${column.label}</h4>
                    <p>${column.description}</p>
                </div>
            `;
            
            columnList.appendChild(columnItem);
        });
    } catch (error) {
        showToast('Error loading columns', 'error');
        console.error('Error loading columns:', error);
    }
}

// Select all columns
function selectAllColumns() {
    const checkboxes = document.querySelectorAll('.column-checkbox');
    checkboxes.forEach(checkbox => checkbox.checked = true);
}

// Deselect all columns
function deselectAllColumns() {
    const checkboxes = document.querySelectorAll('.column-checkbox');
    checkboxes.forEach(checkbox => checkbox.checked = false);
}


// Export to Excel
async function exportToExcel() {
    if (!currentAnalysisId) {
        showToast('No analysis data available', 'error');
        return;
    }
    
    const selectedColumns = Array.from(document.querySelectorAll('.column-checkbox:checked'))
        .map(checkbox => checkbox.value);
    
    if (selectedColumns.length === 0) {
        showToast('Please select at least one column', 'warning');
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE_URL}/api/export/excel`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                analysis_id: currentAnalysisId,
                selected_columns: selectedColumns
            })
        });
        
        if (!response.ok) {
            throw new Error('Excel export failed');
        }
        
        // Download the file
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        
        // Get filename from response headers
        const contentDisposition = response.headers.get('Content-Disposition');
        const filename = contentDisposition 
            ? contentDisposition.split('filename=')[1].replace(/"/g, '')
            : `facebook_ads_${new Date().getTime()}.xlsx`;
        
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        
        showToast(`Excel file exported successfully`, 'success');
        
    } catch (error) {
        showToast('Excel export failed', 'error');
        console.error('Excel export error:', error);
    }
}

// Export to CSV
async function exportToCsv() {
    if (!currentAnalysisId) {
        showToast('No analysis data available', 'error');
        return;
    }
    
    const selectedColumns = Array.from(document.querySelectorAll('.column-checkbox:checked'))
        .map(checkbox => checkbox.value);
    
    if (selectedColumns.length === 0) {
        showToast('Please select at least one column', 'warning');
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE_URL}/api/export/csv`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                analysis_id: currentAnalysisId,
                selected_columns: selectedColumns
            })
        });
        
        if (!response.ok) {
            throw new Error('Export failed');
        }
        
        const data = await response.json();
        
        // Create and download file
        const blob = new Blob([data.content], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = data.filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        
        showToast(`CSV exported successfully (${formatFileSize(data.size)})`, 'success');
        
    } catch (error) {
        showToast('Export failed', 'error');
        console.error('Export error:', error);
    }
}


// Display JSON data with syntax highlighting
function displayJsonData(data) {
    const jsonElement = document.getElementById('jsonData');
    
    // Convert to formatted JSON string
    const jsonString = JSON.stringify(data, null, 2);
    
    // Apply syntax highlighting
    const highlightedJson = syntaxHighlight(jsonString);
    
    jsonElement.innerHTML = highlightedJson;
}

// JSON syntax highlighting function
function syntaxHighlight(json) {
    json = json.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    
    return json.replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g, function (match) {
        let cls = 'json-number';
        if (/^"/.test(match)) {
            if (/:$/.test(match)) {
                cls = 'json-key';
            } else {
                cls = 'json-string';
            }
        } else if (/true|false/.test(match)) {
            cls = 'json-boolean';
        } else if (/null/.test(match)) {
            cls = 'json-null';
        }
        return '<span class="' + cls + '">' + match + '</span>';
    }).replace(/([{}])/g, '<span class="json-brace">$1</span>')
      .replace(/(\[|\])/g, '<span class="json-bracket">$1</span>')
      .replace(/([,:])/g, '<span class="json-punctuation">$1</span>');
}

// Copy JSON data to clipboard
async function copyJsonData() {
    if (!currentAnalysisData) {
        showToast('No data to copy', 'error');
        return;
    }
    
    try {
        await navigator.clipboard.writeText(JSON.stringify(currentAnalysisData, null, 2));
        showToast('JSON data copied to clipboard', 'success');
    } catch (error) {
        showToast('Failed to copy data', 'error');
        console.error('Copy error:', error);
    }
}

// Show/hide loading overlay
function showLoading(show) {
    if (show) {
        loadingOverlay.classList.add('show');
    } else {
        loadingOverlay.classList.remove('show');
    }
}

// Set button loading state
function setButtonLoading(loading) {
    if (loading) {
        analyzeBtn.classList.add('loading');
        analyzeBtn.disabled = true;
    } else {
        analyzeBtn.classList.remove('loading');
        analyzeBtn.disabled = false;
    }
}

// Show toast notification
function showToast(message, type = 'info') {
    // Check if toastContainer exists
    if (!toastContainer) {
        console.warn('Toast container not found, logging message:', message);
        return;
    }
    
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
    
    // Show toast
    setTimeout(() => toast.classList.add('show'), 100);
    
    // Remove toast after 5 seconds
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    }, 5000);
}

// Format file size
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Handle window resize for charts
window.addEventListener('resize', function() {
    if (adTypeChart) {
        adTypeChart.resize();
    }
    if (platformChart) {
        platformChart.resize();
    }
});

// Add some demo functionality for development
if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    // Add demo button for testing
    const demoBtn = document.createElement('button');
    demoBtn.textContent = 'Load Demo Data';
    demoBtn.className = 'btn btn-secondary btn-sm';
    demoBtn.style.position = 'fixed';
    demoBtn.style.bottom = '20px';
    demoBtn.style.left = '20px';
    demoBtn.style.zIndex = '1000';
    
    demoBtn.addEventListener('click', function() {
        // Pre-fill form with demo data
        document.getElementById('pageUrl').value = 'https://www.facebook.com/liveshopping24';
        document.getElementById('country').value = 'BD';
        showToast('Demo data loaded', 'info');
    });
    
    document.body.appendChild(demoBtn);
}
