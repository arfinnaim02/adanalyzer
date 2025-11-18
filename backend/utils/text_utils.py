"""
Text processing utilities for Facebook Ad Library Extractor
"""

import re
from datetime import datetime
from typing import Optional


def clean_text(text: str) -> str:
    """
    Clean and decode text, preserving Unicode characters
    
    Args:
        text: Raw text to clean
        
    Returns:
        Cleaned text
    """
    if not text:
        return ''
    
    try:
        text = text.encode('utf-8').decode('unicode_escape')
    except:
        pass
    
    text = text.replace('\n', ' ')
    text = re.sub(r'\s+', ' ', text).strip()
    
    try:
        text = text.encode('utf-8', errors='ignore').decode('utf-8')
    except:
        pass
    
    return text


def clean_url(url: str) -> str:
    """
    Clean URL by removing escape characters
    
    Args:
        url: Raw URL string
        
    Returns:
        Cleaned URL
    """
    if not url:
        return ''
    
    url = url.replace('\\/', '/')
    return url


def format_timestamp(timestamp: Optional[int]) -> str:
    """
    Convert Unix timestamp to readable date format
    
    Args:
        timestamp: Unix timestamp
        
    Returns:
        Formatted date string (DD MMM YYYY)
    """
    if timestamp:
        try:
            return datetime.fromtimestamp(timestamp).strftime('%d %b %Y')
        except:
            return str(timestamp)
    return ''


def calculate_active_time(start_date: Optional[int], end_date: Optional[int], 
                         total_active_seconds: Optional[int] = None) -> str:
    """
    Calculate total active time for an ad
    
    Args:
        start_date: Start timestamp
        end_date: End timestamp
        total_active_seconds: Pre-calculated active time in seconds
        
    Returns:
        Formatted active time string
    """
    if total_active_seconds:
        try:
            total_hours = total_active_seconds // 3600
            days = total_hours // 24
            hours = total_hours % 24
            
            if days > 0:
                return f"{days} days, {hours} hrs"
            else:
                return f"{total_hours} hrs"
        except:
            pass
    
    if start_date and end_date:
        try:
            start = datetime.fromtimestamp(start_date)
            end = datetime.fromtimestamp(end_date)
            duration = end - start
            
            total_hours = int(duration.total_seconds() // 3600)
            days = duration.days
            hours = duration.seconds // 3600
            
            if days > 0:
                return f"{days} days, {hours} hrs"
            else:
                return f"{total_hours} hrs"
        except:
            return ''
    return ''
