"""
Dynamic doc_id fetcher from Facebook JavaScript files
"""

import re
import asyncio
import time
from typing import Optional
from ..config import FALLBACK_DOC_ID
from ..utils.logger import get_logger

logger = get_logger(__name__)

# Cache for doc_id to avoid repeated fetching
_doc_id_cache = {'value': None, 'timestamp': 0}
_CACHE_TTL = 3600  # Cache for 1 hour


async def get_doc_id_from_facebook(session) -> Optional[str]:
    """
    Dynamically fetch the doc_id for AdLibrarySearchPaginationQuery from Facebook's JavaScript files
    
    Args:
        session: Active aiohttp ClientSession
        
    Returns:
        doc_id string or None if not found
    """
    # Check cache first
    current_time = time.time()
    if _doc_id_cache['value'] and (current_time - _doc_id_cache['timestamp']) < _CACHE_TTL:
        logger.info(f"Using cached doc_id: {_doc_id_cache['value']}")
        return _doc_id_cache['value']
    
    try:
        logger.info("Fetching dynamic doc_id from Facebook...")
        
        # First, fetch the main ad library page to get the JavaScript file references
        async with session.get('https://www.facebook.com/ads/library/') as response:
            if response.status != 200:
                logger.error(f"Failed to fetch ad library page: {response.status}")
                return None
            
            html_content = await response.text()
            
            # Find all JavaScript file URLs
            js_pattern = r'src="(https://static\.xx\.fbcdn\.net/[^"]+\.js[^"]*)"'
            js_urls = re.findall(js_pattern, html_content)
            
            logger.info(f"Found {len(js_urls)} JavaScript files to search")
            
            # Search pattern for the doc_id
            doc_id_pattern = r'__d\("AdLibrarySearchPaginationQuery_facebookRelayOperation"[^}]+exports="(\d+)"'
            
            # Search through JavaScript files
            for js_url in js_urls[:50]:  # Limit to first 50 files for performance
                try:
                    async with session.get(js_url) as js_response:
                        if js_response.status == 200:
                            js_content = await js_response.text()
                            
                            # Search for the doc_id
                            match = re.search(doc_id_pattern, js_content)
                            if match:
                                doc_id = match.group(1)
                                logger.info(f"Found doc_id: {doc_id}")
                                # Cache the doc_id
                                _doc_id_cache['value'] = doc_id
                                _doc_id_cache['timestamp'] = time.time()
                                return doc_id
                                
                except Exception as e:
                    # Continue searching other files if one fails
                    continue
            
            logger.warning("Could not find doc_id in JavaScript files, using fallback")
            return FALLBACK_DOC_ID
            
    except Exception as e:
        logger.error(f"Error fetching doc_id: {e}")
        return FALLBACK_DOC_ID
