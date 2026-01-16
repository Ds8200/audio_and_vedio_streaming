/**
 * פונקציות עזר כלליות
 */

import { logger } from './logger';

/**
 * בדיקת תמיכה ב-WebRTC
 */
export function isWebRTCSupported(): boolean {
  return !!(
    window.RTCPeerConnection &&
    navigator.mediaDevices &&
    navigator.mediaDevices.getUserMedia
  );
}

/**
 * בדיקה אם הקונטקסט מאובטח (HTTPS)
 */
export function isSecureContext(): boolean {
  return window.isSecureContext || window.location.hostname === 'localhost';
}

/**
 * ולידציה של שם משתמש
 */
export function validateUsername(username: string): { valid: boolean; error?: string } {
  if (!username || username.trim().length === 0) {
    return { valid: false, error: 'נא להזין שם משתמש' };
  }

  if (username.length < 2) {
    return { valid: false, error: 'שם המשתמש קצר מדי (מינימום 2 תווים)' };
  }

  if (username.length > 30) {
    return { valid: false, error: 'שם המשתמש ארוך מדי (מקסימום 30 תווים)' };
  }

  return { valid: true };
}

/**
 * Escape HTML למניעת XSS
 */
export function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/**
 * קיצור ID למחרוזת קצרה
 */
export function shortId(id: string, length: number = 8): string {
  return id.substring(0, length) + '...';
}

/**
 * קבלת URL של WebSocket
 */
export function getWebSocketUrl(): string {
  if (typeof window === 'undefined') return '';

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.hostname;
  const port = process.env.NEXT_PUBLIC_WS_PORT || '8000';
  
  return `${protocol}//${host}:${port}/ws`;
}

/**
 * החלטה מי צריך ליזום חיבור (למניעת glare)
 */
export function shouldInitiateConnection(userId1: string, userId2: string): boolean {
  return userId1 < userId2;
}

/**
 * המתנה עם timeout
 */
export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  errorMessage: string = 'Operation timed out'
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(errorMessage)), timeoutMs)
    )
  ]);
}

/**
 * לוג מידע מערכת
 */
export function logSystemInfo() {
  if (typeof window === 'undefined') return;

  logger.info('System', 'Browser Info', {
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    language: navigator.language,
    cookieEnabled: navigator.cookieEnabled,
    onLine: navigator.onLine
  });

  logger.info('System', 'WebRTC Support', {
    RTCPeerConnection: !!window.RTCPeerConnection,
    getUserMedia: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    isSecureContext: isSecureContext()
  });
}

/**
 * פורמט זמן (ms) למחרוזת קריאה
 */
export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 3600000) return `${(ms / 60000).toFixed(1)}m`;
  return `${(ms / 3600000).toFixed(1)}h`;
}

/**
 * בדיקה אם אובייקט ריק
 */
export function isEmpty(obj: any): boolean {
  return Object.keys(obj).length === 0;
}

/**
 * Deep clone של אובייקט
 */
export function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}
