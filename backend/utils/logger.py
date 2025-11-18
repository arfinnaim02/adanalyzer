"""
Logging configuration for Facebook Ad Library Extractor
"""

import logging

def get_logger(name: str = __name__) -> logging.Logger:
    """
    Get or create a logger with standard configuration
    
    Args:
        name: Logger name (usually __name__)
        
    Returns:
        Configured logger instance
    """
    logger = logging.getLogger(name)
    
    # Only configure if not already configured
    if not logger.handlers:
        logging.basicConfig(
            level=logging.INFO,
            format='%(asctime)s - %(levelname)s - %(message)s'
        )
    
    return logger
