/**
 * Logger - מערכת לוגים מתקדמת
 */

import { LogLevels, MAX_LOGS } from './constants';

interface LogEntry {
  timestamp: number;
  level: LogLevels;
  category: string;
  message: string;
  data?: any;
}

class Logger {
  private logs: LogEntry[] = [];
  private isDebugMode: boolean = false;

  constructor() {
    // בדיקה אם debug mode מופעל
    if (typeof window !== 'undefined') {
      this.isDebugMode = localStorage.getItem('webrtc_debug_enabled') === 'true';
    }
  }

  /**
   * הוספת לוג
   */
  private addLog(level: LogLevels, category: string, message: string, data?: any) {
    const entry: LogEntry = {
      timestamp: Date.now(),
      level,
      category,
      message,
      data
    };

    this.logs.push(entry);

    // הגבלת גודל המערך
    if (this.logs.length > MAX_LOGS) {
      this.logs.shift();
    }

    // הדפסה לקונסול
    this.printToConsole(entry);
  }

  /**
   * הדפסה לקונסול
   */
  private printToConsole(entry: LogEntry) {
    const time = new Date(entry.timestamp).toLocaleTimeString();
    const prefix = `[${time}] [${entry.category}]`;

    switch (entry.level) {
      case LogLevels.DEBUG:
        if (this.isDebugMode) {
          console.debug(prefix, entry.message, entry.data || '');
        }
        break;
      case LogLevels.INFO:
        console.log(prefix, entry.message, entry.data || '');
        break;
      case LogLevels.WARN:
        console.warn(prefix, entry.message, entry.data || '');
        break;
      case LogLevels.ERROR:
        console.error(prefix, entry.message, entry.data || '');
        break;
    }
  }

  /**
   * לוגים ברמות שונות
   */
  debug(category: string, message: string, data?: any) {
    this.addLog(LogLevels.DEBUG, category, message, data);
  }

  info(category: string, message: string, data?: any) {
    this.addLog(LogLevels.INFO, category, message, data);
  }

  warn(category: string, message: string, data?: any) {
    this.addLog(LogLevels.WARN, category, message, data);
  }

  error(category: string, message: string, data?: any) {
    this.addLog(LogLevels.ERROR, category, message, data);
  }

  /**
   * קבלת כל הלוגים
   */
  getLogs(): LogEntry[] {
    return [...this.logs];
  }

  /**
   * ניקוי לוגים
   */
  clear() {
    this.logs = [];
    this.info('Logger', 'Logs cleared');
  }

  /**
   * הורדת לוגים כקובץ
   */
  downloadLogs() {
    if (typeof window === 'undefined') return;

    const content = this.logs
      .map(log => {
        const time = new Date(log.timestamp).toISOString();
        const data = log.data ? JSON.stringify(log.data) : '';
        return `${time} [${log.level}] [${log.category}] ${log.message} ${data}`;
      })
      .join('\n');

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `webrtc-logs-${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    this.info('Logger', 'Logs downloaded');
  }

  /**
   * הפעלה/כיבוי של debug mode
   */
  toggleDebugMode() {
    this.isDebugMode = !this.isDebugMode;
    if (typeof window !== 'undefined') {
      localStorage.setItem('webrtc_debug_enabled', String(this.isDebugMode));
    }
    this.info('Logger', `Debug mode ${this.isDebugMode ? 'enabled' : 'disabled'}`);
  }
}

// יצירת instance יחיד (Singleton)
export const logger = new Logger();
