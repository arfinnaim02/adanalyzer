// Global variables
let uploadedUrls = [];
let bulkResults = [];
// ✅ ADD THIS:
const API_BASE_URL =
  window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:8000'
    : 'https://ad-analyzer-g1au.onrender.com';
// DOM elements
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const urlListContainer = document.getElementById('urlListContainer');
const urlList = document.getElementById('urlList');
const urlCount = document.getElementById('urlCount');
const analysisOptions = document.getElementById('analysisOptions');
const startBulkAnalysisBtn = document.getElementById('startBulkAnalysis');
const bulkResultsSection = document.getElementById('bulkResultsSection');
const individualResults = document.getElementById('individualResults');
const loadingOverlay = document.getElementById('loadingOverlay');
const loadingText = document.getElementById('loadingText');

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    loadCountries();
    setupEventListeners();
});

// Load countries
async function loadCountries() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/options`);
        const data = await response.json();
        
        const countrySelect = document.getElementById('bulkCountry');
        if (countrySelect) {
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
        }
    } catch (error) {
        showToast('Error loading countries', 'error');
    }
}

// Setup event listeners
function setupEventListeners() {
    // Upload area click
    uploadArea.addEventListener('click', () => fileInput.click());
    
    // File input change
    fileInput.addEventListener('change', handleFileSelect);
    
    // Drag and drop
    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    });
    
    uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('dragover');
    });
    
    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFile(files[0]);
        }
    });
    
    // Start bulk analysis
    if (startBulkAnalysisBtn) {
        startBulkAnalysisBtn.addEventListener('click', startBulkAnalysis);
    }
    
    // Download buttons
    const downloadMergedJsonBtn = document.getElementById('downloadMergedJson');
    const downloadMergedExcelBtn = document.getElementById('downloadMergedExcel');
    
    if (downloadMergedJsonBtn) {
        downloadMergedJsonBtn.addEventListener('click', downloadMergedJson);
    }
    
    if (downloadMergedExcelBtn) {
        downloadMergedExcelBtn.addEventListener('click', downloadMergedExcel);
    }
}

// Handle file select
function handleFileSelect(event) {
    const file = event.target.files[0];
    if (file) {
        handleFile(file);
    }
}

// Handle file upload
async function handleFile(file) {
    // Validate file type
    if (!file.name.endsWith('.csv') && !file.name.endsWith('.txt')) {
        showToast('Please upload a CSV or TXT file', 'error');
        return;
    }
    
    showLoading(true, 'Uploading file...');
    
    try {
        const formData = new FormData();
        formData.append('file', file);
        
        const response = await fetch(`${API_BASE_URL}/api/upload/file`, {
            method: 'POST',
            body: formData
        });
        
        if (!response.ok) {
            throw new Error('Failed to upload file');
        }
        
        const data = await response.json();
        
        if (data.success && data.urls.length > 0) {
            uploadedUrls = data.urls;
            displayUrls();
            showToast(`Successfully loaded ${data.total_urls} URLs`, 'success');
        } else {
            showToast('No valid Facebook URLs found in file', 'warning');
        }
        
    } catch (error) {
        showToast(`Error uploading file: ${error.message}`, 'error');
        console.error('Upload error:', error);
    } finally {
        showLoading(false);
    }
}

// Display URLs
function displayUrls() {
    urlList.innerHTML = '';
    urlCount.textContent = uploadedUrls.length;
    
    uploadedUrls.forEach((url, index) => {
        const urlItem = document.createElement('div');
        urlItem.className = 'url-item';
        urlItem.innerHTML = `
            <span>${index + 1}. ${url}</span>
            <span class="remove-url-btn" onclick="removeUrl(${index})">
                <i class="fas fa-times"></i>
            </span>
        `;
        urlList.appendChild(urlItem);
    });
    
    urlListContainer.style.display = 'block';
    analysisOptions.style.display = 'block';
}

// Remove URL
function removeUrl(index) {
    uploadedUrls.splice(index, 1);
    if (uploadedUrls.length > 0) {
        displayUrls();
    } else {
        urlListContainer.style.display = 'none';
        analysisOptions.style.display = 'none';
    }
}

// Start bulk analysis
async function startBulkAnalysis() {
    if (uploadedUrls.length === 0) {
        showToast('No URLs to analyze', 'warning');
        return;
    }
    
    showLoading(true, `Analyzing ${uploadedUrls.length} pages...`);
    bulkResultsSection.style.display = 'block';
    
    // Prepare request
    const requestData = {
        urls: uploadedUrls,
        country: document.getElementById('bulkCountry').value,
        active_status: document.getElementById('bulkActiveStatus').value,
        ad_type: 'all',
        media_type: 'all',
        is_targeted_country: 'false'
    };
    
    try {
        const response = await fetch(`${API_BASE_URL}/api/analyze/bulk`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestData)
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.detail || 'Bulk analysis failed');
        }
        
        const data = await response.json();
        
        if (data.success) {
            bulkResults = data.results;
            displayBulkResults(data);
            showToast('Bulk analysis completed!', 'success');
        } else {
            throw new Error('Bulk analysis failed');
        }
        
    } catch (error) {
        showToast(`Analysis failed: ${error.message}`, 'error');
        console.error('Bulk analysis error:', error);
    } finally {
        showLoading(false);
    }
}

// Display bulk results
function displayBulkResults(data) {
    // Store results globally for download functionality
    bulkResults = data;
    
    // Update summary
    document.getElementById('totalUrlsCount').textContent = data.total_urls;
    document.getElementById('successCount').textContent = data.successful;
    document.getElementById('failedCount').textContent = data.failed;
    
    // Show download section if there are successful results
    const downloadSection = document.getElementById('downloadSection');
    if (data.successful > 0 && downloadSection) {
        downloadSection.style.display = 'block';
    }
    
    // Clear previous results
    individualResults.innerHTML = '';
    
    // Display each result as a card with "View Details" button
    data.results.forEach((result, index) => {
        const resultCard = createResultCard(result, index + 1);
        individualResults.appendChild(resultCard);
    });
    
    // Show results section
    bulkResultsSection.style.display = 'block';
    
    // Scroll to results
    bulkResultsSection.scrollIntoView({ behavior: 'smooth' });
}

// Create result card with button to open in new window
function createResultCard(result, index) {
    const resultDiv = document.createElement('div');
    resultDiv.className = 'result-page';
    resultDiv.id = `result-${index}`;
    
    if (!result.success) {
        // Error result
        resultDiv.innerHTML = `
            <div class="result-page-header">
                <h3 class="result-page-title">${index}. ${result.page_url}</h3>
            </div>
            <div class="error-indicator">
                <i class="fas fa-exclamation-circle"></i>
                <strong>Error:</strong> ${result.error}
            </div>
        `;
        return resultDiv;
    }
    
    // Success result - show summary with button to open full page
    const summary = result.analysis_summary;
    
    resultDiv.innerHTML = `
        <div class="result-page-header">
            <h3 class="result-page-title">${index}. ${result.page_url}</h3>
            <div class="success-indicator" style="margin-top: 1rem;">
                <i class="fas fa-check-circle"></i>
                Successfully analyzed ${result.total_ads} ads in ${result.execution_time.toFixed(2)}s
            </div>
        </div>
        
        <!-- Quick Summary -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 1rem; margin: 1.5rem 0;">
            <div style="text-align: center; padding: 1rem; background: #f9fafb; border-radius: 8px;">
                <div style="font-size: 1.5rem; font-weight: 600; color: #4f46e5;">${result.total_ads}</div>
                <div style="font-size: 0.875rem; color: #6b7280;">Total Ads</div>
            </div>
            <div style="text-align: center; padding: 1rem; background: #f9fafb; border-radius: 8px;">
                <div style="font-size: 1.5rem; font-weight: 600; color: #10b981;">${summary.active_ads}</div>
                <div style="font-size: 0.875rem; color: #6b7280;">Active Ads</div>
            </div>
            <div style="text-align: center; padding: 1rem; background: #f9fafb; border-radius: 8px;">
                <div style="font-size: 1.5rem; font-weight: 600; color: #f59e0b;">${summary.page_like_count.toLocaleString()}</div>
                <div style="font-size: 0.875rem; color: #6b7280;">Page Likes</div>
            </div>
        </div>
        
        <!-- Page Info -->
        <div style="padding: 1rem; background: #f9fafb; border-radius: 8px; margin-bottom: 1rem;">
            <p style="margin: 0.25rem 0;"><strong>Page Name:</strong> ${summary.page_name}</p>
            <p style="margin: 0.25rem 0;"><strong>Categories:</strong> ${summary.page_categories}</p>
        </div>
        
        <!-- View Details Button -->
        <button class="btn btn-primary" onclick="openResultInNewWindow(${index - 1})" style="width: 100%;">
            <i class="fas fa-external-link-alt"></i>
            View Full Analysis in New Window
        </button>
    `;
    
    return resultDiv;
}

// Open result in new tab
function openResultInNewWindow(resultIndex) {
    if (!bulkResults || !bulkResults.results || !bulkResults.results[resultIndex]) {
        showToast('Result data not found', 'error');
        return;
    }
    
    const result = bulkResults.results[resultIndex];
    
    // Store result data in sessionStorage with unique key
    const storageKey = `bulk_result_${Date.now()}_${resultIndex}`;
    sessionStorage.setItem(storageKey, JSON.stringify(result));
    
    // Open in new tab with storage key
    const url = `bulk_result.html?key=${storageKey}`;
    window.open(url, '_blank');
}

// Show loading overlay
function showLoading(show, text = 'Processing...') {
    if (show) {
        loadingOverlay.style.display = 'flex';
        loadingText.textContent = text;
    } else {
        loadingOverlay.style.display = 'none';
    }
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

// Download merged JSON
function downloadMergedJson() {
    if (!bulkResults || !bulkResults.results) {
        showToast('No results available for download', 'error');
        return;
    }
    
    // Filter successful results and create separated data structure
    const successfulResults = bulkResults.results.filter(result => result.success);
    
    if (successfulResults.length === 0) {
        showToast('No successful results to download', 'error');
        return;
    }
    
    // Create merged JSON with separated data for each URL
    const mergedData = {
        bulk_analysis_summary: {
            total_urls: bulkResults.total_urls,
            successful_analyses: bulkResults.successful,
            failed_analyses: bulkResults.failed,
            generated_at: new Date().toISOString()
        },
        individual_analyses: {}
    };
    
    // Add each successful result as a separate section
    successfulResults.forEach((result, index) => {
        const urlKey = `analysis_${index + 1}_${result.analysis_summary.page_name.replace(/[^a-zA-Z0-9]/g, '_')}`;
        mergedData.individual_analyses[urlKey] = {
            page_url: result.page_url,
            page_id: result.page_id,
            analysis_summary: result.analysis_summary,
            total_ads: result.total_ads,
            execution_time: result.execution_time,
            ads_data: result.ads_data
        };
    });
    
    // Create and download file
    const jsonContent = JSON.stringify(mergedData, null, 2);
    const blob = new Blob([jsonContent], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const timestamp = new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-');
    const filename = `bulk_analysis_merged_${timestamp}.json`;
    
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    showToast('Merged JSON downloaded successfully', 'success');
}

// Download merged Excel
function downloadMergedExcel() {
    if (!bulkResults || !bulkResults.results) {
        showToast('No results available for download', 'error');
        return;
    }
    
    // Filter successful results
    const successfulResults = bulkResults.results.filter(result => result.success);
    
    if (successfulResults.length === 0) {
        showToast('No successful results to download', 'error');
        return;
    }
    
    // Prepare data for Excel export
    const mergedAdsData = [];
    
    successfulResults.forEach((result, index) => {
        if (result.ads_data && result.ads_data.length > 0) {
            result.ads_data.forEach(ad => {
                // Add source information to each ad
                mergedAdsData.push({
                    source_url: result.page_url,
                    source_page_name: result.analysis_summary.page_name,
                    source_page_id: result.page_id,
                    source_page_likes: result.analysis_summary.page_like_count,
                    ...ad
                });
            });
        }
    });
    
    if (mergedAdsData.length === 0) {
        showToast('No ad data available for Excel export', 'error');
        return;
    }
    
    // Create Excel export request
    const exportData = {
        merged_data: mergedAdsData,
        bulk_summary: {
            total_urls: bulkResults.total_urls,
            successful_analyses: bulkResults.successful,
            failed_analyses: bulkResults.failed,
            total_ads: mergedAdsData.length
        }
    };
    
    // Send to backend for Excel generation
    fetch('/api/export/bulk-excel', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(exportData)
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Export failed');
        }
        return response.blob();
    })
    .then(blob => {
        const url = URL.createObjectURL(blob);
        const timestamp = new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-');
        const filename = `bulk_analysis_merged_${timestamp}.xlsx`;
        
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        showToast('Merged Excel downloaded successfully', 'success');
    })
    .catch(error => {
        console.error('Excel export error:', error);
        showToast('Failed to download Excel file', 'error');
    });
}
