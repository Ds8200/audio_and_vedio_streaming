# WebRTC Video Call Server

שרת WebRTC מקצועי לשיחות וידאו, בנוי עם FastAPI ו-Python.

## מבנה הפרויקט

```
server/
├── src/
│   ├── enums/              # Enums
│   │   └── message_types.py
│   ├── models/             # מודלים
│   │   ├── user.py
│   │   ├── message.py
│   │   └── websocket_connection.py
│   ├── managers/           # מנהלים
│   │   ├── connection_manager.py
│   │   └── session_manager.py
│   ├── handlers/           # מטפלים
│   │   ├── message_handler.py
│   │   └── signaling_handler.py
│   ├── utils/              # כלי עזר
│   │   ├── logger.py
│   │   └── helpers.py
│   └── main.py             # נקודת כניסה ראשית
├── requirements.txt
└── README.md
```

## תכונות

✅ **ניהול חיבורים מתקדם** - ConnectionManager עם support ל-reconnection
✅ **Session Management** - שמירת sessions במשך 24 שעות
✅ **WebRTC Signaling** - טיפול מלא ב-offer/answer/ice_candidate
✅ **Logger מתקדם** - עם צבעים וקובץ log
✅ **Background Tasks** - ניקוי אוטומטי של חיבורים ישנים
✅ **CORS Support** - לפיתוח וקרוס-דומיין
✅ **Health Checks** - נקודות קצה לבדיקת תקינות
✅ **סקלבילי** - מבנה מודולרי וקל להרחבה

## התקנה

1. **יצירת virtual environment:**

```bash
python -m venv venv
```

2. **הפעלת ה-venv:**

Windows:
```bash
venv\Scripts\activate
```

Linux/Mac:
```bash
source venv/bin/activate
```

3. **התקנת תלויות:**

```bash
pip install -r requirements.txt
```

## הרצה

### מצב פיתוח (עם auto-reload):

```bash
python -m src.main
```

או:

```bash
uvicorn src.main:app --reload --host 0.0.0.0 --port 8000
```

### מצב פרודקשן:

```bash
uvicorn src.main:app --host 0.0.0.0 --port 8000 --workers 4
```

## נקודות קצה (Endpoints)

### REST API

- `GET /` - מידע על השרת
- `GET /health` - בדיקת תקינות
- `GET /stats` - סטטיסטיקות שרת

### WebSocket

- `WS /ws` - WebSocket connection (כאן הקליינט מתחבר)

## פרוטוקול תקשורת

השרת תומך בסוגי ההודעות הבאים (תואם לקליינט):

### הודעות מהקליינט:

1. **JOIN** - הצטרפות לשיחה
```json
{
  "type": "join",
  "data": {
    "username": "John"
  }
}
```

2. **RECONNECT** - חיבור מחדש
```json
{
  "type": "reconnect",
  "data": {
    "user_id": "uuid",
    "username": "John"
  }
}
```

3. **OFFER** - WebRTC offer
```json
{
  "type": "offer",
  "data": {
    "offer": {...},
    "to_user_id": "uuid"
  }
}
```

4. **ANSWER** - WebRTC answer
```json
{
  "type": "answer",
  "data": {
    "answer": {...},
    "to_user_id": "uuid"
  }
}
```

5. **ICE_CANDIDATE** - ICE candidate
```json
{
  "type": "ice_candidate",
  "data": {
    "candidate": {...},
    "to_user_id": "uuid"
  }
}
```

6. **PING** - Keep-alive
```json
{
  "type": "ping",
  "data": {}
}
```

### הודעות מהשרת:

1. **USER_JOINED** - משתמש הצטרף
2. **USER_LEFT** - משתמש עזב
3. **USER_LIST** - רשימת כל המשתמשים
4. **OFFER** - העברת offer
5. **ANSWER** - העברת answer
6. **ICE_CANDIDATE** - העברת candidate
7. **PONG** - תגובה ל-ping
8. **ERROR** - הודעת שגיאה

## Logs

הלוגים נשמרים ב:
- **Console** - עם צבעים (DEBUG, INFO, WARNING, ERROR)
- **File** - `logs/server_YYYYMMDD.log`

## הגדרות

ניתן לשנות את הפורט והגדרות נוספות ב-`main.py`:

```python
uvicorn.run(
    "src.main:app",
    host="0.0.0.0",
    port=8000,  # שינוי פורט
    reload=True
)
```

## סקלביליות

השרת בנוי בצורה סקלבילית:
- **Singleton Pattern** - למנהלים ומטפלים
- **Async/Await** - לביצועים מקסימליים
- **Background Tasks** - לניקוי אוטומטי
- **Structured Logging** - למעקב וניפוי
- **Type Hints** - לקוד נקי ובטוח

## פיתוח נוסף

רעיונות להרחבה:
- [ ] Redis לsessions מבוזרים
- [ ] Database לשמירת היסטוריה
- [ ] Recording של שיחות
- [ ] Quality metrics
- [ ] Authentication & Authorization
- [ ] Rate Limiting
- [ ] Load Balancing

## דרישות מערכת

- Python 3.11+
- RAM: 256MB+
- CPU: 1 core+

## רישיון

MIT

---

נבנה עם ❤️ לשיחות וידאו איכותיות
