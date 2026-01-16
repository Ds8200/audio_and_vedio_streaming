"""
Message Model
מודל הודעה
"""

from dataclasses import dataclass
from typing import Any, Optional
from ..enums import MessageTypes


@dataclass
class Message:
    """הודעה במערכת"""
    type: MessageTypes
    data: dict[str, Any]
    from_user_id: Optional[str] = None
    to_user_id: Optional[str] = None
    
    def to_dict(self) -> dict:
        """המרה ל-dictionary"""
        result = {
            "type": self.type.value,
            "data": self.data
        }
        
        if self.from_user_id:
            result["from_user_id"] = self.from_user_id
            
        if self.to_user_id:
            result["to_user_id"] = self.to_user_id
            
        return result
    
    @classmethod
    def from_dict(cls, data: dict) -> "Message":
        """יצירה מ-dictionary"""
        return cls(
            type=MessageTypes(data.get("type")),
            data=data.get("data", {}),
            from_user_id=data.get("from_user_id"),
            to_user_id=data.get("to_user_id")
        )
