// Get result data from sessionStorage
const urlParams = new URLSearchParams(window.location.search);
const storageKey = urlParams.get('key');

let currentAnalysisData = null;
let adTypeChart = null;
let platformChart = null;

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    if (storageKey) {
        try {
            const storedData = sessionStorage.getItem(storageKey);
            if (storedData) {
                currentAnalysisData = JSON.parse(storedData);
                // optional: keep ads data accessible for data explorer
                window.currentAdsData = currentAnalysisData.ads_data || [];

                displayResults(currentAnalysisData);
                // Clean up storage after loading
                sessionStorage.removeItem(storageKey);
            } else {
                showToast('No analysis data found', 'error');
            }
        } catch (error) {
            console.error('Error loading result data:', error);
            showToast('Error loading analysis data', 'error');
        }
    } else {
        showToast('No analysis data found', 'error');
    }
    
    setupEventListeners();
});

// Setup event listeners
function setupEventListeners() {
    const selectAllBtn = document.getElementById('selectAllBtn');
    const deselectAllBtn = document.getElementById('deselectAllBtn');
    const exportExcelBtn = document.getElementById('exportExcelBtn');
    const exportCsvBtn = document.getElementById('exportCsvBtn');
    const copyJsonBtn = document.getElementById('copyJsonBtn');
    const openExplorerBtn = document.getElementById('openExplorerBtn');
    
    if (selectAllBtn) selectAllBtn.addEventListener('click', selectAllColumns);
    if (deselectAllBtn) deselectAllBtn.addEventListener('click', deselectAllColumns);
    if (exportExcelBtn) exportExcelBtn.addEventListener('click', exportToExcel);
    if (exportCsvBtn) exportCsvBtn.addEventListener('click', exportToCsv);
    if (copyJsonBtn) copyJsonBtn.addEventListener('click', copyJsonData);
    if (openExplorerBtn) openExplorerBtn.addEventListener('click', openDataExplorer);
}

function openDataExplorer() {
    if (!window.currentAdsData || !window.currentAdsData.length) {
        showToast('No ad data available', 'warning');
        return;
    }
    const dataKey = `explorer_data_${Date.now()}`;
    sessionStorage.setItem(dataKey, JSON.stringify(window.currentAdsData));
    // PATH FIX: data_explorer.html is in the same folder, no "static/"
    window.location.href = `data_explorer.html?data=${dataKey}`;
}

// Display results
function displayResults(data) {
    if (!data) {
        showToast('No analysis data available', 'error');
        return;
    }

    // Store page URL for the dashboard Page Name card
    const url =
        (data.page_url || '') ||
        (data.analysis_summary && (data.analysis_summary.page_url || data.analysis_summary.page_link)) ||
        '';

    if (url) {
        sessionStorage.setItem('pageUrl', url);
    } else {
        sessionStorage.removeItem('pageUrl');
    }
    
    // Store analysis data in sessionStorage and redirect to dashboard
    sessionStorage.setItem('analysisData', JSON.stringify(data));
    
    // PATH FIX: go to analysis_dashboard.html in same folder
    setTimeout(() => {
        window.location.href = 'analysis_dashboard.html';
    }, 100);
}

