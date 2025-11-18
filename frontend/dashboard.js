// Global state
let currentAnalysisId = null;
let fullAdsData = [];
let adTypeChart = null;
let platformChart = null;
let adCopyLanguageChart = null;
let ctaChart = null;
let pageUrl = null; // NEW
// ✅ ADD THIS:
const API_BASE_URL =
  window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:8000'
    : 'https://ad-analyzer-g1au.onrender.com';
// DOM elements
const backBtn = document.getElementById('backBtn');
const pageTitle = document.getElementById('pageTitle');
const pageSubtitle = document.getElementById('pageSubtitle');
const pageName = document.getElementById('pageName');
const pageLikes = document.getElementById('pageLikes');
const totalAds = document.getElementById('totalAds');
const activeAds = document.getElementById('activeAds');
const previewHead = document.getElementById('previewHead');
const previewBody = document.getElementById('previewBody');
const previewInfo = document.getElementById('previewInfo');
const expandDataGridBtn = document.getElementById('expandDataGridBtn');
const columnsGrid = document.getElementById('columnsGrid');
const selectAllBtn = document.getElementById('selectAllBtn');
const deselectAllBtn = document.getElementById('deselectAllBtn');
const exportExcelBtn = document.getElementById('exportExcelBtn');
const exportCsvBtn = document.getElementById('exportCsvBtn');
const copyJsonBtn = document.getElementById('copyJsonBtn');
const jsonData = document.getElementById('jsonData');
const toastContainer = document.getElementById('toastContainer');
const loadingOverlay = document.getElementById('loadingOverlay');
const pageNameCard = document.querySelector('.kpi-section .kpi-card'); // NEW: the first KPI card

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    setupEventListeners();
    loadAnalysisData();
});

function setupEventListeners() {
    if (backBtn) backBtn.addEventListener('click', goBack);
    if (selectAllBtn) selectAllBtn.addEventListener('click', selectAllColumns);
    if (deselectAllBtn) deselectAllBtn.addEventListener('click', deselectAllColumns);
    if (exportExcelBtn) exportExcelBtn.addEventListener('click', exportToExcel);
    if (exportCsvBtn) exportCsvBtn.addEventListener('click', exportToCsv);
    if (copyJsonBtn) copyJsonBtn.addEventListener('click', copyJsonData);
    if (expandDataGridBtn) expandDataGridBtn.addEventListener('click', openDataExplorer);

    // NEW: click on the Page Name KPI card
    if (pageNameCard) {
        pageNameCard.addEventListener('click', onPageNameCardClick);
    }
}

function loadAnalysisData() {
    try {
        const analysisData = sessionStorage.getItem('analysisData');
        if (!analysisData) {
            showToast('No analysis data found. Redirecting...', 'warning');
            setTimeout(() => goBack(), 2000);
            return;
        }

        const data = JSON.parse(analysisData);
        displayDashboard(data);
    } catch (error) {
        console.error('Error loading analysis data:', error);
        showToast('Error loading dashboard: ' + error.message, 'error');
    }
}

function displayDashboard(data) {
    if (!data) {
        showToast('No analysis data available', 'error');
        return;
    }

    const summary = data.analysis_summary || {};
    const ads = data.ads_data || [];
    fullAdsData = ads;
    currentAnalysisId = data.analysis_id;

    // Update page title
    pageTitle.textContent = `${summary.page_name || 'Analysis'} - Dashboard`;
    pageSubtitle.textContent = `Analyzed on ${new Date().toLocaleDateString()}`;

    // Update KPI cards
    if (pageName) pageName.textContent = summary.page_name || 'Unknown Page';
    if (pageLikes) pageLikes.textContent = (summary.page_like_count || 0).toLocaleString();
    if (totalAds) totalAds.textContent = (data.total_ads || ads.length).toLocaleString();
    if (activeAds) activeAds.textContent = (summary.active_ads || 0).toLocaleString();

    // NEW: read URL from sessionStorage and fallbacks
    pageUrl =
        (sessionStorage.getItem('pageUrl') || '').trim() ||
        data.page_url ||
        summary.page_url ||
        summary.page_link ||
        null;

    if (pageNameCard) {
        if (pageUrl) {
            pageNameCard.style.cursor = 'pointer';
            pageNameCard.title = 'Open Facebook page';
        } else {
            pageNameCard.style.cursor = '';
            pageNameCard.removeAttribute('title');
        }
    }

    // Create charts
    createCharts(summary);

    // Render preview table
    renderPreviewTable(ads);

    // Update expand button
    updateExpandButtonState(ads.length > 0);

    // Load column selector
    loadColumnSelector(ads);

    // Display JSON data
    displayJsonData(data);

    // Hide loading overlay
    if (loadingOverlay) {
        loadingOverlay.style.display = 'none';
    }
}

// NEW: handle click on Page Name card
function onPageNameCardClick() {
    if (pageUrl) {
        window.open(pageUrl, '_blank', 'noopener');
    } else {
        showToast('Page URL not available', 'warning');
    }
}

function createCharts(summary) {
    createAdTypeChart(summary);
    createPlatformChart(summary);
    createAdCopyLanguageChart();
    createCtaChart();
}

