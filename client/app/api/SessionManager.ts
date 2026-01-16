/**
 * Session Manager - ניהול session משתמש
 */

import { logger, STORAGE_KEYS, SESSION_TTL } from '@/app/utils';

interface SessionData {
  userId: string;
  username: string;
  timestamp: number;
}

export class SessionManager {
  constructor() {
    logger.info('SessionManager', 'SessionManager initialized');
  }

  /**
   * שמירת session
   */
  save(userId: string, username: string) {
    if (typeof window === 'undefined') return;

    const session: SessionData = {
      userId,
      username,
      timestamp: Date.now()
    };

    try {
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session));
      logger.info('SessionManager', 'Session saved', { userId, username });
    } catch (error) {
      logger.error('SessionManager', 'Failed to save session', error);
    }
  }

  /**
   * טעינת session
   */
  load(): SessionData | null {
    if (typeof window === 'undefined') return null;

    try {
      const data = localStorage.getItem(STORAGE_KEYS.SESSION);
      if (!data) return null;

      const session: SessionData = JSON.parse(data);
      logger.info('SessionManager', 'Session loaded', { userId: session.userId });
      return session;
    } catch (error) {
      logger.error('SessionManager', 'Failed to load session', error);
      return null;
    }
  }

  /**
   * ניקוי session
   */
  clear() {
    if (typeof window === 'undefined') return;

    try {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
      logger.info('SessionManager', 'Session cleared');
    } catch (error) {
      logger.error('SessionManager', 'Failed to clear session', error);
    }
  }

  /**
   * בדיקה אם כדאי לנסות reconnect
   */
  shouldAttemptReconnect(): boolean {
    const session = this.load();
    if (!session) return false;

    const age = Date.now() - session.timestamp;
    return age < SESSION_TTL;
  }

  /**
   * קבלת גיל session
   */
  getAge(): number {
    const session = this.load();
    if (!session) return 0;

    return Date.now() - session.timestamp;
  }
}
