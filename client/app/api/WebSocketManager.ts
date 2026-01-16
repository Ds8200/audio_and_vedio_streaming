/**
 * WebSocket Manager - ניהול חיבור WebSocket
 */

import {
  MessageTypes,
  WebSocketStates
} from '@/app/enums';
import {
  logger,
  MAX_RECONNECT_ATTEMPTS,
  INITIAL_RECONNECT_DELAY,
  MAX_RECONNECT_DELAY,
  WEBSOCKET_PING_INTERVAL,
  getWebSocketUrl
} from '@/app/utils';

export class WebSocketManager {
  private ws: WebSocket | null = null;
  private state: WebSocketStates = WebSocketStates.DISCONNECTED;
  private reconnectAttempts = 0;
  private reconnectTimeout: NodeJS.Timeout | null = null;
  private isManualDisconnect = false;
  private pingInterval: NodeJS.Timeout | null = null;

  // Callbacks
  public onMessage: ((message: any) => void) | null = null;
  public onStateChange: ((newState: WebSocketStates, oldState: WebSocketStates) => void) | null = null;

  constructor() {
    logger.info('WebSocketManager', 'WebSocketManager initialized');
  }

  /**
   * התחברות ל-WebSocket
   */
  connect(url?: string) {
    const wsUrl = url || getWebSocketUrl();
    
    logger.info('WebSocketManager', 'Connecting to WebSocket', { url: wsUrl });
    this.updateState(WebSocketStates.CONNECTING);

    try {
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => this.handleOpen();
      this.ws.onmessage = (event) => this.handleMessage(event);
      this.ws.onerror = (error) => this.handleError(error);
      this.ws.onclose = (event) => this.handleClose(event);
    } catch (error) {
      logger.error('WebSocketManager', 'Failed to create WebSocket', error);
      this.updateState(WebSocketStates.ERROR);

      if (!this.isManualDisconnect) {
        this.attemptReconnect();
      }
    }
  }

  /**
   * התנתקות
   */
  disconnect(manual = false) {
    logger.info('WebSocketManager', 'Disconnecting from WebSocket', { manual });
    
    this.isManualDisconnect = manual;
    this.stopPing();

    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }

    if (this.ws) {
      try {
        this.ws.close();
      } catch (error) {
        logger.warn('WebSocketManager', 'Error closing WebSocket', error);
      }
      this.ws = null;
    }

