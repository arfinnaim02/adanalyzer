"""
URL and data parsing utilities for Facebook Ad Library Extractor
"""

import re
from typing import List


def parse_platforms(platforms_str: str) -> str:
    """
    Parse platform list from string
    
    Args:
        platforms_str: Raw platform string from API
        
    Returns:
        Comma-separated platform names
    """
    if not platforms_str:
        return ''
    
    platforms = re.findall(r'"([^"]+)"', platforms_str)
    clean_platforms = []
    for platform in platforms:
        if platform.upper() == 'FACEBOOK':
            clean_platforms.append('facebook')
        elif platform.upper() == 'INSTAGRAM':
            clean_platforms.append('instagram')
        elif platform.upper() == 'AUDIENCE_NETWORK':
            clean_platforms.append('audience_network')
        elif platform.upper() == 'MESSENGER':
            clean_platforms.append('messenger')
        elif platform.upper() == 'THREADS':
            clean_platforms.append('threads')
        else:
            clean_platforms.append(platform.lower())
    
    return ', '.join(clean_platforms)


def parse_categories(categories_str: str) -> str:
    """
    Parse categories list from string
    
    Args:
        categories_str: Raw categories string from API
        
    Returns:
        Comma-separated category names
    """
    if not categories_str:
        return ''
    
    categories = re.findall(r'"([^"]+)"', categories_str)
    return ', '.join(categories)


def determine_ad_type(display_format: str, has_video: bool) -> str:
    """
    Determine ad type based on display format and video presence
    
    Args:
        display_format: Display format from API
        has_video: Whether ad has video content
        
    Returns:
        Ad type string
    """
    if has_video or display_format.upper() == 'VIDEO':
        return 'video'
    elif display_format:
        return display_format.lower()
    else:
        return 'image/photo'
