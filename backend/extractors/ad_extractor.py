"""
Main Facebook Ad Extractor with pagination support
"""

import asyncio
import aiohttp
import aiofiles
import json
import re
import csv
import time
from concurrent.futures import ThreadPoolExecutor
from typing import List, Dict, Any, Optional

from ..config import MAX_PAGES, PAGINATION_DELAY, FACEBOOK_GRAPHQL_URL
from ..utils.logger import get_logger
from ..utils.text_utils import format_timestamp, calculate_active_time, clean_url
from .ad_processor import AdProcessor

logger = get_logger(__name__)


class AsyncFacebookAdExtractor:
    """Async Facebook Ad extractor with pagination support"""
    
    def __init__(self):
        self.extracted_data: List[Dict[str, Any]] = []
        self.executor = ThreadPoolExecutor(max_workers=8)  # Increased workers
        self.doc_id: Optional[str] = None  # Store dynamic doc_id
        self.processor = AdProcessor()
        
    async def extract_data_from_response(self, response_text: str) -> Optional[List[Dict[str, Any]]]:
        """Extract ad data directly from response text asynchronously"""
        try:
            start_time = time.time()
            logger.info("Starting data extraction from response")
            
            # Use thread pool for CPU-intensive regex operations
            loop = asyncio.get_event_loop()
            
            # First try the new Facebook format (RelayPrefetchedStreamCache)
            # Look for the complete search_results_connection JSON object
            def extract_search_results():
                import json
                
                # Find all large JSON sections
                pattern = r'data-content-len="(\d{5,})"[^>]*>({.*?})</script>'
                matches = re.findall(pattern, response_text, re.DOTALL)
                
                for length, json_str in matches:
                    if 'search_results_connection' in json_str:
                        try:
                            # Parse the full JSON first
                            data = json.loads(json_str)
                            
                            # Navigate through the structure to find search_results_connection
                            def find_search_results(obj):
                                if isinstance(obj, dict):
                                    if 'search_results_connection' in obj:
                                        return obj['search_results_connection']
                                    for value in obj.values():
                                        result = find_search_results(value)
                                        if result:
                                            return result
                                elif isinstance(obj, list):
                                    for item in obj:
                                        result = find_search_results(item)
                                        if result:
                                            return result
                                return None
                            
                            search_results = find_search_results(data)
                            if search_results:
                                return search_results
                                
                        except json.JSONDecodeError:
                            continue
                
                return None
            
            search_results = await loop.run_in_executor(self.executor, extract_search_results)
            
            if search_results:
                logger.info("Found new Facebook Relay format data")
                await self._extract_relay_data_direct(search_results)
            else:
                logger.warning("Could not find Facebook Relay format data")
                return None
            
            extraction_time = time.time() - start_time
            logger.info(f"Data extraction completed in {extraction_time:.2f} seconds")
            
            return self.extracted_data
            
        except Exception as e:
            logger.error(f"Error extracting data from response: {e}")
            return None
    
    async def _extract_relay_data_direct(self, search_results: Dict) -> None:
        """Extract data from search_results_connection object directly"""
        try:
            # Extract data directly from search_results_connection
            edges = search_results.get('edges', [])
            total_count = search_results.get('count', 0)
            
            logger.info(f"Found {total_count} ads in Relay format")
            
            if not edges:
                logger.warning("No ad edges found in search results")
                return
            
            # Process each ad sequentially for stability
            for edge in edges:
                node = edge.get('node', {})
                collated_results = node.get('collated_results', [])
                
                for result in collated_results:
                    await self._process_relay_ad(result, total_count)
                    
        except Exception as e:
            logger.error(f"Error extracting Relay data: {e}")

    async def _process_relay_ad(self, ad_data: Dict, total_count: int) -> None:
        """Process a single ad from Relay format"""
        try:
            processed_ad = self.processor.process_relay_ad(ad_data, total_count)
            if processed_ad:
                self.extracted_data.append(processed_ad)
        except Exception as e:
            logger.error(f"Error processing Relay ad: {e}")

    async def save_to_csv_async(self, output_file: str = 'output.csv') -> bool:
        """Save extracted data to CSV file asynchronously"""
        if not self.extracted_data:
            logger.warning("No data to save")
            return False
        
        try:
            loop = asyncio.get_event_loop()
            
            # Prepare CSV data in thread pool
            def prepare_csv_data():
                import io
                output = io.StringIO()
                fieldnames = self.extracted_data[0].keys()
                writer = csv.DictWriter(output, fieldnames=fieldnames)
                writer.writeheader()
                for row in self.extracted_data:
                    writer.writerow(row)
                return output.getvalue()
            
            csv_content = await loop.run_in_executor(self.executor, prepare_csv_data)
            
            # Write file asynchronously
            async with aiofiles.open(output_file, 'w', encoding='utf-8') as f:
                await f.write(csv_content)
            
            logger.info(f"Data saved to: {output_file}")
            return True
            
        except Exception as e:
            logger.error(f"Error saving to CSV: {e}")
            return False
    
    async def save_to_json_async(self, output_file: str = 'output.json', summary: Dict = None, page_url: str = '') -> bool:
        """Save extracted data to JSON file asynchronously with summary at top"""
        if not self.extracted_data:
            logger.warning("No data to save")
            return False
        
        try:
            loop = asyncio.get_event_loop()
            
            # Clean ads data - remove _ prefixed fields
            cleaned_ads = []
            for ad in self.extracted_data:
                cleaned_ad = {k: v for k, v in ad.items() if not k.startswith('_')}
                cleaned_ads.append(cleaned_ad)
            
            # Create structured output with summary at top
            if summary:
                output_data = {
                    'analysis_summary': summary,
                    'ads_data': cleaned_ads
                }
            else:
                output_data = cleaned_ads
            
            # Serialize JSON in thread pool
            json_content = await loop.run_in_executor(
                self.executor, 
                lambda: json.dumps(output_data, indent=2, ensure_ascii=False)
            )
            
            # Write file asynchronously
            async with aiofiles.open(output_file, 'w', encoding='utf-8') as f:
                await f.write(json_content)
            
            logger.info(f"Data saved to: {output_file}")
            return True
            
        except Exception as e:
            logger.error(f"Error saving to JSON: {e}")
            return False
    
    async def extract_with_pagination(self, initial_response_text: str, cookies: Dict = None, headers: Dict = None, page_id: str = None, doc_id: str = None) -> Optional[List[Dict[str, Any]]]:
        """Extract all ad data using pagination"""
        try:
            logger.info("Starting paginated data extraction")
            
            # Store doc_id for use in pagination
            if doc_id:
                self.doc_id = doc_id
            
            # Extract initial data
            await self.extract_data_from_response(initial_response_text)
            initial_count = len(self.extracted_data)
            logger.info(f"Initial extraction: {initial_count} ads")
            
            # Check if pagination is available
            cursor = await self._get_next_cursor(initial_response_text)
            if not cursor:
                logger.info("No pagination cursor found, returning initial data")
                return self.extracted_data
            
            # Continue pagination
            page_num = 1
            
            while cursor and page_num < MAX_PAGES:
                logger.info(f"Fetching page {page_num + 1} with cursor: {cursor[:50]}...")
                
                # Make GraphQL request for next page
                next_data = await self._fetch_next_page(cursor, cookies, headers, page_id)
                if not next_data:
                    break
                
                # Extract data from next page
                page_ads = await self._extract_from_graphql_response(next_data)
                if not page_ads:
                    break
                
                self.extracted_data.extend(page_ads)
                logger.info(f"Page {page_num + 1}: +{len(page_ads)} ads (total: {len(self.extracted_data)})")
                
                # Get next cursor
                cursor = self._get_cursor_from_graphql(next_data)
                if not cursor:
                    logger.info("No more pages available")
                    break
                
                page_num += 1
                
                # Small delay to be respectful
                await asyncio.sleep(PAGINATION_DELAY)
            
            logger.info(f"Pagination complete: {len(self.extracted_data)} total ads")
            return self.extracted_data
            
        except Exception as e:
            logger.error(f"Error in paginated extraction: {e}")
            return self.extracted_data if self.extracted_data else None

    async def _get_next_cursor(self, response_text: str) -> Optional[str]:
        """Extract the next page cursor from initial response"""
        try:
            loop = asyncio.get_event_loop()
            
            def extract_cursor():
                import json
                import re
                
                # Find all large JSON sections
                pattern = r'data-content-len="(\d{5,})"[^>]*>({.*?})</script>'
                matches = re.findall(pattern, response_text, re.DOTALL)
                
                for length, json_str in matches:
                    if 'search_results_connection' in json_str:
                        try:
                            data = json.loads(json_str)
                            
                            def find_page_info(obj):
                                if isinstance(obj, dict):
                                    if 'page_info' in obj:
                                        return obj['page_info']
                                    for value in obj.values():
                                        result = find_page_info(value)
                                        if result:
                                            return result
                                elif isinstance(obj, list):
                                    for item in obj:
                                        result = find_page_info(item)
                                        if result:
                                            return result
                                return None
                            
                            page_info = find_page_info(data)
                            if page_info and page_info.get('has_next_page'):
                                return page_info.get('end_cursor')
                                
                        except json.JSONDecodeError:
                            continue
                
                return None
            
            return await loop.run_in_executor(self.executor, extract_cursor)
            
        except Exception as e:
            logger.error(f"Error extracting cursor: {e}")
            return None

    async def _fetch_next_page(self, cursor: str, cookies: Dict, headers: Dict, page_id: str) -> Optional[Dict]:
        """Fetch next page using GraphQL API"""
        try:
            # Prepare GraphQL variables
            variables = {
                "activeStatus": "active",
                "adType": "ALL",
                "bylines": [],
                "collationToken": None,
                "contentLanguages": [],
                "countries": ["ALL"],
                "cursor": cursor,
                "excludedIDs": None,
                "first": 10,
                "isTargetedCountry": False,
                "location": None,
                "mediaType": "all",
                "multiCountryFilterMode": None,
                "pageIDs": [],
                "potentialReachInput": None,
                "publisherPlatforms": [],
                "queryString": "",
                "regions": None,
                "searchType": "page",
                "sessionID": "dd170b7d-6824-4f38-9065-0b5e2fd9ed2a",
                "sortData": None,
                "source": None,
                "startDate": None,
                "v": "eb7a56",
                "viewAllPageID": page_id
            }
            
            # Use dynamic doc_id if available, otherwise use fallback
            from ..config import FALLBACK_DOC_ID
            doc_id_to_use = self.doc_id if self.doc_id else FALLBACK_DOC_ID
            
            # Prepare request data
            data = {
                'server_timestamps': 'true',
                'variables': json.dumps(variables),
                'doc_id': doc_id_to_use
            }
            
            logger.debug(f"Using doc_id: {doc_id_to_use}")
            
            # Make request
            async with aiohttp.ClientSession() as session:
                async with session.post(
                    FACEBOOK_GRAPHQL_URL,
                    data=data,
                    headers=headers,
                    cookies=cookies
                ) as response:
                    if response.status == 200:
                        text = await response.text()
                        # Clean control characters
                        import re
                        text = re.sub(r'[\x00-\x1f\x7f-\x9f]', '', text)
                        return json.loads(text)
                    else:
                        logger.error(f"GraphQL request failed: {response.status}")
                        return None
                        
        except Exception as e:
            logger.error(f"Error fetching next page: {e}")
            return None

    async def _extract_from_graphql_response(self, graphql_data: Dict) -> List[Dict[str, Any]]:
        """Extract ads from GraphQL response"""
        try:
            search_results = graphql_data['data']['ad_library_main']['search_results_connection']
            edges = search_results.get('edges', [])
            total_count = search_results.get('count', 0)
            
            page_ads = []
            for edge in edges:
                node = edge.get('node', {})
                collated_results = node.get('collated_results', [])
                
                for result in collated_results:
                    processed_ad = self.processor.process_relay_ad(result, total_count)
                    if processed_ad:
                        page_ads.append(processed_ad)
            
            return page_ads
            
        except Exception as e:
            logger.error(f"Error extracting from GraphQL response: {e}")
            return []

    def _get_cursor_from_graphql(self, graphql_data: Dict) -> Optional[str]:
        """Extract cursor from GraphQL response"""
        try:
            search_results = graphql_data['data']['ad_library_main']['search_results_connection']
            page_info = search_results.get('page_info', {})
            
            if page_info.get('has_next_page'):
                return page_info.get('end_cursor')
            
            return None
            
        except Exception as e:
            logger.error(f"Error extracting cursor from GraphQL: {e}")
            return None
