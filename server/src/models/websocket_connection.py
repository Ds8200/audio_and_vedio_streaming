"""
WebSocket Connection Model
מודל חיבור WebSocket
"""

from dataclasses import dataclass, field
from datetime import datetime
from fastapi import WebSocket
from typing import Optional


@dataclass
class WebSocketConnection:
    """חיבור WebSocket"""
    websocket: WebSocket
    user_id: Optional[str] = None
    username: Optional[str] = None
    connected_at: datetime = field(default_factory=datetime.now)
    last_ping: datetime = field(default_factory=datetime.now)
    is_authenticated: bool = False
    
    def authenticate(self, user_id: str, username: str):
        """אימות המשתמש"""
        self.user_id = user_id
        self.username = username
        self.is_authenticated = True
    
    def update_ping(self):
        """עדכון זמן ping אחרון"""
        self.last_ping = datetime.now()
    
    def is_stale(self, timeout_seconds: int = 60) -> bool:
        """בדיקה אם החיבור ישן מדי (לא קיבלנו ping)"""
        time_since_ping = (datetime.now() - self.last_ping).total_seconds()
        return time_since_ping > timeout_seconds
