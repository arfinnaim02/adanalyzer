"""
Facebook page ID extractor
"""

import re
import aiohttp
from typing import Optional

from ..config import HEADERS
from ..utils.logger import get_logger

logger = get_logger(__name__)


async def get_page_id_from_url(session: aiohttp.ClientSession, page_url: str) -> Optional[str]:
    """
    Extract Facebook page ID from page URL asynchronously
    
    Args:
        session: Active aiohttp ClientSession
        page_url: Facebook page URL
        
    Returns:
        Page ID string or None if not found
    """
    try:
        logger.info(f"Fetching page ID from: {page_url}")
        
        async with session.get(page_url, headers=HEADERS) as response:
            if response.status == 200:
                text = await response.text()
                
                # Look for associated_page_id in the response
                page_id_match = re.search(r'"associated_page_id":"(\d+)"', text)
                if page_id_match:
                    page_id = page_id_match.group(1)
                    logger.info(f"Found page ID: {page_id}")
                    return page_id
                
                # Alternative pattern - look for page_id
                page_id_match = re.search(r'"page_id":"(\d+)"', text)
                if page_id_match:
                    page_id = page_id_match.group(1)
                    logger.info(f"Found page ID (alternative): {page_id}")
                    return page_id
                
                # Another pattern - look for pageID
                page_id_match = re.search(r'"pageID":"(\d+)"', text)
                if page_id_match:
                    page_id = page_id_match.group(1)
                    logger.info(f"Found page ID (pageID): {page_id}")
                    return page_id
                
                logger.warning("Could not find page ID in the response")
                return None
            else:
                logger.error(f"Failed to fetch page: {response.status}")
                return None
                
    except Exception as e:
        logger.error(f"Error fetching page ID: {e}")
        return None