    this.updateState(WebSocketStates.DISCONNECTED);
  }

  /**
   * שליחת הודעה
   */
  send(message: any): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      logger.warn('WebSocketManager', 'Cannot send message - WebSocket not open', {
        readyState: this.ws?.readyState
      });
      return false;
    }

    try {
      const jsonMessage = JSON.stringify(message);
      this.ws.send(jsonMessage);
      logger.debug('WebSocketManager', `Message sent: ${message.type}`);
      return true;
    } catch (error) {
      logger.error('WebSocketManager', 'Failed to send message', error);
      return false;
    }
  }

  /**
   * שליחת join
   */
  sendJoin(username: string) {
    logger.info('WebSocketManager', 'Sending join', { username });
    this.send({
      type: MessageTypes.JOIN,
      data: { username }
    });
  }

  /**
   * שליחת reconnect
   */
  sendReconnect(userId: string, username: string) {
    logger.info('WebSocketManager', 'Sending reconnect', { userId, username });
    this.send({
      type: MessageTypes.RECONNECT,
      data: { user_id: userId, username }
    });
  }

  /**
   * שליחת offer
   */
  sendOffer(offer: RTCSessionDescriptionInit, toUserId: string) {
    logger.debug('WebSocketManager', 'Sending offer', { toUserId });
    this.send({
      type: MessageTypes.OFFER,
      data: { offer, to_user_id: toUserId }
    });
  }

  /**
   * שליחת answer
   */
  sendAnswer(answer: RTCSessionDescriptionInit, toUserId: string) {
    logger.debug('WebSocketManager', 'Sending answer', { toUserId });
    this.send({
      type: MessageTypes.ANSWER,
      data: { answer, to_user_id: toUserId }
    });
  }

  /**
   * שליחת ICE candidate
   */
  sendIceCandidate(candidate: RTCIceCandidate, toUserId: string) {
    logger.debug('WebSocketManager', 'Sending ICE candidate', { toUserId });
    this.send({
      type: MessageTypes.ICE_CANDIDATE,
      data: { candidate, to_user_id: toUserId }
    });
  }

  /**
   * טיפול ב-open event
   */
  private handleOpen() {
    logger.info('WebSocketManager', 'WebSocket connected');
    this.updateState(WebSocketStates.CONNECTED);
    this.reconnectAttempts = 0;
    this.startPing();
  }

  /**
   * טיפול ב-message event
   */
  private handleMessage(event: MessageEvent) {
    try {
      const message = JSON.parse(event.data);
      
      // Logging מפורט לכל סוג הודעה
      if (message.type === 'user_joined') {
        logger.info('WebSocketManager', `📨 Received USER_JOINED`, {
          type: message.type,
          user_id: message.data?.user_id?.substring(0, 8),
          username: message.data?.username
        });
      } else if (message.type === 'user_list') {
        logger.info('WebSocketManager', `📋 Received USER_LIST`, {
          type: message.type,
          count: message.data?.users?.length || 0,
          users: message.data?.users?.map((u: any) => ({
            id: u.user_id?.substring(0, 8),
            name: u.username
          }))
        });
      } else if (message.type === 'user_left') {
        logger.info('WebSocketManager', `👋 Received USER_LEFT`, {
          type: message.type,
          user_id: message.data?.user_id?.substring(0, 8),
          username: message.data?.username
        });
      } else {
        logger.debug('WebSocketManager', `📩 Received ${message.type}`, {
          type: message.type,
          hasData: !!message.data
        });
      }

      if (this.onMessage) {
        this.onMessage(message);
      }
    } catch (error) {
      logger.error('WebSocketManager', 'Failed to parse message', error);
    }
  }

  /**
   * טיפול ב-error event
   */
  private handleError(error: Event) {
    logger.error('WebSocketManager', 'WebSocket error', error);
    this.updateState(WebSocketStates.ERROR);
  }

  /**
   * טיפול ב-close event
   */
  private handleClose(event: CloseEvent) {
    logger.info('WebSocketManager', 'WebSocket closed', {
      code: event.code,
      reason: event.reason,
      wasClean: event.wasClean
    });

    this.updateState(WebSocketStates.DISCONNECTED);
    this.stopPing();

    if (!this.isManualDisconnect) {
      this.attemptReconnect();
    }
  }

  /**
   * ניסיון reconnect
   */
  private attemptReconnect() {
    if (this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      logger.error('WebSocketManager', 'Max reconnect attempts reached');
      this.updateState(WebSocketStates.ERROR);
      return;
    }

    this.reconnectAttempts++;

    const delay = Math.min(
      INITIAL_RECONNECT_DELAY * Math.pow(2, this.reconnectAttempts - 1),
      MAX_RECONNECT_DELAY
    );

    logger.info('WebSocketManager', `Reconnect attempt ${this.reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS} in ${delay}ms`);
    this.updateState(WebSocketStates.RECONNECTING);

    this.reconnectTimeout = setTimeout(() => {
      this.connect();
    }, delay);
  }

  /**
   * התחלת keep-alive ping
   */
  private startPing() {
    this.stopPing();
    
    logger.debug('WebSocketManager', 'Starting ping interval');
    
    this.pingInterval = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.send({
          type: MessageTypes.PING,
          data: {}
        });
      }
    }, WEBSOCKET_PING_INTERVAL);
  }

  /**
   * עצירת ping
   */
  private stopPing() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
      logger.debug('WebSocketManager', 'Ping interval stopped');
    }
  }

  /**
   * עדכון state
   */
  private updateState(newState: WebSocketStates) {
    const oldState = this.state;
    this.state = newState;

    logger.debug('WebSocketManager', `State change: ${oldState} -> ${newState}`);

    if (this.onStateChange) {
      this.onStateChange(newState, oldState);
    }
  }

  /**
   * קבלת state נוכחי
   */
  getState(): WebSocketStates {
    return this.state;
  }

  /**
   * בדיקה האם מחובר
   */
  isConnected(): boolean {
    return this.state === WebSocketStates.CONNECTED && 
           this.ws !== null && 
           this.ws.readyState === WebSocket.OPEN;
  }
}
