"""
Script להרצת השרת - wrapper נוח
"""

import sys
import os

# הוספת התיקייה הנוכחית ל-PYTHONPATH
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import uvicorn

if __name__ == "__main__":
    print("🚀 Starting WebRTC Server...")
    print("📍 Server will be available at: http://localhost:8000")
    print("📍 WebSocket endpoint: ws://localhost:8000/ws")
    print("📊 Stats endpoint: http://localhost:8000/stats")
    print("📍 API Docs: http://localhost:8000/docs")
    print("\n" + "="*60 + "\n")
    
    uvicorn.run(
        "src.main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info"
    )
