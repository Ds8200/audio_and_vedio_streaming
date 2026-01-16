"""
Connection Manager
מנהל חיבורים - ניהול כל חיבורי ה-WebSocket והמשתמשים
"""

from typing import Dict, List, Optional
from fastapi import WebSocket
import asyncio

from ..models import User, WebSocketConnection
from ..utils import logger, short_id, generate_user_id


class ConnectionManager:
    """מנהל חיבורים מרכזי (Singleton)"""
    
    _instance: Optional['ConnectionManager'] = None
    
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
        
        # מיפוי user_id -> User
        self.users: Dict[str, User] = {}
        
        # מיפוי user_id -> WebSocketConnection
        self.connections: Dict[str, WebSocketConnection] = {}
        
        # מיפוי WebSocket -> user_id (לחיפוש מהיר)
        self.ws_to_user: Dict[WebSocket, str] = {}
        
        logger.info("ConnectionManager initialized")
    
    async def connect(self, websocket: WebSocket) -> WebSocketConnection:
        """חיבור WebSocket חדש
        
        Args:
            websocket: WebSocket connection
            
        Returns:
            WebSocketConnection: אובייקט החיבור
        """
        await websocket.accept()
        
        connection = WebSocketConnection(websocket=websocket)
        
        logger.info("New WebSocket connection established")
        
        return connection
    
    def authenticate_connection(
        self,
        connection: WebSocketConnection,
        user_id: str,
        username: str
    ):
        """אימות חיבור (רישום משתמש)
        
        Args:
            connection: WebSocketConnection
            user_id: מזהה משתמש
            username: שם משתמש
        """
        # אימות החיבור
        connection.authenticate(user_id, username)
        
        # יצירת/עדכון User
        if user_id in self.users:
            user = self.users[user_id]
            user.username = username  # עדכון שם אם השתנה
            user.update_last_seen()
            logger.info(f"User reconnected: {username}", user_id=short_id(user_id))
        else:
            user = User(user_id=user_id, username=username)
            self.users[user_id] = user
            logger.info(f"New user registered: {username}", user_id=short_id(user_id))
        
        # שמירת החיבור
        self.connections[user_id] = connection
        self.ws_to_user[connection.websocket] = user_id
        
        logger.debug(f"Total active connections: {len(self.connections)}")
    
    def disconnect(self, websocket: WebSocket):
        """ניתוק משתמש
        
        Args:
            websocket: WebSocket שהתנתק
        """
        # חיפוש user_id
        user_id = self.ws_to_user.get(websocket)
        
        if not user_id:
            logger.warning("Disconnect called for unknown WebSocket")
            return
        
        user = self.users.get(user_id)
        username = user.username if user else "Unknown"
        
        # ניקוי
        if user_id in self.connections:
            del self.connections[user_id]
        
        if websocket in self.ws_to_user:
            del self.ws_to_user[websocket]
        
        if user_id in self.users:
            del self.users[user_id]
        
        logger.info(
            f"User disconnected: {username}",
            user_id=short_id(user_id),
            remaining=len(self.connections)
        )
    
    async def send_to_user(
        self,
        user_id: str,
        message: dict
    ) -> bool:
        """שליחת הודעה למשתמש ספציפי
        
        Args:
            user_id: מזהה משתמש
            message: ההודעה (dict)
            
        Returns:
            bool: האם ההודעה נשלחה בהצלחה
        """
        connection = self.connections.get(user_id)
        
        if not connection:
            logger.debug(f"User not connected: {short_id(user_id)}")
            return False
        
        try:
            await connection.websocket.send_json(message)
            return True
        except Exception as e:
            logger.error(f"Failed to send message to user", user_id=short_id(user_id), error=str(e))
            return False
    
    async def broadcast(
        self,
        message: dict,
        exclude_user_id: Optional[str] = None
    ):
        """שידור הודעה לכל המשתמשים
        
        Args:
            message: ההודעה (dict)
            exclude_user_id: מזהה משתמש לא לשלוח אליו
        """
        tasks = []
        
        for user_id, connection in self.connections.items():
            # דילוג על משתמש מסוים
            if exclude_user_id and user_id == exclude_user_id:
                continue
            
            tasks.append(self.send_to_user(user_id, message))
        
        if tasks:
            await asyncio.gather(*tasks, return_exceptions=True)
            logger.debug(f"Broadcast to {len(tasks)} users")
    
    def get_user(self, user_id: str) -> Optional[User]:
        """קבלת משתמש לפי ID
        
        Args:
            user_id: מזהה משתמש
            
        Returns:
            Optional[User]: המשתמש או None
        """
        return self.users.get(user_id)
    
    def get_user_by_websocket(self, websocket: WebSocket) -> Optional[User]:
        """קבלת משתמש לפי WebSocket
        
        Args:
            websocket: WebSocket connection
            
        Returns:
            Optional[User]: המשתמש או None
        """
        user_id = self.ws_to_user.get(websocket)
        if user_id:
            return self.users.get(user_id)
        return None
    
    def get_all_users(self) -> List[User]:
        """קבלת כל המשתמשים
        
        Returns:
            List[User]: רשימת משתמשים
        """
        return list(self.users.values())
    
    def get_users_list(self) -> List[dict]:
        """קבלת רשימת משתמשים (dict format)
        
        Returns:
            List[dict]: רשימת משתמשים בפורמט dict
        """
        return [user.to_dict() for user in self.users.values()]
    
    def is_user_connected(self, user_id: str) -> bool:
        """בדיקה האם משתמש מחובר
        
        Args:
            user_id: מזהה משתמש
            
        Returns:
            bool: True אם מחובר
        """
        return user_id in self.connections
    
    def get_connection_count(self) -> int:
        """קבלת מספר חיבורים פעילים
        
        Returns:
            int: מספר החיבורים
        """
        return len(self.connections)
    
    async def cleanup_stale_connections(self, timeout_seconds: int = 60):
        """ניקוי חיבורים ישנים (שלא שלחו ping)
        
        Args:
            timeout_seconds: זמן timeout בשניות
        """
        stale_user_ids = []
        
        for user_id, connection in self.connections.items():
            if connection.is_stale(timeout_seconds):
                stale_user_ids.append(user_id)
        
        for user_id in stale_user_ids:
            connection = self.connections[user_id]
            username = self.users.get(user_id).username if user_id in self.users else "Unknown"
            
            logger.warning(f"Cleaning up stale connection: {username}", user_id=short_id(user_id))
            
            try:
                await connection.websocket.close()
            except Exception:
                pass
            
            self.disconnect(connection.websocket)
        
        if stale_user_ids:
            logger.info(f"Cleaned up {len(stale_user_ids)} stale connections")


# יצירת instance גלובלי
connection_manager = ConnectionManager()