function createAdTypeChart(summary) {
    const ctx = document.getElementById('adTypeChart').getContext('2d');
    if (adTypeChart) adTypeChart.destroy();

    const data = Object.entries(summary.ad_types_distribution || {});
    const colors = ['#667eea', '#764ba2', '#f093fb', '#f5576c', '#4facfe', '#00f2fe', '#43e97b', '#38f9d7'];

    adTypeChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: data.map(([key]) => formatLabel(key)),
            datasets: [{
                data: data.map(([, value]) => value),
                backgroundColor: colors.slice(0, data.length),
                borderColor: '#fff',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 15,
                        font: { size: 12, weight: '500' }
                    }
                }
            }
        }
    });
}

function createPlatformChart(summary) {
    const ctx = document.getElementById('platformChart').getContext('2d');
    if (platformChart) platformChart.destroy();

    const data = Object.entries(summary.platforms_distribution || {});
    const colors = ['#667eea', '#764ba2', '#f093fb', '#f5576c', '#4facfe'];

    platformChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.map(([key]) => formatLabel(key)),
            datasets: [{
                label: 'Count',
                data: data.map(([, value]) => value),
                backgroundColor: colors.slice(0, data.length),
                borderRadius: 8,
                borderSkipped: false
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { stepSize: 1 }
                }
            }
        }
    });
}

function createAdCopyLanguageChart() {
    const ctx = document.getElementById('adCopyLanguageChart').getContext('2d');
    if (adCopyLanguageChart) adCopyLanguageChart.destroy();

    const languageStats = analyzeAdCopyLanguage(fullAdsData);
    const colors = ['#667eea', '#f093fb', '#43e97b'];

    adCopyLanguageChart = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: ['Bengali', 'English', 'Both'],
            datasets: [{
                data: [languageStats.bengali, languageStats.english, languageStats.both],
                backgroundColor: colors,
                borderColor: '#fff',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 15,
                        font: { size: 12, weight: '500' }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = ((context.parsed / total) * 100).toFixed(1);
                            return `${context.label}: ${context.parsed} (${percentage}%)`;
                        }
                    }
                }
            }
        }
    });
}

function createCtaChart() {
    const ctx = document.getElementById('ctaChart').getContext('2d');
    if (ctaChart) ctaChart.destroy();

    const ctaStats = analyzeCtaUsage(fullAdsData);
    const entries = Object.entries(ctaStats).sort((a, b) => b[1] - a[1]);
    const colors = generateColors(entries.length);

    ctaChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: entries.map(([cta]) => cta || 'No CTA'),
            datasets: [{
                label: 'Percentage',
                data: entries.map(([, value]) => value),
                backgroundColor: colors,
                borderRadius: 8,
                borderSkipped: false
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    beginAtZero: true,
                    max: 100,
                    ticks: {
                        callback: function(value) {
                            return value + '%';
                        }
                    }
                }
            }
        }
    });
}

function analyzeAdCopyLanguage(ads) {
    let bengali = 0, english = 0, both = 0;

    ads.forEach(ad => {
        const adCopy = (ad.ad_copy || '').toLowerCase();
        if (!adCopy) return;

        const hasBengali = /[\u0980-\u09FF]/.test(adCopy);
        const hasEnglish = /[a-z]/i.test(adCopy);

        if (hasBengali && hasEnglish) {
            both++;
        } else if (hasBengali) {
            bengali++;
        } else if (hasEnglish) {
            english++;
        }
    });

    return { bengali, english, both };
}

function analyzeCtaUsage(ads) {
    const ctaMap = {};

    ads.forEach(ad => {
        const cta = ad.cta || 'No CTA';
        ctaMap[cta] = (ctaMap[cta] || 0) + 1;
    });

    const total = ads.length;
    const percentages = {};

    Object.entries(ctaMap).forEach(([cta, count]) => {
        percentages[cta] = parseFloat(((count / total) * 100).toFixed(1));
    });

    return percentages;
}

function generateColors(count) {
    const colors = [
        '#667eea', '#764ba2', '#f093fb', '#f5576c', '#4facfe', '#00f2fe',
        '#43e97b', '#38f9d7', '#fa709a', '#fee140', '#30cfd0', '#330867'
    ];
    return colors.slice(0, count);
}

