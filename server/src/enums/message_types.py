"""
Message Types Enum
סוגי הודעות - תואם לקליינט
"""

from enum import Enum


class MessageTypes(str, Enum):
    """סוגי הודעות WebRTC"""
    JOIN = "join"
    RECONNECT = "reconnect"
    USER_JOINED = "user_joined"
    USER_LEFT = "user_left"
    USER_LIST = "user_list"
    OFFER = "offer"
    ANSWER = "answer"
    ICE_CANDIDATE = "ice_candidate"
    PING = "ping"
    PONG = "pong"
    ERROR = "error"
