"""
Message Handler
טיפול בהודעות מהקליינט
"""

from typing import Optional
from fastapi import WebSocket

from ..enums import MessageTypes
from ..models import Message
from ..managers import connection_manager, session_manager
from ..utils import logger, short_id, validate_username, generate_user_id
from .signaling_handler import signaling_handler


class MessageHandler:
    """מטפל בהודעות (Singleton)"""
    
    _instance: Optional['MessageHandler'] = None
    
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
        logger.info("MessageHandler initialized")
    
    async def handle_message(self, websocket: WebSocket, message_data: dict):
        """טיפול בהודעה שהתקבלה
        
        Args:
            websocket: WebSocket שממנו התקבלה ההודעה
            message_data: נתוני ההודעה
        """
        try:
            # המרה ל-Message object
            message = Message.from_dict(message_data)
            
            # קבלת משתמש
            user = connection_manager.get_user_by_websocket(websocket)
            
            # הוספת from_user_id אם זה משתמש מאומת
            if user:
                message.from_user_id = user.user_id
            
            logger.debug(
                f"Message received: {message.type}",
                from_user=user.username if user else "unauthenticated"
            )
            
            # routing לפי סוג ההודעה
            await self._route_message(websocket, message, user)
            
        except Exception as e:
            logger.error(f"Error handling message", error=str(e))
            await self._send_error(websocket, str(e))
    
    async def _route_message(self, websocket: WebSocket, message: Message, user):
        """routing ההודעה למטפל המתאים
        
        Args:
            websocket: WebSocket
            message: Message object
            user: User object או None
        """
        handler_map = {
            MessageTypes.JOIN: self._handle_join,
            MessageTypes.RECONNECT: self._handle_reconnect,
            MessageTypes.PING: self._handle_ping,
            MessageTypes.OFFER: signaling_handler.handle_offer,
            MessageTypes.ANSWER: signaling_handler.handle_answer,
            MessageTypes.ICE_CANDIDATE: signaling_handler.handle_ice_candidate,
        }
        
        handler = handler_map.get(message.type)
        
        if handler:
            await handler(websocket, message, user)
        else:
            logger.warning(f"Unknown message type: {message.type}")
    
    async def _handle_join(self, websocket: WebSocket, message: Message, user):
        """טיפול ב-JOIN
        
        Args:
            websocket: WebSocket
            message: Message
            user: User (צריך להיות None כי המשתמש עוד לא מאומת)
        """
        username = message.data.get("username")
        
        # ולידציה
        is_valid, error = validate_username(username)
        if not is_valid:
            await self._send_error(websocket, error)
            return
        
        # יצירת user_id חדש
        user_id = generate_user_id()
        
        # קבלת החיבור הזמני
        temp_id = connection_manager.ws_to_user.get(websocket)
        
        if not temp_id or temp_id not in connection_manager.connections:
            logger.error("No connection found for websocket in join")
            return
        
        connection = connection_manager.connections[temp_id]
        
        # הסרת החיבור הזמני
        del connection_manager.connections[temp_id]
        del connection_manager.ws_to_user[websocket]
        
        # אימות החיבור עם user_id אמיתי
        connection_manager.authenticate_connection(connection, user_id, username)
        
        # יצירת session
        session_manager.create_session(user_id)
        
        logger.info(f"User joined: {username}", user_id=short_id(user_id))
        
        # שליחת user_joined למשתמש עצמו
        logger.debug(f"📤 Sending USER_JOINED to {username} (himself)", 
                    user_id=short_id(user_id), username=username)
        await connection_manager.send_to_user(user_id, {
            "type": MessageTypes.USER_JOINED,
            "data": {
                "user_id": user_id,
                "username": username
            }
        })
        
        # שליחת user_list לכולם (כולל המשתמש החדש)
        logger.debug(f"📋 Broadcasting USER_LIST to everyone (including {username})")
        await self._broadcast_user_list()
        
        # הודעה לכל האחרים על משתמש חדש
        logger.debug(f"📢 Broadcasting USER_JOINED to all others (excluding {username})", 
                    user_id=short_id(user_id))
        await connection_manager.broadcast(
            {
                "type": MessageTypes.USER_JOINED,
                "data": {
                    "user_id": user_id,
                    "username": username
                }
            },
            exclude_user_id=user_id
        )
    
    async def _handle_reconnect(self, websocket: WebSocket, message: Message, user):
        """טיפול ב-RECONNECT
        
        Args:
            websocket: WebSocket
            message: Message
            user: User
        """
        user_id = message.data.get("user_id")
        username = message.data.get("username")
        
        # בדיקה אם session תקף
        if not session_manager.is_session_valid(user_id):
            await self._send_error(websocket, "Session expired. Please join again.")
            return
        
        # קבלת החיבור הזמני
        temp_id = connection_manager.ws_to_user.get(websocket)
        
        if not temp_id or temp_id not in connection_manager.connections:
            logger.error("No connection found for websocket in reconnect")
            return
        
        connection = connection_manager.connections[temp_id]
        
        # הסרת החיבור הזמני
        del connection_manager.connections[temp_id]
        del connection_manager.ws_to_user[websocket]
        
        # אימות החיבור עם user_id אמיתי
        connection_manager.authenticate_connection(connection, user_id, username)
        
        # עדכון session
        session_manager.update_session(user_id)
        
        logger.info(f"User reconnected: {username}", user_id=short_id(user_id))
        
        # שליחת user_joined למשתמש
        await connection_manager.send_to_user(user_id, {
            "type": MessageTypes.USER_JOINED,
            "data": {
                "user_id": user_id,
                "username": username
            }
        })
        
        # שליחת user_list לכולם
        await self._broadcast_user_list()
    
    async def _handle_ping(self, websocket: WebSocket, message: Message, user):
        """טיפול ב-PING
        
        Args:
            websocket: WebSocket
            message: Message
            user: User
        """
        if not user:
            return
        
        # עדכון last_ping בחיבור
        connection = connection_manager.connections.get(user.user_id)
        if connection:
            connection.update_ping()
        
        # עדכון session
        session_manager.update_session(user.user_id)
        
        # שליחת PONG
        await connection_manager.send_to_user(user.user_id, {
            "type": MessageTypes.PONG,
            "data": {}
        })
    
    async def _broadcast_user_list(self):
        """שידור רשימת משתמשים לכולם"""
        users_list = connection_manager.get_users_list()
        
        logger.debug(f"📋 Broadcasting USER_LIST", extra={
            "count": len(users_list),
            "users": [{"id": short_id(u["user_id"]), "name": u["username"]} for u in users_list]
        })
        
        await connection_manager.broadcast({
            "type": MessageTypes.USER_LIST,
            "data": {
                "users": users_list
            }
        })
        
        logger.debug(f"✅ Broadcasted user list: {len(users_list)} users")
    
    async def handle_disconnect(self, websocket: WebSocket):
        """טיפול בניתוק
        
        Args:
            websocket: WebSocket שהתנתק
        """
        user = connection_manager.get_user_by_websocket(websocket)
        
        if not user:
            logger.debug("Disconnect from unauthenticated user")
            connection_manager.disconnect(websocket)
            return
        
        user_id = user.user_id
        username = user.username
        
        logger.info(f"User disconnecting: {username}", user_id=short_id(user_id))
        
        # ניתוק
        connection_manager.disconnect(websocket)
        
        # הודעה לכולם
        await connection_manager.broadcast({
            "type": MessageTypes.USER_LEFT,
            "data": {
                "user_id": user_id,
                "username": username
            }
        })
        
        # עדכון user_list
        await self._broadcast_user_list()
    
    async def _send_error(self, websocket: WebSocket, error_message: str):
        """שליחת הודעת שגיאה
        
        Args:
            websocket: WebSocket
            error_message: הודעת השגיאה
        """
        try:
            await websocket.send_json({
                "type": MessageTypes.ERROR,
                "data": {
                    "message": error_message
                }
            })
        except Exception as e:
            logger.error(f"Failed to send error message", error=str(e))


# יצירת instance גלובלי
message_handler = MessageHandler()
