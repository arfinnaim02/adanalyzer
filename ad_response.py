"""
Facebook Ad Library Data Extractor - Modular Version
Main entry point that uses backend modules
"""

import asyncio
from backend.config import TARGET_URL, SEARCH_PARAMS
from backend.analyzer import AsyncFacebookAdAnalyzer
from backend.utils.logger import get_logger

logger = get_logger(__name__)

async def main_async():
    """Async main function optimized for performance"""
    logger.info("Facebook Ad Library Data Extractor - Async Optimized Version")
    logger.info("=" * 60)
    
    analyzer = AsyncFacebookAdAnalyzer()
    result = await analyzer.analyze_competitor(TARGET_URL, SEARCH_PARAMS)
    
    if result['success']:
        logger.info("EXTRACTION COMPLETED SUCCESSFULLY!")
        logger.info(f"Total ads extracted: {result['total_ads']}")
        logger.info(f"Execution time: {result['execution_time']:.2f} seconds")
        logger.info("Analysis Summary:")
        for key, value in result['analysis_summary'].items():
            logger.info(f"  {key}: {value}")
    else:
        logger.error(f"Extraction failed: {result['error']}")

def main():
    """Sync wrapper for async main function"""
    asyncio.run(main_async())

if __name__ == "__main__":
    main()