"""
Configuration module for Facebook Ad Library Extractor
Contains all constants, headers, and default parameters
"""

# ============================================================================
# USER CONFIGURATION - MODIFY THESE SETTINGS
# ============================================================================

# Target Facebook page URL
TARGET_URL = "https://www.facebook.com/liveshopping24"

# Search parameters (modify as needed)
SEARCH_PARAMS = {
    'active_status': 'active',  # 'active', 'inactive', 'all'
    'ad_type': 'all',          # 'all', 'political_and_issue_ads'
    'country': 'ALL',           # Country code (BD for Bangladesh)
    'is_targeted_country': 'false',
    'media_type': 'all',       # 'all', 'image', 'video', 'meme'
    'search_type': 'page',     # Don't change this
}

# Request headers
HEADERS = {
    'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
    'accept-language': 'en-US,en;q=0.9,bn;q=0.8',
    'cache-control': 'max-age=0',
    'dpr': '1',
    'priority': 'u=0, i',
    'referer': 'https://www.facebook.com/ads/library/',
    'sec-ch-prefers-color-scheme': 'light',
    'sec-ch-ua': '"Google Chrome";v="141", "Not?A_Brand";v="8", "Chromium";v="141"',
    'sec-ch-ua-full-version-list': '"Google Chrome";v="141.0.7390.123", "Not?A_Brand";v="8.0.0.0", "Chromium";v="141.0.7390.123"',
    'sec-ch-ua-mobile': '?0',
    'sec-ch-ua-model': '""',
    'sec-ch-ua-platform': '"Windows"',
    'sec-ch-ua-platform-version': '"19.0.0"',
    'sec-fetch-dest': 'document',
    'sec-fetch-mode': 'navigate',
    'sec-fetch-site': 'same-origin',
    'sec-fetch-user': '?1',
    'upgrade-insecure-requests': '1',
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
    'viewport-width': '516',
}

# GraphQL request headers
GRAPHQL_HEADERS = {
    'accept': '*/*',
    'accept-language': 'en-US,en;q=0.9,bn;q=0.8',
    'content-type': 'application/x-www-form-urlencoded',
    'origin': 'https://www.facebook.com',
    'priority': 'u=1, i',
    'sec-ch-prefers-color-scheme': 'light',
    'sec-ch-ua': '"Google Chrome";v="141", "Not?A_Brand";v="8", "Chromium";v="141"',
    'sec-ch-ua-full-version-list': '"Google Chrome";v="141.0.7390.123", "Not?A_Brand";v="8.0.0.0", "Chromium";v="141.0.7390.123"',
    'sec-ch-ua-mobile': '?0',
    'sec-ch-ua-model': '""',
    'sec-ch-ua-platform': '"Windows"',
    'sec-ch-ua-platform-version': '"19.0.0"',
    'sec-fetch-dest': 'empty',
    'sec-fetch-mode': 'cors',
    'sec-fetch-site': 'same-origin',
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
    'x-fb-friendly-name': 'AdLibrarySearchPaginationQuery',
}

# API endpoints
FACEBOOK_AD_LIBRARY_URL = 'https://www.facebook.com/ads/library/'
FACEBOOK_GRAPHQL_URL = 'https://www.facebook.com/api/graphql/'

# Fallback doc_id (in case dynamic fetching fails)
FALLBACK_DOC_ID = "25593754380216290"

# Pagination settings
MAX_PAGES = 20  # Safety limit for pagination
PAGINATION_DELAY = 0.5  # Delay between page requests (seconds) - balanced for stability

# Retry settings
MAX_RETRIES = 3
RETRY_DELAYS = [3, 6, 12]  # Exponential backoff delays in seconds
