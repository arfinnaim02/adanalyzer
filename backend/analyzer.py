"""
Main Facebook Ad Analyzer with retry mechanism
"""

import asyncio
import aiohttp
import time
from typing import Dict, Any, List

from .config import (
    SEARCH_PARAMS, HEADERS, GRAPHQL_HEADERS, 
    FACEBOOK_AD_LIBRARY_URL, MAX_RETRIES, RETRY_DELAYS
)
from .extractors import (
    get_doc_id_from_facebook,
    get_page_id_from_url,
    AsyncFacebookAdExtractor
)
from .utils.logger import get_logger

logger = get_logger(__name__)


class AsyncFacebookAdAnalyzer:
    """Web-ready async Facebook Ad analyzer for competitor analysis"""
    
    def __init__(self, timeout: int = 30, max_concurrent: int = 5):
        self.timeout = aiohttp.ClientTimeout(total=timeout, connect=10, sock_read=20)
        self.semaphore = asyncio.Semaphore(max_concurrent)
        # Create connector with safer settings for stability
        self.connector = None  # Will be created per session for stability
        
    async def analyze_competitor(self, page_url: str, search_params: Dict[str, str] = None) -> Dict[str, Any]:
        """
        Analyze competitor ads from Facebook page URL
        Returns comprehensive analysis data ready for web API response
        
        Args:
            page_url: Facebook page URL to analyze
            search_params: Optional search parameters (defaults to SEARCH_PARAMS)
            
        Returns:
            Dictionary with analysis results
        """
        start_time = time.time()
        
        if search_params is None:
            search_params = SEARCH_PARAMS.copy()
        
        try:
            async with self.semaphore:  # Limit concurrent requests
                # Create fresh connector for each session to avoid connection issues
                connector = aiohttp.TCPConnector(
                    limit=100,
                    limit_per_host=30,
                    ttl_dns_cache=300,
                    enable_cleanup_closed=True
                )
                async with aiohttp.ClientSession(
                    connector=connector, 
                    timeout=self.timeout,
                    headers=HEADERS
                ) as session:
                    
                    # Step 1: Fetch dynamic doc_id
                    logger.info(f"Starting analysis for: {page_url}")
                    doc_id = await get_doc_id_from_facebook(session)
                    
                    # Step 2: Extract page ID
                    page_id = await get_page_id_from_url(session, page_url)
                    
                    if not page_id:
                        return {
                            'success': False,
                            'error': 'Failed to extract page ID from URL',
                            'execution_time': time.time() - start_time
                        }
                    
                    # Step 3: Prepare parameters
                    params = search_params.copy()
                    params['view_all_page_id'] = page_id
                    
                    # Step 4: Fetch ad library data
                    logger.info("Fetching ad library data...")
                    async with session.get(
                        FACEBOOK_AD_LIBRARY_URL, 
                        params=params
                    ) as response:
                        
                        if response.status != 200:
                            return {
                                'success': False,
                                'error': f'Ad library request failed with status {response.status}',
                                'execution_time': time.time() - start_time
                            }
                        
                        response_text = await response.text()
                        
                        # Step 5: Extract and process data with pagination (with retry)
                        extractor = AsyncFacebookAdExtractor()
                        retry_count = 0
                        
                        # Prepare cookies and headers for pagination
                        cookies = {}  # Add cookies if needed
                        headers = GRAPHQL_HEADERS.copy()
                        headers['referer'] = f'{FACEBOOK_AD_LIBRARY_URL}?active_status=active&ad_type=all&country=ALL&is_targeted_country=false&media_type=all&search_type=page&view_all_page_id={page_id}'
                        
                        # Use pagination to get all ads with dynamic doc_id (with retry)
                        extracted_data = None
                        while retry_count < MAX_RETRIES:
                            try:
                                extracted_data = await extractor.extract_with_pagination(
                                    initial_response_text=response_text,
                                    cookies=cookies,
                                    headers=headers,
                                    page_id=page_id,
                                    doc_id=doc_id
                                )
                                
                                # Check if extraction was successful (got some ads)
                                if extracted_data and len(extracted_data) > 0:
                                    logger.info(f"Extraction successful on attempt {retry_count + 1}")
                                    break
                                else:
                                    retry_count += 1
                                    if retry_count < MAX_RETRIES:
                                        # Exponential backoff
                                        wait_time = RETRY_DELAYS[retry_count - 1] if retry_count - 1 < len(RETRY_DELAYS) else RETRY_DELAYS[-1]
                                        logger.warning(f"Extraction returned no data, retrying in {wait_time}s... (attempt {retry_count + 1}/{MAX_RETRIES})")
                                        await asyncio.sleep(wait_time)
                                        
                                        # Re-fetch the page (like a refresh) on retry
                                        logger.info("Re-fetching page data (refresh)...")
                                        async with session.get(FACEBOOK_AD_LIBRARY_URL, params=params) as retry_response:
                                            response_text = await retry_response.text()
                                        
                                        extractor.extracted_data = []  # Reset extractor data
                                    
                            except Exception as e:
                                retry_count += 1
                                if retry_count < MAX_RETRIES:
                                    # Exponential backoff
                                    wait_time = RETRY_DELAYS[retry_count - 1] if retry_count - 1 < len(RETRY_DELAYS) else RETRY_DELAYS[-1]
                                    logger.warning(f"Extraction failed: {e}, retrying in {wait_time}s... (attempt {retry_count + 1}/{MAX_RETRIES})")
                                    await asyncio.sleep(wait_time)
                                    
                                    # Re-fetch the page (like a refresh) on retry
                                    logger.info("Re-fetching page data (refresh)...")
                                    async with session.get(FACEBOOK_AD_LIBRARY_URL, params=params) as retry_response:
                                        response_text = await retry_response.text()
                                    
                                    extractor.extracted_data = []  # Reset extractor data
                                else:
                                    logger.error(f"Extraction failed after {MAX_RETRIES} attempts: {e}")
                        
                        if not extracted_data:
                            return {
                                'success': False,
                                'error': 'Failed to extract ad data from response',
                                'execution_time': time.time() - start_time
                            }
                        
                        # Step 6: Generate summary
                        analysis_summary = self._generate_analysis_summary(extracted_data, page_url)
                        
                        # Step 7: Save files concurrently with summary
                        save_tasks = [
                            extractor.save_to_csv_async('output.csv'),
                            extractor.save_to_json_async('output.json', summary=analysis_summary, page_url=page_url)
                        ]
                        save_results = await asyncio.gather(*save_tasks, return_exceptions=True)
                        
                        execution_time = time.time() - start_time
                        
                        # Return comprehensive analysis
                        return {
                            'success': True,
                            'page_url': page_url,
                            'page_id': page_id,
                            'total_ads': len(extracted_data),
                            'ads_data': extracted_data,
                            'execution_time': execution_time,
                            'files_saved': {
                                'csv': save_results[0] if not isinstance(save_results[0], Exception) else False,
                                'json': save_results[1] if not isinstance(save_results[1], Exception) else False
                            },
                            'analysis_summary': analysis_summary
                        }
                        
        except asyncio.TimeoutError:
            return {
                'success': False,
                'error': 'Request timeout',
                'execution_time': time.time() - start_time
            }
        except Exception as e:
            logger.error(f"Analysis failed: {e}")
            return {
                'success': False,
                'error': str(e),
                'execution_time': time.time() - start_time
            }
    
    def _generate_analysis_summary(self, ads_data: List[Dict[str, Any]], page_url: str = '') -> Dict[str, Any]:
        """
        Generate analysis summary for competitor insights
        
        Args:
            ads_data: List of extracted ad data
            page_url: Facebook page URL
            
        Returns:
            Dictionary with analysis summary
        """
        if not ads_data:
            return {}
        
        # Analyze ad types
        ad_types = {}
        platforms = {}
        active_ads = 0
        
        for ad in ads_data:
            # Count ad types
            ad_type = ad.get('ad_type', 'unknown')
            ad_types[ad_type] = ad_types.get(ad_type, 0) + 1
            
            # Count platforms
            platform_list = ad.get('platforms', '').split(', ')
            for platform in platform_list:
                if platform:
                    platforms[platform] = platforms.get(platform, 0) + 1
            
            # Count active ads
            if ad.get('is_active'):
                active_ads += 1
        
        # Get page metadata from first ad (stored with _ prefix)
        first_ad = ads_data[0] if ads_data else {}
        
        return {
            'total_ads': len(ads_data),
            'active_ads': active_ads,
            'inactive_ads': len(ads_data) - active_ads,
            'ad_types_distribution': ad_types,
            'platforms_distribution': platforms,
            'page_url': page_url,
            'page_name': first_ad.get('_page_name', ''),
            'page_categories': first_ad.get('_page_categories', ''),
            'page_profile_picture_url': first_ad.get('_page_profile_picture_url', ''),
            'page_id': first_ad.get('_page_id', ''),
            'page_like_count': first_ad.get('_page_like_count', 0),
        }
