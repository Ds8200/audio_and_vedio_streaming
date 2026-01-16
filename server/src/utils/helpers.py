"""
Helper Functions
פונקציות עזר כלליות
"""

import uuid
import json
from typing import Any, Optional
from datetime import datetime


def generate_user_id() -> str:
    """יצירת user_id ייחודי"""
    return str(uuid.uuid4())


def generate_session_id() -> str:
    """יצירת session_id ייחודי"""
    return str(uuid.uuid4())


def short_id(id_string: str, length: int = 8) -> str:
    """קיצור ID למחרוזת קצרה"""
    return f"{id_string[:length]}..."


def validate_username(username: str) -> tuple[bool, Optional[str]]:
    """ולידציה של שם משתמש
    
    Returns:
        tuple[bool, Optional[str]]: (valid, error_message)
    """
    if not username or not username.strip():
        return False, "שם משתמש ריק"
    
    if len(username) < 2:
        return False, "שם המשתמש קצר מדי (מינימום 2 תווים)"
    
    if len(username) > 30:
        return False, "שם המשתמש ארוך מדי (מקסימום 30 תווים)"
    
    return True, None


def safe_json_dumps(data: Any) -> str:
    """המרה בטוחה ל-JSON"""
    try:
        return json.dumps(data, ensure_ascii=False)
    except Exception as e:
        return json.dumps({"error": str(e)})


def safe_json_loads(data: str) -> Optional[dict]:
    """המרה בטוחה מ-JSON"""
    try:
        return json.loads(data)
    except Exception:
        return None


def format_duration(seconds: float) -> str:
    """פורמט משך זמן למחרוזת קריאה"""
    if seconds < 1:
        return f"{int(seconds * 1000)}ms"
    elif seconds < 60:
        return f"{seconds:.1f}s"
    elif seconds < 3600:
        return f"{int(seconds / 60)}m {int(seconds % 60)}s"
    else:
        hours = int(seconds / 3600)
        minutes = int((seconds % 3600) / 60)
        return f"{hours}h {minutes}m"


def get_timestamp() -> str:
    """קבלת timestamp נוכחי"""
    return datetime.now().isoformat()


def time_since(dt: datetime) -> str:
    """חישוב זמן שעבר מתאריך"""
    delta = datetime.now() - dt
    return format_duration(delta.total_seconds())


def sanitize_message(message: str, max_length: int = 1000) -> str:
    """ניקוי הודעה (הגנה מפני XSS וכו')"""
    # הגבלת אורך
    if len(message) > max_length:
        message = message[:max_length]
    
    # הסרת תווים מסוכנים
    dangerous_chars = ['<', '>', '"', "'"]
    for char in dangerous_chars:
        message = message.replace(char, '')
    
    return message.strip()


def is_valid_uuid(uuid_string: str) -> bool:
    """בדיקה האם מחרוזת היא UUID תקין"""
    try:
        uuid.UUID(uuid_string)
        return True
    except (ValueError, AttributeError):
        return False
