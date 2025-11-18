from fastapi import FastAPI, HTTPException, BackgroundTasks, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, HttpUrl
from typing import Optional, Dict, List, Any
import asyncio
import os
import sys
import json
import csv
from datetime import datetime
import uuid
import pandas as pd
from io import BytesIO, StringIO

# Add parent directory to path
parent_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, parent_dir)

try:
    # Import from modular backend structure
    from backend.analyzer import AsyncFacebookAdAnalyzer
    from backend.utils.logger import get_logger
except ImportError as e:
    raise ImportError(f"Failed to import backend modules: {e}") from e

# Initialize logger
logger = get_logger(__name__)

app = FastAPI(
    title="Facebook Ad Analyzer API",
    description="Professional Facebook Ad Library competitor analysis tool",
    version="1.0.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Add GZip compression for faster response times
from fastapi.middleware.gzip import GZipMiddleware
app.add_middleware(GZipMiddleware, minimum_size=1000)

# Mount static files
frontend_dir = os.path.join(parent_dir, "frontend")
app.mount("/static", StaticFiles(directory=frontend_dir), name="static")

# Country codes
COUNTRY_CODES = [
    {"code": "ALL", "name": "All Countries"},
    {"code": "BD", "name": "Bangladesh"},
    {"code": "US", "name": "United States"},
    {"code": "GB", "name": "United Kingdom"},
    {"code": "CA", "name": "Canada"},
    {"code": "AU", "name": "Australia"},
    {"code": "IN", "name": "India"},
    {"code": "BR", "name": "Brazil"},
    {"code": "AR", "name": "Argentina"},
    {"code": "CL", "name": "Chile"},
    {"code": "CN", "name": "China"},
    {"code": "CO", "name": "Colombia"},
    {"code": "DO", "name": "Dominican Republic"},
    {"code": "EG", "name": "Egypt"},
    {"code": "HK", "name": "Hong Kong"},
    {"code": "ID", "name": "Indonesia"},
    {"code": "IL", "name": "Israel"},
    {"code": "JP", "name": "Japan"},
    {"code": "JO", "name": "Jordan"},
    {"code": "KW", "name": "Kuwait"},
    {"code": "LB", "name": "Lebanon"},
    {"code": "MY", "name": "Malaysia"},
    {"code": "MX", "name": "Mexico"},
    {"code": "NZ", "name": "New Zealand"},
    {"code": "NG", "name": "Nigeria"},
    {"code": "NO", "name": "Norway"},
    {"code": "PK", "name": "Pakistan"},
    {"code": "PA", "name": "Panama"},
    {"code": "PE", "name": "Peru"},
    {"code": "PH", "name": "Philippines"},
    {"code": "RU", "name": "Russia"},
    {"code": "SA", "name": "Saudi Arabia"},
    {"code": "RS", "name": "Serbia"},
    {"code": "SG", "name": "Singapore"},
    {"code": "ZA", "name": "South Africa"},
    {"code": "KR", "name": "South Korea"},
    {"code": "CH", "name": "Switzerland"},
    {"code": "TW", "name": "Taiwan"},
    {"code": "TH", "name": "Thailand"},
    {"code": "TR", "name": "Turkey"},
    {"code": "AE", "name": "United Arab Emirates"},
    {"code": "VE", "name": "Venezuela"},
    {"code": "IS", "name": "Iceland"},
    {"code": "TT", "name": "Trinidad and Tobago"},
    {"code": "LK", "name": "Sri Lanka"},
    {"code": "KE", "name": "Kenya"},
    {"code": "MA", "name": "Morocco"},
    {"code": "JM", "name": "Jamaica"},
    {"code": "EC", "name": "Ecuador"},
    {"code": "BO", "name": "Bolivia"},
    {"code": "GT", "name": "Guatemala"},
    {"code": "CR", "name": "Costa Rica"},
    {"code": "QA", "name": "Qatar"},
    {"code": "SV", "name": "El Salvador"},
    {"code": "HN", "name": "Honduras"},
    {"code": "NI", "name": "Nicaragua"},
    {"code": "PY", "name": "Paraguay"},
    {"code": "UY", "name": "Uruguay"},
    {"code": "PR", "name": "Puerto Rico"},
    {"code": "BA", "name": "Bosnia and Herzegovina"},
    {"code": "PS", "name": "Palestine"},
    {"code": "TN", "name": "Tunisia"},
    {"code": "BH", "name": "Bahrain"},
    {"code": "VN", "name": "Vietnam"},
    {"code": "GH", "name": "Ghana"},
    {"code": "MU", "name": "Mauritius"},
    {"code": "UA", "name": "Ukraine"},
    {"code": "BS", "name": "Bahamas"},
    {"code": "MV", "name": "Maldives"},
    {"code": "OM", "name": "Oman"},
    {"code": "MK", "name": "North Macedonia"},
    {"code": "IQ", "name": "Iraq"},
    {"code": "DZ", "name": "Algeria"},
    {"code": "AL", "name": "Albania"},
    {"code": "NP", "name": "Nepal"},
    {"code": "MO", "name": "Macao"},
    {"code": "ME", "name": "Montenegro"},
    {"code": "SN", "name": "Senegal"},
    {"code": "GE", "name": "Georgia"},
    {"code": "BN", "name": "Brunei"},
    {"code": "UG", "name": "Uganda"},
    {"code": "BB", "name": "Barbados"},
    {"code": "AZ", "name": "Azerbaijan"},
    {"code": "TZ", "name": "Tanzania"},
    {"code": "LY", "name": "Libya"},
    {"code": "CM", "name": "Cameroon"},
    {"code": "BW", "name": "Botswana"},
    {"code": "ET", "name": "Ethiopia"},
    {"code": "KZ", "name": "Kazakhstan"},
    {"code": "NA", "name": "Namibia"},
    {"code": "MG", "name": "Madagascar"},
    {"code": "MD", "name": "Moldova"},
    {"code": "FJ", "name": "Fiji"},
    {"code": "BY", "name": "Belarus"},
    {"code": "JE", "name": "Jersey"},
    {"code": "GU", "name": "Guam"},
    {"code": "YE", "name": "Yemen"},
    {"code": "ZM", "name": "Zambia"},
    {"code": "IM", "name": "Isle of Man"},
    {"code": "HT", "name": "Haiti"},
    {"code": "KH", "name": "Cambodia"},
    {"code": "AF", "name": "Afghanistan"},
    {"code": "BM", "name": "Bermuda"},
    {"code": "GY", "name": "Guyana"},
    {"code": "AM", "name": "Armenia"},
    {"code": "MW", "name": "Malawi"},
    {"code": "AG", "name": "Antigua and Barbuda"},
    {"code": "RW", "name": "Rwanda"},
    {"code": "GG", "name": "Guernsey"},
    {"code": "GM", "name": "Gambia"},
    {"code": "LC", "name": "Saint Lucia"},
    {"code": "KY", "name": "Cayman Islands"},
    {"code": "BJ", "name": "Benin"},
    {"code": "AD", "name": "Andorra"},
    {"code": "GD", "name": "Grenada"},
    {"code": "VI", "name": "U.S. Virgin Islands"},
    {"code": "BZ", "name": "Belize"},
    {"code": "VC", "name": "Saint Vincent and the Grenadines"},
    {"code": "MN", "name": "Mongolia"},
    {"code": "MZ", "name": "Mozambique"},
    {"code": "ML", "name": "Mali"},
    {"code": "AO", "name": "Angola"},
    {"code": "UZ", "name": "Uzbekistan"},
    {"code": "DJ", "name": "Djibouti"},
    {"code": "BF", "name": "Burkina Faso"},
    {"code": "MC", "name": "Monaco"},
    {"code": "TG", "name": "Togo"},
    {"code": "GA", "name": "Gabon"},
    {"code": "GI", "name": "Gibraltar"},
    {"code": "CD", "name": "Democratic Republic of the Congo"},
    {"code": "KG", "name": "Kyrgyzstan"},
    {"code": "PG", "name": "Papua New Guinea"},
    {"code": "BT", "name": "Bhutan"},
    {"code": "KN", "name": "Saint Kitts and Nevis"},
    {"code": "SZ", "name": "Eswatini"},
    {"code": "LS", "name": "Lesotho"},
    {"code": "LA", "name": "Laos"},
    {"code": "LI", "name": "Liechtenstein"},
    {"code": "MP", "name": "Northern Mariana Islands"},
    {"code": "SR", "name": "Suriname"},
    {"code": "SC", "name": "Seychelles"},
    {"code": "VG", "name": "British Virgin Islands"},
    {"code": "TC", "name": "Turks and Caicos Islands"},
    {"code": "DM", "name": "Dominica"},
    {"code": "MR", "name": "Mauritania"},
    {"code": "SM", "name": "San Marino"},
    {"code": "SL", "name": "Sierra Leone"},
    {"code": "NE", "name": "Niger"},
    {"code": "CG", "name": "Republic of the Congo"},
    {"code": "AI", "name": "Anguilla"},
    {"code": "CV", "name": "Cape Verde"},
    {"code": "GN", "name": "Guinea"},
    {"code": "TM", "name": "Turkmenistan"},
    {"code": "BI", "name": "Burundi"},
    {"code": "TJ", "name": "Tajikistan"},
    {"code": "VU", "name": "Vanuatu"},
    {"code": "SB", "name": "Solomon Islands"},
    {"code": "ER", "name": "Eritrea"},
    {"code": "WS", "name": "Samoa"},
    {"code": "AS", "name": "American Samoa"},
    {"code": "FK", "name": "Falkland Islands"},
    {"code": "GQ", "name": "Equatorial Guinea"},
    {"code": "TO", "name": "Tonga"},
    {"code": "KM", "name": "Comoros"},
    {"code": "PW", "name": "Palau"},
    {"code": "FM", "name": "Micronesia"},
    {"code": "CF", "name": "Central African Republic"},
    {"code": "SO", "name": "Somalia"},
    {"code": "MH", "name": "Marshall Islands"},
    {"code": "VA", "name": "Vatican City"},
    {"code": "TD", "name": "Chad"},
    {"code": "KI", "name": "Kiribati"},
    {"code": "ST", "name": "São Tomé and Príncipe"},
    {"code": "TV", "name": "Tuvalu"},
    {"code": "NR", "name": "Nauru"},
    {"code": "LR", "name": "Liberia"},
    {"code": "ZW", "name": "Zimbabwe"},
    {"code": "CI", "name": "Côte d'Ivoire"},
    {"code": "MM", "name": "Myanmar"},
]

# Request models
class AnalysisRequest(BaseModel):
    page_url: HttpUrl
    country: str = "ALL"
    active_status: str = "active"
    ad_type: str = "all"
    media_type: str = "all"
    is_targeted_country: str = "false"

class ExcelExportRequest(BaseModel):
    analysis_id: str
    selected_columns: List[str]
    
class CSVExportRequest(BaseModel):
    analysis_id: str
    selected_columns: List[str]

class BulkAnalysisRequest(BaseModel):
    urls: List[str]
    country: str = "ALL"
    active_status: str = "active"
    ad_type: str = "all"
    media_type: str = "all"
    is_targeted_country: str = "false"

# Global storage for analysis results (in production, use Redis or database)
analysis_results = {}
bulk_analysis_results = {}  # Store bulk analysis results

@app.get("/")
async def read_root():
    """Serve the main page"""
    index_path = os.path.join(frontend_dir, "index.html")
    return FileResponse(index_path)

@app.get("/api/countries")
async def get_countries():
    """Get list of available countries"""
    return {"countries": COUNTRY_CODES}

@app.get("/api/options")
async def get_options():
    """Get all available options for the form"""
    return {
        "countries": COUNTRY_CODES,
        "active_status_options": [
            {"value": "active", "label": "Active"},
            {"value": "inactive", "label": "Inactive"},
            {"value": "all", "label": "All"}
        ],
        "ad_type_options": [
            {"value": "all", "label": "All"},
            {"value": "political_and_issue_ads", "label": "Political and Issue Ads"}
        ],
        "media_type_options": [
            {"value": "all", "label": "All"},
            {"value": "image", "label": "Image"},
            {"value": "video", "label": "Video"},
            {"value": "meme", "label": "Meme"}
        ]
    }

@app.post("/api/analyze")
async def analyze_competitor(request: AnalysisRequest, background_tasks: BackgroundTasks):
    """Analyze competitor Facebook page"""
    try:
        # Generate unique analysis ID
        analysis_id = str(uuid.uuid4())
        
        # Prepare search parameters
        search_params = {
            'active_status': request.active_status,
            'ad_type': request.ad_type,
            'country': request.country if request.country != "ALL" else "BD",  # Default fallback
            'is_targeted_country': request.is_targeted_country,
            'media_type': request.media_type,
            'search_type': 'page',
        }
        
        # Initialize analyzer with balanced settings
        analyzer = AsyncFacebookAdAnalyzer(timeout=60, max_concurrent=5)
        
        # Perform analysis
        result = await analyzer.analyze_competitor(str(request.page_url), search_params)
        
        if not result['success']:
            raise HTTPException(status_code=400, detail=result['error'])
        
        # Clean ads data - remove _ prefixed fields (internal metadata)
        cleaned_ads = []
        if result.get('ads_data'):
            for ad in result['ads_data']:
                cleaned_ad = {k: v for k, v in ad.items() if not k.startswith('_')}
                cleaned_ads.append(cleaned_ad)
        
        # Process ads data for better structure
        processed_ads = {}
        for i, ad in enumerate(cleaned_ads, 1):
            processed_ads[f"ad_{i}"] = ad
        
        # Create clean result for API response (matching output.json structure)
        clean_result = {
            "analysis_summary": result['analysis_summary'],
            "ads_data": cleaned_ads  # Use list format like output.json
        }
        
        # Store full result for later export
        analysis_results[analysis_id] = result
        
        # Return clean result with metadata
        api_response = {
            'success': True,
            'analysis_id': analysis_id,
            'timestamp': datetime.now().isoformat(),
            'page_url': result['page_url'],
            'page_id': result['page_id'],
            'total_ads': len(cleaned_ads),
            'execution_time': result['execution_time'],
            'analysis_summary': result['analysis_summary'],
            'ads_data': cleaned_ads,  # Clean ads without _ fields
            'files_saved': result.get('files_saved', {}),
            'clean_data': clean_result  # For frontend compatibility
        }
        
        return JSONResponse(content=api_response)
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/analysis/{analysis_id}")
async def get_analysis(analysis_id: str):
    """Get analysis result by ID"""
    if analysis_id not in analysis_results:
        raise HTTPException(status_code=404, detail="Analysis not found")
    
    return JSONResponse(content=analysis_results[analysis_id])

@app.get("/api/analysis/{analysis_id}/columns")
async def get_available_columns(analysis_id: str):
    """Get available columns for CSV export"""
    if analysis_id not in analysis_results:
        raise HTTPException(status_code=404, detail="Analysis not found")
    
    result = analysis_results[analysis_id]
    if not result.get('ads_data'):
        raise HTTPException(status_code=400, detail="No ad data available")
    
    # Get all unique columns from the ads data
    columns = set()
    for ad in result['ads_data']:
        columns.update(ad.keys())
    
    # Define column descriptions
    column_descriptions = {
        'total_ads': 'Total number of ads found',
        'library_id': 'Facebook Ad Library ID',
        'page_name': 'Page name',
        'started_running': 'Date when ad started running',
        'total_active_time': 'Total time ad was active',
        'platforms': 'Platforms where ad was shown',
        'ad_copy': 'Ad text content',
        'title': 'Ad title',
        'page_categories': 'Page categories',
        'cta': 'Call-to-action button text',
        'ad_type': 'Type of ad (image/video)',
        'page_profile_picture_url': 'Page profile picture URL',
        'page_id': 'Facebook page ID',
        'page_like_count': 'Number of page likes',
        'is_active': 'Whether ad is currently active',
        'is_reshared': 'Whether ad was reshared',
        'has_user_reported': 'Whether ad was reported by users',
        'video_url': 'Video URL (if video ad)',
        'video_preview_url': 'Video preview image URL',
        'page_is_restricted': 'Whether page is restricted'
    }
    
    column_list = [
        {
            'key': col,
            'label': col.replace('_', ' ').title(),
            'description': column_descriptions.get(col, '')
        }
        for col in sorted(columns)
    ]
    
    return {"columns": column_list}

@app.post("/api/export/excel")
async def export_excel(request: ExcelExportRequest):
    """Export selected columns to Excel"""
    if request.analysis_id not in analysis_results:
        raise HTTPException(status_code=404, detail="Analysis not found")
    
    result = analysis_results[request.analysis_id]
    if not result.get('ads_data'):
        raise HTTPException(status_code=400, detail="No ad data available")
    
    try:
        # Create DataFrame
        if request.selected_columns:
            # Filter data to selected columns only
            filtered_data = []
            for ad in result['ads_data']:
                filtered_ad = {col: ad.get(col, '') for col in request.selected_columns}
                filtered_data.append(filtered_ad)
            df = pd.DataFrame(filtered_data)
        else:
            # Export all columns
            df = pd.DataFrame(result['ads_data'])
        
        # Create Excel file in memory
        output = BytesIO()
        with pd.ExcelWriter(output, engine='openpyxl') as writer:
            df.to_excel(writer, sheet_name='Facebook_Ads', index=False)
            
            # Add summary sheet
            summary_df = pd.DataFrame([result['analysis_summary']])
            summary_df.to_excel(writer, sheet_name='Summary', index=False)
        
        output.seek(0)
        
        # Generate filename
        page_name = result.get('analysis_summary', {}).get('page_name', 'facebook_ads')
        safe_page_name = "".join(c for c in page_name if c.isalnum() or c in (' ', '-', '_')).rstrip()
        filename = f"{safe_page_name}_ads_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
        
        # Return Excel file
        from fastapi.responses import StreamingResponse
        
        def iter_file():
            yield output.getvalue()
        
        return StreamingResponse(
            iter_file(),
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Excel export failed: {str(e)}")

@app.post("/api/export/csv")
async def export_csv(request: CSVExportRequest):
    """Export selected columns to CSV"""
    if request.analysis_id not in analysis_results:
        raise HTTPException(status_code=404, detail="Analysis not found")
    
    result = analysis_results[request.analysis_id]
    if not result.get('ads_data'):
        raise HTTPException(status_code=400, detail="No ad data available")
    
    # Create CSV content
    output = StringIO()
    
    if request.selected_columns:
        # Filter data to selected columns only
        filtered_data = []
        for ad in result['ads_data']:
            filtered_ad = {col: ad.get(col, '') for col in request.selected_columns}
            filtered_data.append(filtered_ad)
        
        if filtered_data:
            writer = csv.DictWriter(output, fieldnames=request.selected_columns)
            writer.writeheader()
            writer.writerows(filtered_data)
    else:
        # Export all columns
        if result['ads_data']:
            fieldnames = result['ads_data'][0].keys()
            writer = csv.DictWriter(output, fieldnames=fieldnames)
            writer.writeheader()
            writer.writerows(result['ads_data'])
    
    csv_content = output.getvalue()
    output.close()
    
    # Generate filename
    page_name = result.get('analysis_summary', {}).get('page_name', 'facebook_ads')
    safe_page_name = "".join(c for c in page_name if c.isalnum() or c in (' ', '-', '_')).rstrip()
    filename = f"{safe_page_name}_ads_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    
    # Return CSV file as proper file response
    from fastapi.responses import StreamingResponse
    from io import BytesIO
    
    csv_bytes = BytesIO(csv_content.encode('utf-8'))
    return StreamingResponse(
        iter([csv_bytes.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@app.get("/api/analysis/{analysis_id}/preview")
async def get_data_preview(analysis_id: str, limit: int = 10):
    """Get preview of analysis data for table display"""
    if analysis_id not in analysis_results:
        raise HTTPException(status_code=404, detail="Analysis not found")
    
    result = analysis_results[analysis_id]
    if not result.get('ads_data'):
        raise HTTPException(status_code=400, detail="No ad data available")
    
    # Get limited data for preview
    preview_data = result['ads_data'][:limit] if len(result['ads_data']) > limit else result['ads_data']
    
    return {
        "preview_data": preview_data,
        "total_records": len(result['ads_data']),
        "showing": len(preview_data)
    }

@app.post("/api/analyze/bulk")
async def analyze_bulk(request: BulkAnalysisRequest):
    """Analyze multiple Facebook pages in bulk"""
    try:
        # Generate unique bulk analysis ID
        bulk_id = str(uuid.uuid4())
        
        # Prepare search parameters
        search_params = {
            'active_status': request.active_status,
            'ad_type': request.ad_type,
            'country': request.country if request.country != "ALL" else "BD",
            'is_targeted_country': request.is_targeted_country,
            'media_type': request.media_type,
            'search_type': 'page',
        }
        
        # Store results for each URL
        results = []
        
        # Process URLs in parallel batches of 2 for stability
        batch_size = 2
        for batch_start in range(0, len(request.urls), batch_size):
            batch_urls = request.urls[batch_start:batch_start + batch_size]
            
            # Create tasks for parallel processing
            async def process_url(page_url: str, idx: int):
                try:
                    logger.info(f"Processing URL {idx}/{len(request.urls)}: {page_url}")
                    
                    # Create analyzer per URL for stability
                    url_analyzer = AsyncFacebookAdAnalyzer(timeout=60, max_concurrent=5)
                    
                    # Perform analysis
                    result = await url_analyzer.analyze_competitor(page_url, search_params)
                    
                    if result['success']:
                        # Clean ads data - remove _ prefixed fields
                        cleaned_ads = []
                        if result.get('ads_data'):
                            for ad in result['ads_data']:
                                cleaned_ad = {k: v for k, v in ad.items() if not k.startswith('_')}
                                cleaned_ads.append(cleaned_ad)
                        
                        # Create clean result
                        return {
                            'success': True,
                            'page_url': page_url,
                            'page_id': result['page_id'],
                            'total_ads': len(cleaned_ads),
                            'execution_time': result['execution_time'],
                            'analysis_summary': result['analysis_summary'],
                            'ads_data': cleaned_ads
                        }
                    else:
                        # Add error result
                        return {
                            'success': False,
                            'page_url': page_url,
                            'error': result.get('error', 'Unknown error'),
                            'execution_time': result.get('execution_time', 0)
                        }
                        
                except Exception as e:
                    logger.error(f"Error processing {page_url}: {e}")
                    return {
                        'success': False,
                        'page_url': page_url,
                        'error': str(e),
                        'execution_time': 0
                    }
            
            # Process batch in parallel
            tasks = [
                process_url(url, batch_start + i + 1) 
                for i, url in enumerate(batch_urls)
            ]
            batch_results = await asyncio.gather(*tasks)
            results.extend(batch_results)
        
        # Store bulk results
        bulk_analysis_results[bulk_id] = {
            'bulk_id': bulk_id,
            'timestamp': datetime.now().isoformat(),
            'total_urls': len(request.urls),
            'successful': sum(1 for r in results if r.get('success')),
            'failed': sum(1 for r in results if not r.get('success')),
            'results': results
        }
        
        return JSONResponse(content={
            'success': True,
            'bulk_id': bulk_id,
            'total_urls': len(request.urls),
            'successful': sum(1 for r in results if r.get('success')),
            'failed': sum(1 for r in results if not r.get('success')),
            'results': results
        })
        
    except Exception as e:
        logger.error(f"Bulk analysis failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/upload/file")
async def upload_file(file: UploadFile):
    """Upload CSV or TXT file and extract URLs"""
    try:
        # Read file content
        content = await file.read()
        text_content = content.decode('utf-8')
        
        urls = []
        
        # Check file type
        if file.filename.endswith('.csv'):
            # Parse CSV
            import csv
            from io import StringIO
            csv_reader = csv.reader(StringIO(text_content))
            for row in csv_reader:
                if row:  # Skip empty rows
                    # Try to find URL in the row
                    for cell in row:
                        if 'facebook.com' in cell:
                            urls.append(cell.strip())
                            break
        else:
            # Parse TXT (newline separated)
            lines = text_content.split('\n')
            for line in lines:
                line = line.strip()
                if line and 'facebook.com' in line:
                    urls.append(line)
        
        # Remove duplicates while preserving order
        seen = set()
        unique_urls = []
        for url in urls:
            if url not in seen:
                seen.add(url)
                unique_urls.append(url)
        
        return {
            'success': True,
            'total_urls': len(unique_urls),
            'urls': unique_urls
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing file: {str(e)}")

@app.get("/api/bulk/{bulk_id}")
async def get_bulk_analysis(bulk_id: str):
    """Get bulk analysis result by ID"""
    if bulk_id not in bulk_analysis_results:
        raise HTTPException(status_code=404, detail="Bulk analysis not found")
    
    return JSONResponse(content=bulk_analysis_results[bulk_id])

@app.post("/api/export/bulk-excel")
async def export_bulk_excel(request: dict):
    """Export bulk analysis results to Excel"""
    try:
        merged_data = request.get('merged_data', [])
        bulk_summary = request.get('bulk_summary', {})
        
        if not merged_data:
            raise HTTPException(status_code=400, detail="No data available for export")
        
        # Create DataFrame from merged data
        df = pd.DataFrame(merged_data)
        
        # Create Excel file in memory
        output = BytesIO()
        with pd.ExcelWriter(output, engine='openpyxl') as writer:
            # Main data sheet
            df.to_excel(writer, sheet_name='Merged_Ad_Data', index=False)
            
            # Summary sheet
            summary_data = {
                'Metric': ['Total URLs Analyzed', 'Successful Analyses', 'Failed Analyses', 'Total Ads Extracted'],
                'Value': [
                    bulk_summary.get('total_urls', 0),
                    bulk_summary.get('successful_analyses', 0), 
                    bulk_summary.get('failed_analyses', 0),
                    bulk_summary.get('total_ads', 0)
                ]
            }
            summary_df = pd.DataFrame(summary_data)
            summary_df.to_excel(writer, sheet_name='Bulk_Summary', index=False)
        
        output.seek(0)
        
        # Generate filename
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        filename = f"bulk_analysis_merged_{timestamp}.xlsx"
        
        # Return Excel file
        from fastapi.responses import StreamingResponse
        
        def iter_file():
            yield output.getvalue()
        
        return StreamingResponse(
            iter_file(),
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Bulk Excel export failed: {str(e)}")

@app.get("/api/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "timestamp": datetime.now().isoformat()}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000, reload=True)
