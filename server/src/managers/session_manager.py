"""
Session Manager
ניהול sessions של משתמשים (reconnection)
"""

from typing import Dict, Optional
from datetime import datetime, timedelta

from ..utils import logger, short_id


class SessionManager:
    """מנהל sessions (Singleton)"""
    
    _instance: Optional['SessionManager'] = None
    
    def __new__(cls):
        """Singleton pattern"""
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance
    
    def __init__(self):
        """אתחול"""
        if hasattr(self, '_initialized'):
            return
        
        self._initialized = True
        
        # מיפוי user_id -> last_seen timestamp
        self.sessions: Dict[str, datetime] = {}
        
        # זמן שבו session נשאר תקף (24 שעות)
        self.session_ttl = timedelta(hours=24)
        
        logger.info("SessionManager initialized")
    
    def create_session(self, user_id: str):
        """יצירת session חדש
        
        Args:
            user_id: מזהה משתמש
        """
        self.sessions[user_id] = datetime.now()
        logger.debug(f"Session created", user_id=short_id(user_id))
    
    def update_session(self, user_id: str):
        """עדכון session קיים
        
        Args:
            user_id: מזהה משתמש
        """
        if user_id in self.sessions:
            self.sessions[user_id] = datetime.now()
            logger.debug(f"Session updated", user_id=short_id(user_id))
    
    def is_session_valid(self, user_id: str) -> bool:
        """בדיקה אם session תקף
        
        Args:
            user_id: מזהה משתמש
            
        Returns:
            bool: True אם Session תקף
        """
        if user_id not in self.sessions:
            return False
        
        last_seen = self.sessions[user_id]
        age = datetime.now() - last_seen
        
        is_valid = age < self.session_ttl
        
        if not is_valid:
            logger.debug(f"Session expired", user_id=short_id(user_id), age=str(age))
            self.remove_session(user_id)
        
        return is_valid
    
    def remove_session(self, user_id: str):
        """הסרת session
        
        Args:
            user_id: מזהה משתמש
        """
        if user_id in self.sessions:
            del self.sessions[user_id]
            logger.debug(f"Session removed", user_id=short_id(user_id))
    
    def get_session_age(self, user_id: str) -> Optional[timedelta]:
        """קבלת גיל session
        
        Args:
            user_id: מזהה משתמש
            
        Returns:
            Optional[timedelta]: גיל ה-session או None
        """
        if user_id not in self.sessions:
            return None
        
        return datetime.now() - self.sessions[user_id]
    
    def cleanup_expired_sessions(self):
        """ניקוי sessions שפג תוקפם"""
        expired = []
        
        for user_id, last_seen in self.sessions.items():
            age = datetime.now() - last_seen
            if age >= self.session_ttl:
                expired.append(user_id)
        
        for user_id in expired:
            self.remove_session(user_id)
        
        if expired:
            logger.info(f"Cleaned up {len(expired)} expired sessions")
    
    def get_active_sessions_count(self) -> int:
        """קבלת מספר sessions פעילים
        
        Returns:
            int: מספר Sessions
        """
        return len(self.sessions)


# יצירת instance גלובלי
session_manager = SessionManager()
