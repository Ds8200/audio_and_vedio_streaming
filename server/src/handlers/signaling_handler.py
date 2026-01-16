"""
Signaling Handler
טיפול ב-WebRTC signaling (offer, answer, ice_candidate)
"""

from typing import Optional
from fastapi import WebSocket

from ..enums import MessageTypes
from ..models import Message
from ..managers import connection_manager
from ..utils import logger, short_id


class SignalingHandler:
    """מטפל ב-signaling (Singleton)"""
    
    _instance: Optional['SignalingHandler'] = None
    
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
        logger.info("SignalingHandler initialized")
    
    async def handle_offer(self, websocket: WebSocket, message: Message, user):
        """טיפול ב-OFFER
        
        Args:
            websocket: WebSocket
            message: Message
            user: User
        """
        if not user:
            logger.warning("Offer from unauthenticated user")
            return
        
        to_user_id = message.data.get("to_user_id")
        offer = message.data.get("offer")
        
        if not to_user_id or not offer:
            logger.warning("Invalid offer message - missing to_user_id or offer")
            return
        
        # בדיקה שהמשתמש היעד מחובר
        if not connection_manager.is_user_connected(to_user_id):
            logger.warning(
                f"Offer target not connected",
                from_user=short_id(user.user_id),
                to_user=short_id(to_user_id)
            )
            return
        
        logger.debug(
            f"Forwarding offer",
            from_user=user.username,
            to_user=short_id(to_user_id)
        )
        
        # העברת ה-offer למשתמש היעד
        await connection_manager.send_to_user(to_user_id, {
            "type": MessageTypes.OFFER,
            "data": {
                "offer": offer,
                "from_user_id": user.user_id
            }
        })
    
    async def handle_answer(self, websocket: WebSocket, message: Message, user):
        """טיפול ב-ANSWER
        
        Args:
            websocket: WebSocket
            message: Message
            user: User
        """
        if not user:
            logger.warning("Answer from unauthenticated user")
            return
        
        to_user_id = message.data.get("to_user_id")
        answer = message.data.get("answer")
        
        if not to_user_id or not answer:
            logger.warning("Invalid answer message - missing to_user_id or answer")
            return
        
        # בדיקה שהמשתמש היעד מחובר
        if not connection_manager.is_user_connected(to_user_id):
            logger.warning(
                f"Answer target not connected",
                from_user=short_id(user.user_id),
                to_user=short_id(to_user_id)
            )
            return
        
        logger.debug(
            f"Forwarding answer",
            from_user=user.username,
            to_user=short_id(to_user_id)
        )
        
        # העברת ה-answer למשתמש היעד
        await connection_manager.send_to_user(to_user_id, {
            "type": MessageTypes.ANSWER,
            "data": {
                "answer": answer,
                "from_user_id": user.user_id
            }
        })
    
    async def handle_ice_candidate(self, websocket: WebSocket, message: Message, user):
        """טיפול ב-ICE_CANDIDATE
        
        Args:
            websocket: WebSocket
            message: Message
            user: User
        """
        if not user:
            logger.warning("ICE candidate from unauthenticated user")
            return
        
        to_user_id = message.data.get("to_user_id")
        candidate = message.data.get("candidate")
        
        if not to_user_id or not candidate:
            logger.warning("Invalid ice_candidate message - missing to_user_id or candidate")
            return
        
        # בדיקה שהמשתמש היעד מחובר
        if not connection_manager.is_user_connected(to_user_id):
            logger.debug(
                f"ICE candidate target not connected",
                from_user=short_id(user.user_id),
                to_user=short_id(to_user_id)
            )
            return
        
        logger.debug(
            f"Forwarding ICE candidate",
            from_user=user.username,
            to_user=short_id(to_user_id)
        )
        
        # העברת ה-candidate למשתמש היעד
        await connection_manager.send_to_user(to_user_id, {
            "type": MessageTypes.ICE_CANDIDATE,
            "data": {
                "candidate": candidate,
                "from_user_id": user.user_id
            }
        })


# יצירת instance גלובלי
signaling_handler = SignalingHandler()
