"""
Ad data processor for Facebook Relay format
"""

from typing import Dict, Any, Optional

from ..utils.logger import get_logger
from ..utils.text_utils import format_timestamp, calculate_active_time, clean_url

logger = get_logger(__name__)


class AdProcessor:
    """Processes individual ad data from Facebook Relay format"""
    
    @staticmethod
    def process_relay_ad(ad_data: Dict, total_count: int) -> Optional[Dict[str, Any]]:
        """
        Process a single ad from Relay format
        
        Args:
            ad_data: Raw ad data from Facebook API
            total_count: Total count of ads
            
        Returns:
            Processed ad dictionary or None if processing fails
        """
        try:
            snapshot = ad_data.get('snapshot', {})
            
            # Skip if snapshot is None or empty
            if not snapshot:
                logger.warning(f"Skipping ad with missing snapshot: {ad_data.get('ad_archive_id', 'unknown')}")
                return None
            
            # Extract start and end dates
            start_date = ad_data.get('start_date')
            end_date = ad_data.get('end_date')
            
            # Convert timestamps
            start_timestamp = None
            end_timestamp = None
            
            if start_date:
                try:
                    start_timestamp = int(start_date)
                except (ValueError, TypeError):
                    pass
            
            if end_date:
                try:
                    end_timestamp = int(end_date)
                except (ValueError, TypeError):
                    pass
            
            # Extract video URLs
            videos = snapshot.get('videos', [])
            video_url = ''
            video_preview_url = ''
            
            if videos:
                video_url = videos[0].get('video_hd_url', '')
                video_preview_url = videos[0].get('video_preview_image_url', '')
            
            # Extract images
            images = snapshot.get('images', [])
            image_url = ''
            if images:
                image_url = images[0].get('original_image_url', '')
            
            # Determine ad type
            ad_type = 'video' if videos else 'image/photo'
            
            # Extract platforms - use publisher_platform from ad_data (not snapshot)
            platforms_list = ad_data.get('publisher_platform', [])
            platforms = ', '.join([p.lower() for p in platforms_list]) if platforms_list else ''
            
            # Get total_active_time from ad_data directly
            total_active_time_seconds = ad_data.get('total_active_time', 0)
            
            # Format active time
            if total_active_time_seconds:
                days = total_active_time_seconds // 86400
                hours = (total_active_time_seconds % 86400) // 3600
                if days > 0:
                    active_time_str = f"{days} days, {hours} hrs"
                else:
                    active_time_str = f"{hours} hrs"
            else:
                active_time_str = calculate_active_time(start_timestamp, end_timestamp, None)
            
            # Extract body text with proper Unicode support and remove \n
            body_data = snapshot.get('body', {})
            ad_copy_text = body_data.get('text', '') if isinstance(body_data, dict) else ''
            
            # Check if this is a DCO (Dynamic Creative Optimization) ad with template variables
            if ad_copy_text and ('{{product.' in ad_copy_text or '{{' in ad_copy_text):
                # Try to get actual content from cards array
                cards = snapshot.get('cards', [])
                if cards and len(cards) > 0:
                    first_card = cards[0]
                    card_body = first_card.get('body', '')
                    if card_body:
                        ad_copy_text = card_body
            
            ad_copy_text = (ad_copy_text or '').replace('\\n', ' ').replace('\n', ' ')  # Remove newlines, handle None
            
            # Clean title text
            title_text = (snapshot.get('title', '') or '').replace('\\n', ' ').replace('\n', ' ')
            
            # Check if title has template variables
            if title_text and ('{{product.' in title_text or '{{' in title_text):
                cards = snapshot.get('cards', [])
                if cards and len(cards) > 0:
                    first_card = cards[0]
                    card_title = first_card.get('title', '')
                    if card_title:
                        title_text = card_title.replace('\\n', ' ').replace('\n', ' ')
            
            processed_ad = {
                'library_id': ad_data.get('ad_archive_id', ''),
                'started_running': format_timestamp(start_timestamp),
                'total_active_time': active_time_str,
                'platforms': platforms,
                'ad_copy': ad_copy_text,
                'title': title_text,
                'cta': snapshot.get('cta_text', ''),
                'ad_type': ad_type,
                'is_active': ad_data.get('is_active', True),
                'is_reshared': bool(snapshot.get('root_reshared_post')),
                'has_user_reported': ad_data.get('has_user_reported', False),
                'video_url': clean_url(video_url),
                'video_preview_url': clean_url(video_preview_url),
                # Store metadata for summary generation (with _ prefix)
                '_page_name': snapshot.get('page_name', ''),
                '_page_categories': ', '.join(snapshot.get('page_categories', [])),
                '_page_profile_picture_url': clean_url(snapshot.get('page_profile_picture_url', '')),
                '_page_id': snapshot.get('page_id', ''),
                '_page_like_count': snapshot.get('page_like_count', 0),
            }
            
            return processed_ad
            
        except Exception as e:
            logger.error(f"Error processing Relay ad: {e}")
            return None
