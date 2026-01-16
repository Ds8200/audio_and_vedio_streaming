"""
Main Server File
נקודת הכניסה הראשית לשרת
"""

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
import asyncio
from contextlib import asynccontextmanager

from .managers import connection_manager, session_manager
from .handlers import message_handler
from .utils import logger, safe_json_loads


# Background tasks
async def cleanup_task():
    """משימת רקע לניקוי חיבורים ו-sessions ישנים"""
    while True:
        try:
            # המתנה של 60 שניות
            await asyncio.sleep(60)
            
            # ניקוי חיבורים ישנים (שלא שלחו ping ב-120 שניות האחרונות)
            await connection_manager.cleanup_stale_connections(timeout_seconds=120)
            
            # ניקוי sessions שפג תוקפם
            session_manager.cleanup_expired_sessions()
            
            # לוג סטטיסטיקות
            logger.debug(
                "Server stats",
                active_connections=connection_manager.get_connection_count(),
                active_sessions=session_manager.get_active_sessions_count()
            )
            
        except Exception as e:
            logger.error(f"Error in cleanup task", error=str(e))


@asynccontextmanager
async def lifespan(app: FastAPI):
    """ניהול lifecycle של האפליקציה"""
    # Startup
    logger.info("=" * 60)
    logger.info("🚀 WebRTC Server Starting...")
    logger.info("=" * 60)
    
    # התחלת background task
    cleanup_task_obj = asyncio.create_task(cleanup_task())
    
    yield
    
    # Shutdown
    logger.info("=" * 60)
    logger.info("🛑 WebRTC Server Shutting Down...")
    logger.info("=" * 60)
    
    # ביטול background task
    cleanup_task_obj.cancel()
    try:
        await cleanup_task_obj
    except asyncio.CancelledError:
        pass


# יצירת FastAPI app
app = FastAPI(
    title="WebRTC Video Call Server",
    description="שרת WebRTC לשיחות וידאו",
    version="1.0.0",
    lifespan=lifespan
)

# הגדרת CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # בפרודקשן - להגביל לדומיינים ספציפיים
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def root():
    """נקודת קצה ראשית"""
    return {
        "name": "WebRTC Video Call Server",
        "version": "1.0.0",
        "status": "running",
        "active_connections": connection_manager.get_connection_count(),
        "active_users": len(connection_manager.get_all_users())
    }


@app.get("/health")
async def health():
    """בדיקת תקינות"""
    return {
        "status": "healthy",
        "connections": connection_manager.get_connection_count(),
        "users": len(connection_manager.get_all_users())
    }


@app.get("/stats")
async def stats():
    """סטטיסטיקות שרת"""
    return {
        "connections": {
            "active": connection_manager.get_connection_count(),
            "total_users": len(connection_manager.get_all_users())
        },
        "sessions": {
            "active": session_manager.get_active_sessions_count()
        },
        "users": connection_manager.get_users_list()
    }


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """נקודת קצה WebSocket
    
    זה הנתיב שהקליינט מתחבר אליו
    """
    # חיבור והוספת temporary connection
    connection = await connection_manager.connect(websocket)
    
    # שמירה זמנית של החיבור (עם ID זמני)
    temp_id = f"temp_{id(websocket)}"
    connection_manager.connections[temp_id] = connection
    connection_manager.ws_to_user[websocket] = temp_id
    
    try:
        # לולאה לקבלת הודעות
        while True:
            # קבלת הודעה
            data = await websocket.receive_text()
            
            # המרה ל-JSON
            message_data = safe_json_loads(data)
            
            if not message_data:
                logger.warning("Received invalid JSON")
                continue
            
            # טיפול בהודעה
            await message_handler.handle_message(websocket, message_data)
    
    except WebSocketDisconnect:
        # ניתוק רגיל
        logger.debug("WebSocket disconnected normally")
        await message_handler.handle_disconnect(websocket)
    
    except Exception as e:
        # שגיאה
        logger.error(f"WebSocket error", error=str(e))
        await message_handler.handle_disconnect(websocket)
    
    finally:
        # ניקוי החיבור הזמני אם עדיין קיים
        if temp_id in connection_manager.connections:
            del connection_manager.connections[temp_id]
        if websocket in connection_manager.ws_to_user:
            del connection_manager.ws_to_user[websocket]


if __name__ == "__main__":
    import uvicorn
    
    # הרצת השרת
    logger.info("Starting Uvicorn server on http://localhost:8000")
    
    uvicorn.run(
        "src.main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,  # auto-reload בפיתוח
        log_level="info"
    )
