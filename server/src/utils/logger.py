"""
Logger
מערכת לוגים מתקדמת
"""

import logging
import sys
from datetime import datetime
from typing import Optional
from pathlib import Path


class ColoredFormatter(logging.Formatter):
    """Formatter עם צבעים לקונסול"""
    
    # צבעים ANSI
    COLORS = {
        'DEBUG': '\033[36m',     # Cyan
        'INFO': '\033[32m',      # Green
        'WARNING': '\033[33m',   # Yellow
        'ERROR': '\033[31m',     # Red
        'CRITICAL': '\033[35m',  # Magenta
        'RESET': '\033[0m'       # Reset
    }
    
    def format(self, record):
        # הוספת צבע
        color = self.COLORS.get(record.levelname, self.COLORS['RESET'])
        record.levelname = f"{color}{record.levelname}{self.COLORS['RESET']}"
        
        # פורמט הזמן
        record.asctime = datetime.now().strftime('%H:%M:%S')
        
        return super().format(record)


class Logger:
    """מחלקת Logger מרכזית"""
    
    _instance: Optional['Logger'] = None
    
    def __new__(cls):
        """Singleton pattern"""
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance
    
    def __init__(self):
        """אתחול Logger"""
        if hasattr(self, '_initialized'):
            return
            
        self._initialized = True
        self.logger = logging.getLogger('WebRTC-Server')
        self.logger.setLevel(logging.DEBUG)
        
        # הסרת handlers קיימים
        self.logger.handlers.clear()
        
        # Console Handler עם צבעים
        console_handler = logging.StreamHandler(sys.stdout)
        console_handler.setLevel(logging.DEBUG)
        console_formatter = ColoredFormatter(
            '%(asctime)s [%(levelname)s] [%(name)s] %(message)s'
        )
        console_handler.setFormatter(console_formatter)
        self.logger.addHandler(console_handler)
        
        # File Handler (אופציונלי)
        self._setup_file_handler()
    
    def _setup_file_handler(self):
        """הגדרת file handler"""
        try:
            log_dir = Path('logs')
            log_dir.mkdir(exist_ok=True)
            
            log_file = log_dir / f"server_{datetime.now().strftime('%Y%m%d')}.log"
            
            file_handler = logging.FileHandler(log_file, encoding='utf-8')
            file_handler.setLevel(logging.INFO)
            file_formatter = logging.Formatter(
                '%(asctime)s [%(levelname)s] [%(name)s] %(message)s',
                datefmt='%Y-%m-%d %H:%M:%S'
            )
            file_handler.setFormatter(file_formatter)
            self.logger.addHandler(file_handler)
        except Exception as e:
            self.logger.warning(f"Could not setup file handler: {e}")
    
    def debug(self, message: str, **kwargs):
        """לוג DEBUG"""
        extra_info = self._format_extra(**kwargs)
        self.logger.debug(f"{message} {extra_info}".strip())
    
    def info(self, message: str, **kwargs):
        """לוג INFO"""
        extra_info = self._format_extra(**kwargs)
        self.logger.info(f"{message} {extra_info}".strip())
    
    def warning(self, message: str, **kwargs):
        """לוג WARNING"""
        extra_info = self._format_extra(**kwargs)
        self.logger.warning(f"{message} {extra_info}".strip())
    
    def error(self, message: str, **kwargs):
        """לוג ERROR"""
        extra_info = self._format_extra(**kwargs)
        self.logger.error(f"{message} {extra_info}".strip())
    
    def critical(self, message: str, **kwargs):
        """לוג CRITICAL"""
        extra_info = self._format_extra(**kwargs)
        self.logger.critical(f"{message} {extra_info}".strip())
    
    def _format_extra(self, **kwargs) -> str:
        """פורמט מידע נוסף"""
        if not kwargs:
            return ""
        
        parts = []
        for key, value in kwargs.items():
            parts.append(f"{key}={value}")
        
        return f"[{', '.join(parts)}]"


# יצירת instance גלובלי
logger = Logger()