function renderPreviewTable(rows) {
    previewHead.innerHTML = '';
    previewBody.innerHTML = '';

    if (!rows || rows.length === 0) {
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

function formatLabel(key) {
    return formatColumnTitle(key);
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

function loadColumnSelector(ads) {
    if (!ads || ads.length === 0) return;

    const columns = Object.keys(ads[0]);
    columnsGrid.innerHTML = '';

    columns.forEach(col => {
        const wrapper = document.createElement('div');
        wrapper.className = 'column-checkbox-wrapper';

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'column-checkbox';
        checkbox.value = col;
        checkbox.checked = true;
        checkbox.id = `col-${col}`;

        const label = document.createElement('label');
        label.htmlFor = `col-${col}`;
        label.textContent = formatColumnTitle(col);

        wrapper.appendChild(checkbox);
        wrapper.appendChild(label);
        columnsGrid.appendChild(wrapper);
    });
}

function selectAllColumns() {
    const checkboxes = document.querySelectorAll('.column-checkbox');
    checkboxes.forEach(checkbox => checkbox.checked = true);
}

function deselectAllColumns() {
    const checkboxes = document.querySelectorAll('.column-checkbox');
    checkboxes.forEach(checkbox => checkbox.checked = false);
}

function displayJsonData(data) {
    const jsonString = JSON.stringify(data, null, 2);
    jsonData.innerHTML = syntaxHighlightJson(jsonString);
}

function syntaxHighlightJson(json) {
    json = json.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return json.replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g, function (match) {
        var cls = 'json-number';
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
    });
}

function copyJsonData() {
    const text = jsonData.textContent;
    navigator.clipboard.writeText(text).then(() => {
        showToast('JSON data copied to clipboard', 'success');
    }).catch(() => {
        showToast('Failed to copy JSON data', 'error');
    });
}

async function exportToExcel() {
    if (!fullAdsData || fullAdsData.length === 0) {
        showToast('No ad data available to export', 'error');
        return;
    }

    const selectedColumns = Array.from(document.querySelectorAll('.column-checkbox:checked'))
        .map(checkbox => checkbox.value);

    if (selectedColumns.length === 0) {
        showToast('Please select at least one column to export', 'warning');
        return;
    }

    try {
        // If we have an analysis_id, use the API endpoint
        if (currentAnalysisId) {
            const response = await fetch(`${API_BASE_URL}/api/export/excel`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    analysis_id: currentAnalysisId,
                    selected_columns: selectedColumns
                })
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.detail || 'Export failed');
            }

            const blob = await response.blob();
            downloadFile(blob, 'analysis.xlsx');
            showToast('Excel file downloaded successfully', 'success');
        } else {
            // Fallback: export directly from fullAdsData
            exportDataToExcel(fullAdsData, selectedColumns);
        }
    } catch (error) {
        console.error('Export error:', error);
        showToast('Export failed: ' + error.message, 'error');
    }
}

function exportDataToExcel(data, selectedColumns) {
    // Use XLSX library if available, otherwise show error
    if (typeof XLSX === 'undefined') {
        showToast('Excel export library not available', 'error');
        return;
    }

    const filteredData = data.map(row => {
        const newRow = {};
        selectedColumns.forEach(col => {
            newRow[col] = row[col];
        });
        return newRow;
    });

    const ws = XLSX.utils.json_to_sheet(filteredData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Analysis Data');
    
    const timestamp = new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-');
    XLSX.writeFile(wb, `analysis_${timestamp}.xlsx`);
    
    showToast('Excel file downloaded successfully', 'success');
}

async function exportToCsv() {
    if (!fullAdsData || fullAdsData.length === 0) {
        showToast('No ad data available to export', 'error');
        return;
    }

    const selectedColumns = Array.from(document.querySelectorAll('.column-checkbox:checked'))
        .map(checkbox => checkbox.value);

    if (selectedColumns.length === 0) {
        showToast('Please select at least one column to export', 'warning');
        return;
    }

    try {
        // If we have an analysis_id, use the API endpoint
        if (currentAnalysisId) {
            const response = await fetch(`${API_BASE_URL}/api/export/csv`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    analysis_id: currentAnalysisId,
                    selected_columns: selectedColumns
                })
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.detail || 'Export failed');
            }

            const blob = await response.blob();
            downloadFile(blob, 'analysis.csv');
            showToast('CSV file downloaded successfully', 'success');
        } else {
            // Fallback: export directly from fullAdsData
            exportDataToCsv(fullAdsData, selectedColumns);
        }
    } catch (error) {
        showToast('Export failed: ' + error.message, 'error');
    }
}

function exportDataToCsv(data, selectedColumns) {
    // Create CSV content
    const headers = selectedColumns.join(',');
    const rows = data.map(row => {
        return selectedColumns.map(col => {
            const value = row[col];
            // Escape quotes and wrap in quotes if contains comma
            if (value === null || value === undefined) return '';
            const str = String(value);
            if (str.includes(',') || str.includes('"') || str.includes('\n')) {
                return `"${str.replace(/"/g, '""')}"`;
            }
            return str;
        }).join(',');
    });

    const csv = [headers, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    
    const timestamp = new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-');
    downloadFile(blob, `analysis_${timestamp}.csv`);
    
    showToast('CSV file downloaded successfully', 'success');
}

function downloadFile(blob, filename) {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
}

function openDataExplorer() {
    if (!fullAdsData || !fullAdsData.length) {
        showToast('No ad data available to explore', 'warning');
        return;
    }
    const dataKey = `explorer_data_${Date.now()}`;
    sessionStorage.setItem(dataKey, JSON.stringify(fullAdsData));
    // PATH FIX: data_explorer.html is in same folder (no "static/")
    window.location.href = `data_explorer.html?data=${dataKey}`;
}

function goBack() {
    window.location.href = '/';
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
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    }, 5000);
}
