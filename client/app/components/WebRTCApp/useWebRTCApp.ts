/**
 * WebRTCApp Hook - הלוגיקה הראשית
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { WebSocketManager, MediaHandler, SessionManager, ConnectionManager } from '@/app/api';
import { 
  logger, 
  isWebRTCSupported, 
  isSecureContext,
  logSystemInfo,
  validateUsername
} from '@/app/utils';
import { WebSocketStates, MessageTypes, NotificationTypes } from '@/app/enums';

interface User {
  user_id: string;
  username: string;
}

interface RemoteUser {
  userId: string;
  username: string;
  stream: MediaStream;
}

export function useWebRTCApp() {
  // State
  const [currentScreen, setCurrentScreen] = useState<'login' | 'call'>('login');
  const [connectionState, setConnectionState] = useState<WebSocketStates>(WebSocketStates.DISCONNECTED);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUsername, setCurrentUsername] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteUsers, setRemoteUsers] = useState<Map<string, RemoteUser>>(new Map());
  const [notifications, setNotifications] = useState<Array<{ message: string; type: NotificationTypes; id: number }>>([]);

  // Managers
  const wsManager = useRef<WebSocketManager | null>(null);
  const mediaHandler = useRef<MediaHandler | null>(null);
  const sessionManager = useRef<SessionManager | null>(null);
  const connectionManager = useRef<ConnectionManager | null>(null);
  
  // Ref לשמירת currentUserId בצורה סינכרונית (לפתור race condition)
  const currentUserIdRef = useRef<string | null>(null);
  const currentUsernameRef = useRef<string>('');
  
  // Ref לשמירת users list בצורה סינכרונית (לפתור closure)
  const usersRef = useRef<User[]>([]);
  
  // Ref למניעת race condition ביצירת חיבורים
  const creatingConnectionsRef = useRef<Set<string>>(new Set());

  /**
   * אתחול
   */
  useEffect(() => {
    logger.info('WebRTCApp', '='.repeat(50));
    logger.info('WebRTCApp', 'WebRTC Video Call Application Starting...');
    logger.info('WebRTCApp', '='.repeat(50));

    // בדיקות תקינות
    if (!isWebRTCSupported()) {
      showNotification('הדפדפן לא תומך ב-WebRTC', NotificationTypes.ERROR);
      return;
    }

    if (!isSecureContext()) {
      logger.warn('WebRTCApp', 'Not in secure context (HTTPS required for production)');
    }

    // לוג מידע מערכת
    logSystemInfo();

    // יצירת Managers
    wsManager.current = new WebSocketManager();
    mediaHandler.current = new MediaHandler();
    sessionManager.current = new SessionManager();
    connectionManager.current = new ConnectionManager();

    // הגדרת callbacks יבוצע ב-useEffect נפרד
    logger.info('WebRTCApp', 'Managers created successfully');

    // ניקוי
    return () => {
      cleanup();
    };
  }, []);

  /**
   * אתחול ConnectionManager כשיש user_id + stream
   */
  useEffect(() => {
    logger.info('WebRTCApp', '🔄 ConnectionManager init useEffect triggered', {
      hasCurrentUserId: !!currentUserId,
      currentUserId: currentUserId?.substring(0, 8) || 'NOT SET',
      currentUsername: currentUsername || 'NOT SET',
      hasLocalStream: !!localStream,
      hasConnectionManager: !!connectionManager.current
    });

    if (currentUserId && localStream && connectionManager.current) {
      logger.info('WebRTCApp', '🎬 Initializing ConnectionManager with stream', { 
        currentUserId: currentUserId.substring(0, 8),
        currentUsername
      });
      connectionManager.current.init(currentUserId, localStream);
    }
  }, [currentUserId, localStream, currentUsername]);

  /**
   * יצירת חיבורים כשיש עדכון במשתמשים
   */
  useEffect(() => {
    logger.info('WebRTCApp', '🔄 Users effect triggered', {
      usersCount: users.length,
      currentUserId: currentUserId?.substring(0, 8) || 'NOT SET',
      currentUsername: currentUsername || 'NOT SET',
      hasLocalStream: !!localStream,
      hasConnectionManager: !!connectionManager.current,
      allUsers: users.map(u => ({
        id: u.user_id?.substring(0, 8),
        name: u.username,
        matchesMe: u.user_id === currentUserId ? '✅ YES (ME)' : '❌ NO'
      }))
    });

    if (!currentUserId) {
      logger.warn('WebRTCApp', '⚠️ currentUserId not set yet, skipping connection creation');
      return;
    }

    if (!localStream) {
      logger.warn('WebRTCApp', '⚠️ localStream not ready yet, skipping connection creation');
      return;
    }

    if (!connectionManager.current) {
      logger.warn('WebRTCApp', '⚠️ connectionManager not ready yet, skipping connection creation');
      return;
    }

    logger.info('WebRTCApp', `✅ Ready to process users for connections`);

    // יצירת חיבורים לכל המשתמשים (מלבד עצמי)
    let connectionsCreated = 0;
    let skippedSelf = 0;
    let alreadyCreating = 0;
    let alreadyExists = 0;

    users.forEach((user: User) => {
      const isSelf = user.user_id === currentUserId;
      
      logger.info('WebRTCApp', `Checking user: ${user.username}`, {
        userId: user.user_id?.substring(0, 8),
        username: user.username,
        isSelf: isSelf ? '✅ YES (SKIP)' : '❌ NO (CREATE CONNECTION)',
        myUserId: currentUserId?.substring(0, 8)
      });

      if (!isSelf) {
        // בדיקה אם כבר יש stream פעיל ב-remoteUsers
        if (remoteUsers.has(user.user_id)) {
          const existingRemoteUser = remoteUsers.get(user.user_id);
          if (existingRemoteUser && existingRemoteUser.stream && existingRemoteUser.stream.getTracks().length > 0) {
            logger.debug('WebRTCApp', `✅ Stream already exists for ${user.username}, skipping connection creation`);
            alreadyExists++;
            return;
          }
        }

        // בדיקה אם כבר בתהליך יצירה (למניעת race condition)
        if (creatingConnectionsRef.current.has(user.user_id)) {
          logger.debug('WebRTCApp', `⏸️ Connection to ${user.username} already being created, skipping`);
          alreadyCreating++;
          return;
        }

        // סימון שהחיבור בתהליך יצירה
        creatingConnectionsRef.current.add(user.user_id);

        // בדיקה אם החיבור כבר קיים ב-ConnectionManager
        const existingConnections = connectionManager.current?.getAllConnections() || [];
        const connectionExists = existingConnections.some(conn => {
          const exists = conn.userId === user.user_id;
          if (exists) {
            logger.debug('WebRTCApp', `Found existing connection for ${user.username}`, {
              state: conn.state,
              hasRemoteStream: !!conn.remoteStream,
              connectionState: conn.pc.connectionState
            });
          }
          return exists;
        });
        
        if (connectionExists) {
          logger.debug('WebRTCApp', `✅ Connection to ${user.username} already exists, skipping`);
          creatingConnectionsRef.current.delete(user.user_id);
          alreadyExists++;
          return;
        }

        logger.info('WebRTCApp', `📞 Creating/ensuring connection to ${user.username}`);
        
        // יצירת החיבור (async אבל לא מחכים)
        connectionManager.current?.handleUserJoined(user.user_id, user.username)
          .then(() => {
            // הסרת הסימון אחרי שהחיבור נוצר
            creatingConnectionsRef.current.delete(user.user_id);
            logger.debug('WebRTCApp', `✅ Connection creation completed for ${user.username}`);
          })
          .catch((error) => {
            // הסרת הסימון גם במקרה של שגיאה
            creatingConnectionsRef.current.delete(user.user_id);
            logger.error('WebRTCApp', `❌ Failed to create connection to ${user.username}`, error);
          });
        
        connectionsCreated++;
      } else {
        logger.info('WebRTCApp', `⏭️ Skipping self: ${user.username}`);
        skippedSelf++;
      }
    });

    logger.info('WebRTCApp', `📊 Connections summary`, {
      totalUsers: users.length,
      connectionsCreated,
      skippedSelf,
      alreadyCreating,
      alreadyExists,
      myId: currentUserId?.substring(0, 8),
      myName: currentUsername
    });
  }, [users, currentUserId, localStream, currentUsername]);

  /**
   * טיפול ב-user_joined
   */
  const handleUserJoined = useCallback((data: any) => {
    const { user_id, username } = data;

    logger.info('WebRTCApp', `📨 ===== USER_JOINED HANDLER =====`, { 
      receivedUserId: user_id?.substring(0, 8), 
      receivedUsername: username,
      myCurrentUserId: currentUserIdRef.current?.substring(0, 8) || '❌ NOT SET',
      myCurrentUsername: currentUsernameRef.current || '❌ NOT SET',
      isFirstTime: !currentUserIdRef.current ? '✅ YES (WILL SET AS ME)' : '❌ NO'
    });

    // בדיקה אם זה אני (ההודעה הראשונה שאני מקבל)
    if (!currentUserIdRef.current) {
      logger.info('WebRTCApp', `🎯 This is MY user_joined! Setting currentUserId and currentUsername`);
      
      // עדכון מיידי ב-ref (סינכרוני!)
      currentUserIdRef.current = user_id;
      currentUsernameRef.current = username;
      
      // עדכון state (אסינכרוני)
      setCurrentUserId(user_id);
      setCurrentUsername(username);
      sessionManager.current?.save(user_id, username);
      setCurrentScreen('call');
      showNotification('הצטרפת בהצלחה!', NotificationTypes.SUCCESS);
      
      logger.info('WebRTCApp', '✅ I joined successfully - state updated', { 
        newUserId: user_id?.substring(0, 8), 
        newUsername: username
      });
    } else if (user_id !== currentUserIdRef.current) {
      // משתמש אחר הצטרף - ההודעה תטופל ב-USER_LIST
      showNotification(`${username} הצטרף`, NotificationTypes.INFO);
      logger.info('WebRTCApp', `👤 OTHER user joined: ${username}`, { 
        theirUserId: user_id?.substring(0, 8),
        theirUsername: username,
        myUserId: currentUserIdRef.current?.substring(0, 8),
        myUsername: currentUsernameRef.current
      });
    } else {
      logger.warn('WebRTCApp', `⚠️ Received USER_JOINED for myself AGAIN (ignoring)`, { 
        user_id: user_id?.substring(0, 8),
        username 
      });
    }
    
    logger.info('WebRTCApp', `===== END USER_JOINED HANDLER =====`);
  }, []);

  /**
   * טיפול ב-user_list
   */
  const handleUserList = useCallback((data: any) => {
    const { users: usersList } = data;
    
    // שימוש ב-ref במקום state כדי לקבל ערך מעודכן
    const myUserId = currentUserIdRef.current;
    const myUsername = currentUsernameRef.current;
    
    logger.info('WebRTCApp', `📋 ===== USER_LIST HANDLER =====`, {
      receivedCount: usersList.length,
      myCurrentUserId: myUserId?.substring(0, 8) || '❌ NOT SET YET',
      myCurrentUsername: myUsername || '❌ NOT SET YET',
      receivedUsers: usersList.map((u: any) => ({
        id: u.user_id?.substring(0, 8),
        name: u.username,
        isMe: u.user_id === myUserId ? '✅ YES (ME)' : '❌ NO'
      }))
    });
    
    // סינון כפילויות לפי user_id
    const uniqueUsersMap = new Map<string, User>();
    const duplicates: string[] = [];
    
    usersList.forEach((user: any) => {
      if (uniqueUsersMap.has(user.user_id)) {
        duplicates.push(user.user_id);
        logger.warn('WebRTCApp', `⚠️ Duplicate user_id found in user_list: ${user.username}`, {
          userId: user.user_id?.substring(0, 8),
          existingUsername: uniqueUsersMap.get(user.user_id)?.username,
          newUsername: user.username
        });
      } else {
        uniqueUsersMap.set(user.user_id, {
          user_id: user.user_id,
          username: user.username
        });
      }
    });
    
    const uniqueUsers = Array.from(uniqueUsersMap.values());
    
    if (duplicates.length > 0) {
      logger.warn('WebRTCApp', `⚠️ Found ${duplicates.length} duplicate users in user_list, filtered out`);
    }
    
    logger.info('WebRTCApp', `📊 After deduplication`, {
      originalCount: usersList.length,
      uniqueCount: uniqueUsers.length,
      duplicatesRemoved: duplicates.length
    });
    
    // עדכון מיידי ב-ref (סינכרוני!)
    usersRef.current = uniqueUsers;
    
    // עדכון state (אסינכרוני)
    setUsers(uniqueUsers);
    
    logger.info('WebRTCApp', `✅ Users state AND ref updated with ${uniqueUsers.length} unique users`);
    logger.info('WebRTCApp', `===== END USER_LIST HANDLER =====`);
  }, []);

  /**
   * טיפול ב-user_left
   */
  const handleUserLeft = useCallback((data: any) => {
    const { user_id, username } = data;
    
    logger.info('WebRTCApp', `👋 User left: ${username}`, { 
      user_id: user_id?.substring(0, 8),
      username 
    });
    
    // הסרת החיבור
    connectionManager.current?.handleUserLeft(user_id);
    
    // הסרה מהמשתמשים המרוחקים
    setRemoteUsers(prev => {
      const newMap = new Map(prev);
      const hadUser = newMap.has(user_id);
      newMap.delete(user_id);
      
      logger.info('WebRTCApp', `📊 RemoteUsers after user left`, {
        hadUser,
        removed: hadUser,
        remainingCount: newMap.size,
        remainingUsers: Array.from(newMap.keys()).map(id => id.substring(0, 8))
      });
      
      return newMap;
    });

    showNotification(`${username} עזב`, NotificationTypes.INFO);
  }, []);

  /**
   * טיפול ב-offer
   */
  const handleOffer = useCallback((data: any) => {
    const { offer, from_user_id } = data;
    
    // שימוש ב-ref במקום state לקבל ערך מעודכן
    const currentUsersList = usersRef.current;
    const user = currentUsersList.find(u => u.user_id === from_user_id);
    const username = user?.username || 'Unknown';
    
    logger.info('WebRTCApp', `📥 Handling OFFER`, {
      from_user_id: from_user_id?.substring(0, 8),
      username,
      foundUser: !!user,
      currentUsersFromRef: currentUsersList.length,
      allUsers: currentUsersList.map(u => ({id: u.user_id?.substring(0, 8), name: u.username}))
    });
    
    if (!user) {
      logger.error('WebRTCApp', `❌ User not found in users list for OFFER!`, {
        from_user_id: from_user_id?.substring(0, 8),
        availableUsers: currentUsersList.map(u => u.user_id?.substring(0, 8))
      });
    }
    
    connectionManager.current?.handleOffer(from_user_id, username, offer);
  }, []);

  /**
   * טיפול ב-answer
   */
  const handleAnswer = useCallback((data: any) => {
    const { answer, from_user_id } = data;
    
    // שימוש ב-ref במקום state לקבל ערך מעודכן
    const currentUsersList = usersRef.current;
    const user = currentUsersList.find(u => u.user_id === from_user_id);
    const username = user?.username || 'Unknown';
    
    logger.info('WebRTCApp', `📥 Handling ANSWER`, {
      from_user_id: from_user_id?.substring(0, 8),
      username,
      foundUser: !!user,
      currentUsersFromRef: currentUsersList.length,
      allUsers: currentUsersList.map(u => ({id: u.user_id?.substring(0, 8), name: u.username}))
    });
    
    if (!user) {
      logger.error('WebRTCApp', `❌ User not found in users list for ANSWER!`, {
        from_user_id: from_user_id?.substring(0, 8),
        availableUsers: currentUsersList.map(u => u.user_id?.substring(0, 8))
      });
    }
    
    connectionManager.current?.handleAnswer(from_user_id, username, answer);
  }, []);

  /**
   * טיפול ב-ice_candidate
   */
  const handleIceCandidate = useCallback((data: any) => {
    const { candidate, from_user_id } = data;
    
    // שימוש ב-ref במקום state לקבל ערך מעודכן
    const currentUsersList = usersRef.current;
    const user = currentUsersList.find(u => u.user_id === from_user_id);
    const username = user?.username || 'Unknown';
    
    logger.debug('WebRTCApp', `🧊 Handling ICE_CANDIDATE from ${username}`, {
      from_user_id: from_user_id?.substring(0, 8),
      foundUser: !!user,
      currentUsersFromRef: currentUsersList.length
    });
    
    connectionManager.current?.handleIceCandidate(from_user_id, username, candidate);
  }, []);

  /**
   * טיפול בהודעות WebSocket
   */
  const handleWebSocketMessage = useCallback((message: any) => {
    logger.debug('WebRTCApp', `Received message: ${message.type}`, message);

    switch (message.type) {
      case MessageTypes.USER_JOINED:
        handleUserJoined(message.data);
        break;

      case MessageTypes.USER_LIST:
        handleUserList(message.data);
        break;

      case MessageTypes.USER_LEFT:
        handleUserLeft(message.data);
        break;

      case MessageTypes.OFFER:
        handleOffer(message.data);
        break;

      case MessageTypes.ANSWER:
        handleAnswer(message.data);
        break;

      case MessageTypes.ICE_CANDIDATE:
        handleIceCandidate(message.data);
        break;

      case MessageTypes.ERROR:
        showNotification(message.data.message || 'שגיאה', NotificationTypes.ERROR);
        break;

      default:
        logger.debug('WebRTCApp', `Unhandled message type: ${message.type}`);
    }
  }, [handleUserJoined, handleUserList, handleUserLeft, handleOffer, handleAnswer, handleIceCandidate]);

  /**
   * הגדרת WebSocket callbacks
   */
  const setupWebSocketCallbacks = useCallback(() => {
    if (!wsManager.current) return;

    logger.info('WebRTCApp', 'Setting up WebSocket callbacks');

    // קבלת הודעות
    wsManager.current.onMessage = handleWebSocketMessage;

    // שינוי state
    wsManager.current.onStateChange = (newState, oldState) => {
      logger.info('WebRTCApp', `WebSocket state: ${oldState} -> ${newState}`);
      setConnectionState(newState);

      if (newState === WebSocketStates.CONNECTED && currentUsername) {
        // שליחת join/reconnect
        if (currentUserId) {
          wsManager.current?.sendReconnect(currentUserId, currentUsername);
        } else {
          wsManager.current?.sendJoin(currentUsername);
        }
      }
    };
  }, [handleWebSocketMessage, currentUsername, currentUserId]);

  /**
   * הגדרת ConnectionManager callbacks
   */
  const setupConnectionManagerCallbacks = useCallback(() => {
    if (!connectionManager.current || !wsManager.current) {
      logger.warn('WebRTCApp', 'Managers not ready for callbacks');
      return;
    }

    logger.info('WebRTCApp', 'Setting up ConnectionManager callbacks');

    // שליחת הודעות signaling
    connectionManager.current.onSignalingMessage = (message) => {
      logger.info('WebRTCApp', `🔊 ConnectionManager wants to send: ${message.type}`, message.data);
      const sent = wsManager.current?.send(message);
      if (sent) {
        logger.info('WebRTCApp', `✅ Signaling message sent: ${message.type}`);
      } else {
        logger.error('WebRTCApp', `❌ Failed to send signaling: ${message.type}`);
      }
    };

    // קבלת remote stream
    connectionManager.current.onRemoteStream = (userId, username, stream) => {
      logger.info('WebRTCApp', `🎥 Remote stream received from ${username}`, {
        userId: userId?.substring(0, 8),
        streamId: stream.id,
        trackCount: stream.getTracks().length
      });
      
      setRemoteUsers(prev => {
        const newMap = new Map(prev);
        
        // בדיקה אם כבר יש stream למשתמש הזה
        if (newMap.has(userId)) {
          logger.warn('WebRTCApp', `⚠️ Stream already exists for ${username}, replacing...`, {
            oldStreamId: newMap.get(userId)?.stream.id,
            newStreamId: stream.id
          });
        }
        
        newMap.set(userId, { userId, username, stream });
        
        logger.info('WebRTCApp', `📊 RemoteUsers updated`, {
          totalRemoteUsers: newMap.size,
          userIds: Array.from(newMap.keys()).map(id => id.substring(0, 8)),
          usernames: Array.from(newMap.values()).map(u => u.username)
        });
        
        return newMap;
      });
    };

    logger.info('WebRTCApp', '✅ ConnectionManager callbacks ready');
  }, []);

  /**
   * עדכון WebSocket callbacks כל פעם שהפונקציות משתנות
   */
  useEffect(() => {
    logger.info('WebRTCApp', '🔄 Updating WebSocket callbacks');
    setupWebSocketCallbacks();
    setupConnectionManagerCallbacks();
  }, [setupWebSocketCallbacks]);

  /**
   * הצטרפות לשיחה
   */
  const handleJoin = useCallback(async (username: string) => {
    logger.info('WebRTCApp', '🚀 Joining call...', { username });

    try {
      // ולידציה
      const validation = validateUsername(username);
      if (!validation.valid) {
        throw new Error(validation.error);
      }

      logger.info('WebRTCApp', `Setting current username to: ${username}`);
      setCurrentUsername(username);

      // קבלת גישה למדיה
      showNotification('מבקש גישה למצלמה ומיקרופון...', NotificationTypes.INFO);
      const stream = await mediaHandler.current!.getLocalStream();
      setLocalStream(stream);

      logger.info('WebRTCApp', 'Media access granted');

      // חיבור ל-WebSocket
      showNotification('מתחבר לשרת...', NotificationTypes.INFO);
      wsManager.current!.connect();

      // המתנה לחיבור
      await waitForConnection(5000);

      // שליחת join
      wsManager.current!.sendJoin(username);

      logger.info('WebRTCApp', 'Join request sent');
    } catch (error: any) {
      logger.error('WebRTCApp', 'Failed to join', error);
      
      // ניקוי במקרה של שגיאה
      mediaHandler.current?.stopStream();
      wsManager.current?.disconnect(true);
      setLocalStream(null);

      throw error;
    }
  }, [currentUsername]);

  /**
   * המתנה לחיבור WebSocket
   */
  const waitForConnection = (timeoutMs: number): Promise<void> => {
    return new Promise((resolve, reject) => {
      const startTime = Date.now();
      
      const checkConnection = () => {
        if (wsManager.current?.isConnected()) {
          resolve();
        } else if (Date.now() - startTime > timeoutMs) {
          reject(new Error('Timeout waiting for WebSocket connection'));
        } else {
          setTimeout(checkConnection, 100);
        }
      };

      checkConnection();
    });
  };

  /**
   * יציאה מהשיחה
   */
  const handleLeave = useCallback(() => {
    logger.info('WebRTCApp', 'Leaving call...');

    try {
      // ניקוי כל החיבורים
      connectionManager.current?.removeAllConnections();

      // ניתוק WebSocket
      wsManager.current?.disconnect(true);

      // עצירת מדיה
      mediaHandler.current?.stopStream();
      setLocalStream(null);

      // ניקוי session
      sessionManager.current?.clear();

      // ניקוי refs
      currentUserIdRef.current = null;
      currentUsernameRef.current = '';
      usersRef.current = [];
      creatingConnectionsRef.current.clear();

      // איפוס state
      setCurrentUserId(null);
      setCurrentUsername('');
      setUsers([]);
      setRemoteUsers(new Map());
      setCurrentScreen('login');

      showNotification('עזבת את השיחה', NotificationTypes.INFO);

      logger.info('WebRTCApp', 'Left call successfully');
    } catch (error) {
      logger.error('WebRTCApp', 'Error while leaving', error);
    }
  }, []);

  /**
   * Toggle mute
   */
  const handleToggleMute = useCallback((muted: boolean) => {
    mediaHandler.current?.toggleMute(muted);
    showNotification(muted ? 'מיקרופון מושתק' : 'מיקרופון פעיל', NotificationTypes.INFO);
  }, []);

  /**
   * Toggle video
   */
  const handleToggleVideo = useCallback((enabled: boolean) => {
    mediaHandler.current?.toggleVideo(enabled);
    showNotification(enabled ? 'וידאו מופעל' : 'וידאו כבוי', NotificationTypes.INFO);
  }, []);

  /**
   * הצגת התראה
   */
  const showNotification = (message: string, type: NotificationTypes) => {
    const id = Date.now();
    setNotifications(prev => [...prev, { message, type, id }]);

    // הסרה אוטומטית
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 3000);
  };

  /**
   * ניקוי
   */
  const cleanup = () => {
    logger.info('WebRTCApp', 'Cleaning up...');
    
    // ניקוי refs
    currentUserIdRef.current = null;
    currentUsernameRef.current = '';
    usersRef.current = [];
    creatingConnectionsRef.current.clear();
    
    connectionManager.current?.removeAllConnections();
    wsManager.current?.disconnect(true);
    mediaHandler.current?.stopStream();
  };

  return {
    currentScreen,
    connectionState,
    currentUserId,
    currentUsername,
    users,
    localStream,
    remoteUsers,
    notifications,
    handleJoin,
    handleLeave,
    handleToggleMute,
    handleToggleVideo,
    showNotification
  };
}
