# WebRTC Video Call Application

אפליקציית שיחות וידאו מבוססת WebRTC עם Next.js, TypeScript ו-SCSS.

## מבנה הפרויקט

```
client/
├── app/
│   ├── components/        # כל הקומפוננטות
│   │   ├── WebRTCApp/     # קומפוננטה ראשית
│   │   ├── LoginScreen/   # מסך כניסה
│   │   ├── CallScreen/    # מסך שיחה
│   │   ├── Header/        # כותרת עם סטטוס
│   │   ├── VideoGrid/     # גריד וידאו
│   │   ├── VideoWrapper/  # wrapper לכל וידאו
│   │   ├── Controls/      # כפתורי בקרה
│   │   ├── UsersMenu/     # תפריט משתתפים
│   │   └── Notification/  # התראות
│   ├── api/              # מנהלי API
│   │   ├── WebSocketManager.ts
│   │   ├── MediaHandler.ts
│   │   └── SessionManager.ts
│   ├── utils/            # פונקציות עזר
│   │   ├── constants.ts
│   │   ├── logger.ts
│   │   └── helpers.ts
│   ├── enums/            # Enums
│   │   ├── WebSocketStates.ts
│   │   ├── ConnectionStates.ts
│   │   ├── MessageTypes.ts
│   │   └── NotificationTypes.ts
│   ├── globals.scss      # עיצוב גלובלי
│   ├── layout.tsx
│   └── page.tsx
└── package.json
```

## מבנה קומפוננטה

כל קומפוננטה מורכבת מ-3 קבצים:
- `.tsx` - הקומפוננטה עצמה
- `.scss` - העיצוב
- `.use.ts` - Hook עם הלוגיקה

## התקנה והרצה

```bash
# התקנת תלויות
npm install

# הרצה במצב פיתוח
npm run dev

# בנייה לפרודקשן
npm run build

# הרצה של בילד
npm start
```

## הגדרות

ערוך את קובץ `.env.local` להגדרת פורט ה-WebSocket:

```
NEXT_PUBLIC_WS_PORT=8000
```

## תכונות

- ✅ שיחות וידאו בזמן אמת עם WebRTC
- ✅ כפתורי בקרה (mute, video on/off, leave)
- ✅ תפריט משתתפים
- ✅ התראות
- ✅ עיצוב responsive
- ✅ תמיכה בעברית (RTL)
- ✅ Session management
- ✅ Reconnection אוטומטי
- ✅ Logger מתקדם

## טכנולוגיות

- Next.js 16
- React 19
- TypeScript 5
- SCSS
- WebRTC
- WebSocket

## רישיון

MIT
