"""
User Model
מודל משתמש
"""

from dataclasses import dataclass, field
from datetime import datetime
from typing import Optional


@dataclass
class User:
    """משתמש במערכת"""
    user_id: str
    username: str
    connected_at: datetime = field(default_factory=datetime.now)
    last_seen: datetime = field(default_factory=datetime.now)
    
    def to_dict(self) -> dict:
        """המרה ל-dictionary"""
        return {
            "user_id": self.user_id,
            "username": self.username
        }
    
    def update_last_seen(self):
        """עדכון זמן נראה לאחרונה"""
        self.last_seen = datetime.now()