// (charts + helpers are kept, though in this flow you redirect quickly)
// Create charts
function createCharts(summary) {
    // Ad Type Chart
    const adTypeCtx = document.getElementById('adTypeChart');
    if (adTypeCtx) {
        const adTypeData = Object.entries(summary.ad_types_distribution || {});
        adTypeChart = new Chart(adTypeCtx.getContext('2d'), {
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
                            usePointStyle: true,
                            font: {
                                size: 12,
                                family: "'Inter', sans-serif"
                            }
                        }
                    }
                }
            }
        });
    }
    
    // Platform Chart
    const platformCtx = document.getElementById('platformChart');
    if (platformCtx) {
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
        
        platformChart = new Chart(platformCtx.getContext('2d'), {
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
}

// Display data table
function displayDataTable(adsData) {
    if (!adsData || adsData.length === 0) {
        return;
    }
    
    const tableInfo = document.getElementById('tableInfo');
    const tableHeader = document.getElementById('tableHeader');
    const tableBody = document.getElementById('tableBody');
    
    // Get headers from first ad
    const headers = Object.keys(adsData[0]);
    
    // Show first 10 records
    const previewData = adsData.slice(0, 10);
    
    // Update table info
    if (tableInfo) {
        tableInfo.textContent = `Showing ${previewData.length} of ${adsData.length} records`;
    }
    
    // Create header row
    const headerRow = document.createElement('tr');
    headers.forEach(header => {
        const th = document.createElement('th');
        th.textContent = (header || '').replace('_', ' ').toUpperCase();
        headerRow.appendChild(th);
    });
    tableHeader.appendChild(headerRow);
    
    // Create data rows
    previewData.forEach(ad => {
        const row = document.createElement('tr');
        headers.forEach(header => {
            const td = document.createElement('td');
            let value = ad[header];
            
            // Truncate long text
            if (typeof value === 'string' && value.length > 100) {
                value = value.substring(0, 100) + '...';
            }
            
            td.textContent = value || '-';
            row.appendChild(td);
        });
        tableBody.appendChild(row);
    });
}

// Load column selector
function loadColumnSelector(adsData) {
    if (!adsData || adsData.length === 0) return;
    
    const columnList = document.getElementById('columnList');
    if (!columnList) return;
    
    columnList.innerHTML = '';
    
    // Get all unique columns from ads data
    const columns = Object.keys(adsData[0]);
    
    // Column descriptions
    const columnDescriptions = {
        'library_id': 'Unique identifier for the ad in Facebook Ad Library',
        'started_running': 'Date when the ad started running',
        'total_active_time': 'Total time the ad has been active',
        'platforms': 'Platforms where the ad is displayed (Facebook, Instagram, etc.)',
        'ad_copy': 'Main text content of the ad',
        'title': 'Title/headline of the ad',
        'cta': 'Call-to-action button text',
        'ad_type': 'Type of ad (video, image, etc.)',
        'is_active': 'Whether the ad is currently active',
        'is_reshared': 'Whether the ad is a reshared post',
        'has_user_reported': 'Whether users have reported this ad',
        'video_url': 'URL of the video (if video ad)',
        'video_preview_url': 'URL of the video preview image'
    };
    
    columns.forEach(column => {
        const columnItem = document.createElement('div');
        columnItem.className = 'column-item';
        
        const label = column.replace(/_/g, ' ').toUpperCase();
        const description = columnDescriptions[column] || `Data for ${label}`;
        
        columnItem.innerHTML = `
            <input type="checkbox" class="column-checkbox" id="col_${column}" value="${column}" checked>
            <div class="column-info">
                <h4>${label}</h4>
                <p>${description}</p>
            </div>
        `;
        
        columnList.appendChild(columnItem);
    });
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

// Display JSON data with syntax highlighting
function displayJsonData(data) {
    const jsonElement = document.getElementById('jsonData');
    if (!jsonElement) return;
    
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

// Export to Excel
function exportToExcel() {
    if (!currentAnalysisData || !currentAnalysisData.ads_data) {
        showToast('No data to export', 'warning');
        return;
    }
    
    // Get selected columns
    const selectedColumns = getSelectedColumns();
    if (selectedColumns.length === 0) {
        showToast('Please select at least one column to export', 'warning');
        return;
    }
    
    try {
        // Filter data to only include selected columns
        const filteredData = currentAnalysisData.ads_data.map(ad => {
            const filtered = {};
            selectedColumns.forEach(col => {
                filtered[col] = ad[col];
            });
            return filtered;
        });
        
        const ws = XLSX.utils.json_to_sheet(filteredData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Ads Data');
        
        const fileName = `facebook_ads_${currentAnalysisData.page_id}_${Date.now()}.xlsx`;
        XLSX.writeFile(wb, fileName);
        
        showToast('Excel file downloaded successfully', 'success');
    } catch (error) {
        showToast('Error exporting to Excel', 'error');
        console.error('Export error:', error);
    }
}

// Export to CSV
function exportToCsv() {
    if (!currentAnalysisData || !currentAnalysisData.ads_data) {
        showToast('No data to export', 'warning');
        return;
    }
    
    // Get selected columns
    const selectedColumns = getSelectedColumns();
    if (selectedColumns.length === 0) {
        showToast('Please select at least one column to export', 'warning');
        return;
    }
    
    try {
        // Filter data to only include selected columns
        const filteredData = currentAnalysisData.ads_data.map(ad => {
            const filtered = {};
            selectedColumns.forEach(col => {
                filtered[col] = ad[col];
            });
            return filtered;
        });
        
        const ws = XLSX.utils.json_to_sheet(filteredData);
        const csv = XLSX.utils.sheet_to_csv(ws);
        
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        
        link.setAttribute('href', url);
        link.setAttribute('download', `facebook_ads_${currentAnalysisData.page_id}_${Date.now()}.csv`);
        link.style.visibility = 'hidden';
        
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showToast('CSV file downloaded successfully', 'success');
    } catch (error) {
        showToast('Error exporting to CSV', 'error');
        console.error('Export error:', error);
    }
}

// Get selected columns
function getSelectedColumns() {
    const checkboxes = document.querySelectorAll('.column-checkbox:checked');
    return Array.from(checkboxes).map(cb => cb.value);
}

// Copy JSON data
function copyJsonData() {
    if (!currentAnalysisData) {
        showToast('No data to copy', 'warning');
        return;
    }
    
    // Create clean data structure matching single analysis
    const cleanData = {
        analysis_summary: currentAnalysisData.analysis_summary,
        ads_data: currentAnalysisData.ads_data
    };
    
    const jsonString = JSON.stringify(cleanData, null, 2);
    
    navigator.clipboard.writeText(jsonString).then(() => {
        showToast('JSON data copied to clipboard', 'success');
    }).catch(err => {
        showToast('Failed to copy JSON data', 'error');
        console.error('Copy error:', err);
    });
}

// Show toast notification
function showToast(message, type = 'info') {
    const toastContainer = document.getElementById('toastContainer');
    if (!toastContainer) {
        console.warn('Toast container not found');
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
    
    setTimeout(() => toast.classList.add('show'), 100);
    
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    }, 5000);
}
