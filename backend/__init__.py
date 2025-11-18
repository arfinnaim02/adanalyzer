"""
Facebook Ad Library Extractor - Backend Package
Modular, professional codebase for Facebook ad extraction and analysis
"""

from .analyzer import AsyncFacebookAdAnalyzer
from .config import TARGET_URL, SEARCH_PARAMS, HEADERS
from .extractors import (
    get_doc_id_from_facebook,
    get_page_id_from_url,
    AsyncFacebookAdExtractor,
    AdProcessor
)
from .utils import get_logger

__version__ = "2.0.0"
__all__ = [
    'AsyncFacebookAdAnalyzer',
    'AsyncFacebookAdExtractor',
    'AdProcessor',
    'get_doc_id_from_facebook',
    'get_page_id_from_url',
    'get_logger',
    'TARGET_URL',
    'SEARCH_PARAMS',
    'HEADERS',
]
