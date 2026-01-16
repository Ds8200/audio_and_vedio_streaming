/**
 * Connection Manager - ניהול WebRTC Peer Connections
 */

import { ConnectionStates, MessageTypes } from '@/app/enums';
import {
  logger,
  RTC_CONFIGURATION,
  OFFER_OPTIONS,
  ANSWER_OPTIONS,
  shouldInitiateConnection,
  ICE_GATHERING_TIMEOUT
} from '@/app/utils';

interface PeerConnectionData {
  pc: RTCPeerConnection;
  userId: string;
  username: string;
  state: ConnectionStates;
  remoteStream: MediaStream | null;
}

export class ConnectionManager {
  private connections: Map<string, PeerConnectionData> = new Map();
  private localStream: MediaStream | null = null;
  private currentUserId: string | null = null;
  private pendingIceCandidates: Map<string, RTCIceCandidate[]> = new Map();
  private failedConnections: Map<string, number> = new Map(); // userId -> retry count
  private maxRetries = 3;

  // Callbacks
  public onSignalingMessage: ((message: any) => void) | null = null;
  public onRemoteStream: ((userId: string, username: string, stream: MediaStream) => void) | null = null;

  constructor() {
    logger.info('ConnectionManager', 'ConnectionManager initialized');
  }

  /**
   * אתחול
   */
  init(userId: string, localStream: MediaStream) {
    this.currentUserId = userId;
    this.localStream = localStream;
    logger.info('ConnectionManager', 'Initialized with local stream', { userId });
  }

  /**
   * טיפול במשתמש חדש שהצטרף
   */
  async handleUserJoined(userId: string, username: string) {
    if (userId === this.currentUserId) {
      logger.debug('ConnectionManager', 'Skipping self in handleUserJoined');
      return; // זה אני
    }

    logger.info('ConnectionManager', `User joined: ${username}`, { userId });

    // בדיקה אם כבר יש חיבור פעיל
    const existingConnection = this.connections.get(userId);
    if (existingConnection) {
      const state = existingConnection.state;
      const pcState = existingConnection.pc.connectionState;
      
      // אם החיבור פעיל או בתהליך, לא צריך ליצור חדש
      if (pcState === 'connected' || pcState === 'connecting') {
        logger.debug('ConnectionManager', `Connection already exists and active for ${username}`, {
          state,
          connectionState: pcState
        });
        return;
      }
      
      // אם החיבור נכשל, נסה שוב (עם retry limit)
      if (pcState === 'failed' || pcState === 'disconnected') {
        const retryCount = this.failedConnections.get(userId) || 0;
        if (retryCount >= this.maxRetries) {
          logger.warn('ConnectionManager', `Max retries reached for ${username}, giving up`, {
            retryCount,
            maxRetries: this.maxRetries
          });
          return;
        }
        
        logger.info('ConnectionManager', `Previous connection failed for ${username}, retrying...`, {
          retryCount: retryCount + 1,
          maxRetries: this.maxRetries
        });
        
        // הסרת החיבור הישן
        this.removeConnection(userId);
      }
    }

    // בדיקה אם צריך ליזום חיבור
    const shouldInitiate = shouldInitiateConnection(this.currentUserId!, userId);
    logger.info('ConnectionManager', `Should I initiate connection to ${username}? ${shouldInitiate}`, {
      myUserId: this.currentUserId?.substring(0, 8),
      theirUserId: userId.substring(0, 8),
      comparison: this.currentUserId! < userId ? 'I am smaller (initiate)' : 'They are smaller (wait)'
    });

    if (shouldInitiate) {
      logger.info('ConnectionManager', `✅ I will initiate connection to ${username}`);
      await this.createConnection(userId, username);
    } else {
      logger.info('ConnectionManager', `⏸️ Waiting for ${username} to initiate connection (they should send OFFER)`);
    }
  }

  /**
   * יצירת peer connection
   */
  async createConnection(userId: string, username: string) {
    const existingConnection = this.connections.get(userId);
    if (existingConnection) {
      logger.debug('ConnectionManager', `Connection already exists for ${username}`, {
        state: existingConnection.state,
        signalingState: existingConnection.pc.signalingState,
        connectionState: existingConnection.pc.connectionState
      });
      return;
    }

    logger.info('ConnectionManager', `🔄 Creating connection to ${username}`, { userId });

    try {
      logger.debug('ConnectionManager', `Initializing RTCPeerConnection for ${username}`);
      const pc = new RTCPeerConnection(RTC_CONFIGURATION);
      logger.debug('ConnectionManager', `✅ RTCPeerConnection created`, { 
        iceGatheringState: pc.iceGatheringState,
        connectionState: pc.connectionState 
      });

      const connectionData: PeerConnectionData = {
        pc,
        userId,
        username,
        state: ConnectionStates.CREATING,
        remoteStream: null
      };

      this.connections.set(userId, connectionData);

      // הוספת local tracks
      if (this.localStream) {
        const tracks = this.localStream.getTracks();
        logger.debug('ConnectionManager', `Adding ${tracks.length} local tracks to ${username}`);
        tracks.forEach(track => {
          pc.addTrack(track, this.localStream!);
          logger.debug('ConnectionManager', `✅ Added ${track.kind} track (enabled: ${track.enabled})`);
        });
      } else {
        logger.error('ConnectionManager', `❌ No local stream available for ${username}!`);
      }

      // Event handlers
      logger.debug('ConnectionManager', `Setting up event handlers for ${username}`);
      pc.onicecandidate = (event) => this.handleIceCandidate(event, userId, username);
      pc.ontrack = (event) => this.handleTrack(event, userId, username);
      pc.onconnectionstatechange = () => this.handleConnectionStateChange(pc, userId, username);
      pc.onsignalingstatechange = () => {
        logger.debug('ConnectionManager', `📡 Signaling state changed: ${pc.signalingState}`, { username });
      };
      pc.onicegatheringstatechange = () => {
        logger.debug('ConnectionManager', `🧊 ICE gathering state: ${pc.iceGatheringState}`, { username });
      };
      pc.oniceconnectionstatechange = () => {
        logger.debug('ConnectionManager', `❄️ ICE connection state: ${pc.iceConnectionState}`, { username });
      };
      logger.debug('ConnectionManager', `✅ Event handlers set for ${username}`);

      // יצירת offer
      logger.debug('ConnectionManager', `Creating OFFER for ${username}`, {
        signalingState: pc.signalingState
      });
      const offer = await pc.createOffer(OFFER_OPTIONS);
      logger.debug('ConnectionManager', `OFFER created, setting local description`, {
        offerType: offer.type
      });
      await pc.setLocalDescription(offer);
      logger.debug('ConnectionManager', `Local description set`, {
        signalingState: pc.signalingState
      });

      // המתנה ל-ICE gathering
      await this.waitForIceGathering(pc, username);

      logger.info('ConnectionManager', `Sending offer to ${username}`);

      // שליחת offer
      if (this.onSignalingMessage) {
        logger.info('ConnectionManager', `📤 Sending OFFER to ${username}`);
        this.onSignalingMessage({
          type: MessageTypes.OFFER,
          data: {
            offer: pc.localDescription,
            to_user_id: userId
          }
        });
        logger.debug('ConnectionManager', `✅ OFFER sent successfully`);
      } else {
        logger.error('ConnectionManager', `❌ onSignalingMessage callback not set!`);
      }

    } catch (error) {
      logger.error('ConnectionManager', `Failed to create connection to ${username}`, error);
      this.removeConnection(userId);
    }
  }

  /**
   * טיפול ב-offer שהתקבל
   */
  async handleOffer(fromUserId: string, fromUsername: string, offer: RTCSessionDescriptionInit) {
    logger.info('ConnectionManager', `📥 Received OFFER from ${fromUsername}`, { 
      fromUserId: fromUserId.substring(0, 8),
      fromUsername 
    });

    try {
      let connectionData = this.connections.get(fromUserId);

      // טיפול ב-glare: אם שני הצדדים שלחו offer
      if (connectionData && connectionData.pc.signalingState === 'have-local-offer') {
        logger.warn('ConnectionManager', `⚠️ GLARE detected with ${fromUsername}! Both sent OFFER`, {
          ourState: connectionData.pc.signalingState
        });

        // קובע מי זוכה לפי shouldInitiateConnection
        const weWin = shouldInitiateConnection(this.currentUserId!, fromUserId);
        
        if (weWin) {
          logger.info('ConnectionManager', `🏆 We win glare - ignoring OFFER from ${fromUsername}`);
          return; // נתעלם מה-OFFER שלהם, הם יקבלו את שלנו
        } else {
          logger.info('ConnectionManager', `❌ They win glare - restarting connection with ${fromUsername}`);
          // הם מנצחים - נאתחל את החיבור ונענה לשלהם
          this.removeConnection(fromUserId);
          connectionData = undefined;
        }
      }

      if (!connectionData) {
        // יצירת PC חדש
        logger.info('ConnectionManager', `Creating new connection for incoming OFFER from ${fromUsername}`);
        const pc = new RTCPeerConnection(RTC_CONFIGURATION);

        connectionData = {
          pc,
          userId: fromUserId,
          username: fromUsername,
          state: ConnectionStates.CONNECTING,
          remoteStream: null
        };

        this.connections.set(fromUserId, connectionData);

        // הוספת tracks
        if (this.localStream) {
          const tracks = this.localStream.getTracks();
          logger.debug('ConnectionManager', `Adding ${tracks.length} tracks for ${fromUsername}`);
          tracks.forEach(track => {
            pc.addTrack(track, this.localStream!);
            logger.debug('ConnectionManager', `✅ Added ${track.kind} track`);
          });
        } else {
          logger.error('ConnectionManager', `❌ No local stream available!`);
        }

        // Event handlers
        logger.debug('ConnectionManager', `Setting up event handlers for ${fromUsername}`);
        pc.onicecandidate = (event) => this.handleIceCandidate(event, fromUserId, fromUsername);
        pc.ontrack = (event) => this.handleTrack(event, fromUserId, fromUsername);
        pc.onconnectionstatechange = () => this.handleConnectionStateChange(pc, fromUserId, fromUsername);
        pc.onsignalingstatechange = () => {
          logger.debug('ConnectionManager', `📡 Signaling state changed: ${pc.signalingState}`, { fromUsername });
        };
        pc.onicegatheringstatechange = () => {
          logger.debug('ConnectionManager', `🧊 ICE gathering state: ${pc.iceGatheringState}`, { fromUsername });
        };
        pc.oniceconnectionstatechange = () => {
          logger.debug('ConnectionManager', `❄️ ICE connection state: ${pc.iceConnectionState}`, { fromUsername });
        };
      }

      const pc = connectionData.pc;

      // קבלת offer
      logger.debug('ConnectionManager', `Setting remote description (offer) for ${fromUsername}`);
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      logger.debug('ConnectionManager', `✅ Remote description set for ${fromUsername}`);

      // יצירת answer
      logger.debug('ConnectionManager', `Creating answer for ${fromUsername}`);
      const answer = await pc.createAnswer(ANSWER_OPTIONS);
      await pc.setLocalDescription(answer);
      logger.debug('ConnectionManager', `✅ Local description (answer) set for ${fromUsername}`);

      // המתנה ל-ICE gathering
      logger.debug('ConnectionManager', `Waiting for ICE gathering for ${fromUsername}`);
      await this.waitForIceGathering(pc, fromUsername);
      logger.debug('ConnectionManager', `✅ ICE gathering complete for ${fromUsername}`);

      logger.info('ConnectionManager', `Preparing to send answer to ${fromUsername}`);

      // שליחת answer
      if (this.onSignalingMessage) {
        logger.info('ConnectionManager', `📤 Sending ANSWER to ${fromUsername}`);
        this.onSignalingMessage({
          type: MessageTypes.ANSWER,
          data: {
            answer: pc.localDescription,
            to_user_id: fromUserId
          }
        });
        logger.debug('ConnectionManager', `✅ ANSWER sent successfully`);
      } else {
        logger.error('ConnectionManager', `❌ onSignalingMessage callback not set!`);
      }

      // עיבוד pending ICE candidates
      await this.processPendingIceCandidates(fromUserId);

    } catch (error) {
      logger.error('ConnectionManager', `❌ Failed to handle offer from ${fromUsername}`, error);
    }
  }

  /**
   * טיפול ב-answer שהתקבל
   */
  async handleAnswer(fromUserId: string, fromUsername: string, answer: RTCSessionDescriptionInit) {
    logger.info('ConnectionManager', `📥 Received ANSWER from ${fromUsername}`, { fromUserId });

    const connectionData = this.connections.get(fromUserId);
    if (!connectionData) {
      logger.warn('ConnectionManager', `❌ No connection found for answer from ${fromUsername}`);
      return;
    }

    const pc = connectionData.pc;

    // בדיקת signaling state - חייב להיות have-local-offer כדי לקבל answer
    if (pc.signalingState !== 'have-local-offer') {
      logger.error('ConnectionManager', `❌ Cannot accept ANSWER in state: ${pc.signalingState}`, {
        fromUsername,
        expectedState: 'have-local-offer',
        currentState: pc.signalingState
      });
      // אם אנחנו ב-stable, זה אומר שכנראה קיבלנו offer מהם והם ענו לנו גם
      // במקרה הזה נתעלם מה-answer
      return;
    }

    try {
      logger.debug('ConnectionManager', `Setting remote description (answer) for ${fromUsername}`, {
        signalingState: pc.signalingState
      });
      await pc.setRemoteDescription(new RTCSessionDescription(answer));
      logger.info('ConnectionManager', `✅ Answer processed from ${fromUsername}`, {
        newSignalingState: pc.signalingState
      });

      // עיבוד pending ICE candidates
      await this.processPendingIceCandidates(fromUserId);

    } catch (error) {
      logger.error('ConnectionManager', `❌ Failed to handle answer from ${fromUsername}`, error);
    }
  }

  /**
   * טיפול ב-ICE candidate שהתקבל
   */
  async handleIceCandidate(fromUserId: string, fromUsername: string, candidate: RTCIceCandidateInit) {
    logger.debug('ConnectionManager', `🧊 Received ICE candidate from ${fromUsername}`, {
      type: candidate.type,
      protocol: candidate.protocol,
      address: candidate.address
    });

    const connectionData = this.connections.get(fromUserId);
    if (!connectionData) {
      logger.debug('ConnectionManager', `❌ No connection for ICE candidate from ${fromUsername}`);
      return;
    }

    const pc = connectionData.pc;

    // בדיקה אם remote description כבר קיים
    if (!pc.remoteDescription) {
      // שמירה ב-pending
      if (!this.pendingIceCandidates.has(fromUserId)) {
        this.pendingIceCandidates.set(fromUserId, []);
      }
      this.pendingIceCandidates.get(fromUserId)!.push(new RTCIceCandidate(candidate));
      logger.debug('ConnectionManager', `⏸️ ICE candidate buffered for ${fromUsername} (no remote description yet)`, {
        pending: this.pendingIceCandidates.get(fromUserId)!.length
      });
      return;
    }

    try {
      await pc.addIceCandidate(new RTCIceCandidate(candidate));
      logger.debug('ConnectionManager', `✅ ICE candidate added from ${fromUsername}`);
    } catch (error) {
      logger.warn('ConnectionManager', `❌ Failed to add ICE candidate from ${fromUsername}`, error);
    }
  }

  /**
   * עיבוד pending ICE candidates
   */
  private async processPendingIceCandidates(userId: string) {
    const pending = this.pendingIceCandidates.get(userId);
    if (!pending || pending.length === 0) {
      logger.debug('ConnectionManager', `No pending ICE candidates for user ${userId}`);
      return;
    }

    const connectionData = this.connections.get(userId);
    if (!connectionData) {
      logger.warn('ConnectionManager', `❌ No connection data when processing pending ICE candidates`);
      return;
    }

    logger.info('ConnectionManager', `🧊 Processing ${pending.length} pending ICE candidates for ${connectionData.username}`);

    for (const candidate of pending) {
      try {
        await connectionData.pc.addIceCandidate(candidate);
        logger.debug('ConnectionManager', `✅ Pending ICE candidate added`);
      } catch (error) {
        logger.warn('ConnectionManager', `❌ Failed to add pending ICE candidate`, error);
      }
    }

    this.pendingIceCandidates.delete(userId);
    logger.debug('ConnectionManager', `Pending ICE candidates cleared for ${connectionData.username}`);
  }

  /**
   * טיפול ב-ICE candidate מקומי
   */
  private handleIceCandidate(event: RTCPeerConnectionIceEvent, userId: string, username: string) {
    if (!event.candidate) {
      logger.debug('ConnectionManager', `ICE gathering finished for ${username}`);
      return;
    }

    logger.debug('ConnectionManager', `🧊 Sending ICE candidate to ${username}`);

    if (this.onSignalingMessage) {
      this.onSignalingMessage({
        type: MessageTypes.ICE_CANDIDATE,
        data: {
          candidate: event.candidate,
          to_user_id: userId
        }
      });
      logger.debug('ConnectionManager', `✅ ICE candidate sent to ${username}`);
    } else {
      logger.error('ConnectionManager', `❌ onSignalingMessage callback not set!`);
    }
  }

  /**
   * טיפול ב-track מרוחק
   */
  private handleTrack(event: RTCTrackEvent, userId: string, username: string) {
    logger.info('ConnectionManager', `🎥 Received ${event.track.kind} track from ${username}`, {
      trackId: event.track.id,
      enabled: event.track.enabled,
      readyState: event.track.readyState,
      streamsCount: event.streams?.length || 0,
      userId: userId.substring(0, 8)
    });

    const connectionData = this.connections.get(userId);
    if (!connectionData) {
      logger.error('ConnectionManager', `❌ No connection data for track from ${username}`, {
        userId: userId.substring(0, 8),
        availableConnections: Array.from(this.connections.keys()).map(id => id.substring(0, 8))
      });
      return;
    }

    // אם יש streams ב-event, נשתמש בהם
    if (event.streams && event.streams.length > 0) {
      const remoteStream = event.streams[0];
      connectionData.remoteStream = remoteStream;

      logger.info('ConnectionManager', `✅ Remote stream set for ${username}`, {
        streamId: remoteStream.id,
        trackCount: remoteStream.getTracks().length,
        tracks: remoteStream.getTracks().map(t => `${t.kind}:${t.enabled}`),
        userId: userId.substring(0, 8)
      });

      if (this.onRemoteStream) {
        this.onRemoteStream(userId, username, remoteStream);
        logger.debug('ConnectionManager', `onRemoteStream callback invoked for ${username}`);
      } else {
        logger.error('ConnectionManager', `❌ onRemoteStream callback not set!`);
      }
    } else if (event.track) {
      // אם אין streams אבל יש track, ניצור stream חדש
      logger.warn('ConnectionManager', `No streams in track event from ${username}, creating new stream`, {
        trackKind: event.track.kind,
        trackId: event.track.id
      });
      
      // יצירת stream חדש מה-track
      const remoteStream = new MediaStream([event.track]);
      connectionData.remoteStream = remoteStream;

      logger.info('ConnectionManager', `✅ Created remote stream from track for ${username}`, {
        streamId: remoteStream.id,
        trackCount: remoteStream.getTracks().length
      });

      if (this.onRemoteStream) {
        this.onRemoteStream(userId, username, remoteStream);
        logger.debug('ConnectionManager', `onRemoteStream callback invoked for ${username} (from track)`);
      }
    } else {
      logger.warn('ConnectionManager', `No streams or tracks in track event from ${username}`, {
        userId: userId.substring(0, 8),
        eventStreams: event.streams?.length || 0,
        eventTrack: !!event.track
      });
    }
  }

  /**
   * טיפול בשינוי connection state
   */
  private handleConnectionStateChange(pc: RTCPeerConnection, userId: string, username: string) {
    const connectionData = this.connections.get(userId);
    
    // אם אין connectionData, לא נוכל לעדכן את המצב
    if (!connectionData) {
      logger.warn('ConnectionManager', `❌ No connection data found for userId ${userId.substring(0, 8)} in state change handler`);
      return;
    }

    // השתמש ב-username מה-connectionData אם הפרמטר הוא "Unknown"
    const actualUsername = username !== 'Unknown' ? username : connectionData.username;

    logger.info('ConnectionManager', `🔄 Connection state changed for ${actualUsername}`, {
      userId: userId.substring(0, 8),
      connectionState: pc.connectionState,
      iceConnectionState: pc.iceConnectionState,
      iceGatheringState: pc.iceGatheringState,
      signalingState: pc.signalingState
    });

    switch (pc.connectionState) {
      case 'connecting':
        connectionData.state = ConnectionStates.CONNECTING;
        logger.debug('ConnectionManager', `⏳ Connecting to ${actualUsername}...`);
        break;
      case 'connected':
        connectionData.state = ConnectionStates.CONNECTED;
        // איפוס retry count כשהחיבור מצליח
        this.failedConnections.delete(userId);
        logger.info('ConnectionManager', `✅ Successfully connected to ${actualUsername}! 🎉`, {
          userId: userId.substring(0, 8),
          connectionState: pc.connectionState,
          iceConnectionState: pc.iceConnectionState
        });
        break;
      case 'failed':
        connectionData.state = ConnectionStates.FAILED;
        
        // עדכון retry count
        const retryCount = (this.failedConnections.get(userId) || 0) + 1;
        this.failedConnections.set(userId, retryCount);
        
        logger.error('ConnectionManager', `❌ Connection FAILED to ${actualUsername}`, {
          userId: userId.substring(0, 8),
          iceConnectionState: pc.iceConnectionState,
          iceGatheringState: pc.iceGatheringState,
          signalingState: pc.signalingState,
          connectionState: pc.connectionState,
          retryCount,
          maxRetries: this.maxRetries
        });
        
        // ננסה להבין למה נכשל
        if (pc.iceConnectionState === 'failed') {
          logger.error('ConnectionManager', `ICE connection failed for ${actualUsername} - possible network/firewall issue`);
        }
        
        // ניסיון חיבור מחדש (אם לא הגענו למקסימום)
        if (retryCount < this.maxRetries) {
          logger.info('ConnectionManager', `🔄 Will retry connection to ${actualUsername} in 2 seconds...`, {
            retryCount,
            maxRetries: this.maxRetries
          });
          
          // ניסיון חיבור מחדש אחרי 2 שניות
          setTimeout(() => {
            // בדיקה שהמשתמש עדיין קיים
            if (this.connections.has(userId)) {
              logger.info('ConnectionManager', `🔄 Retrying connection to ${actualUsername}`);
              this.handleUserJoined(userId, actualUsername).catch(error => {
                logger.error('ConnectionManager', `❌ Retry failed for ${actualUsername}`, error);
              });
            }
          }, 2000);
        } else {
          logger.error('ConnectionManager', `❌ Max retries reached for ${actualUsername}, giving up`);
        }
        break;
      case 'disconnected':
        connectionData.state = ConnectionStates.DISCONNECTED;
        logger.warn('ConnectionManager', `⚠️ Disconnected from ${actualUsername}`);
        break;
      case 'closed':
        connectionData.state = ConnectionStates.DISCONNECTED;
        logger.info('ConnectionManager', `Connection closed with ${actualUsername}`);
        break;
    }
  }

  /**
   * המתנה ל-ICE gathering
   */
  private async waitForIceGathering(pc: RTCPeerConnection, username: string): Promise<void> {
    if (pc.iceGatheringState === 'complete') {
      logger.debug('ConnectionManager', `ICE already gathered for ${username}`);
      return;
    }

    logger.debug('ConnectionManager', `⏳ Waiting for ICE gathering for ${username}...`, {
      currentState: pc.iceGatheringState
    });

    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        logger.warn('ConnectionManager', `⚠️ ICE gathering timeout for ${username} (${ICE_GATHERING_TIMEOUT}ms)`);
        pc.removeEventListener('icegatheringstatechange', checkState);
        resolve();
      }, ICE_GATHERING_TIMEOUT);

      const checkState = () => {
        logger.debug('ConnectionManager', `ICE gathering state: ${pc.iceGatheringState}`, { username });
        if (pc.iceGatheringState === 'complete') {
          clearTimeout(timeout);
          pc.removeEventListener('icegatheringstatechange', checkState);
          logger.debug('ConnectionManager', `✅ ICE gathering complete for ${username}`);
          resolve();
        }
      };

      pc.addEventListener('icegatheringstatechange', checkState);
      checkState(); // בדיקה מיידית
    });
  }

  /**
   * טיפול במשתמש שעזב
   */
  handleUserLeft(userId: string) {
    logger.info('ConnectionManager', 'User left, removing connection', { userId });
    this.removeConnection(userId);
  }

  /**
   * הסרת connection
   */
  removeConnection(userId: string) {
    const connectionData = this.connections.get(userId);
    if (!connectionData) return;

    logger.info('ConnectionManager', `Removing connection: ${connectionData.username}`);

    try {
      connectionData.pc.close();
    } catch (error) {
      logger.warn('ConnectionManager', 'Error closing peer connection', error);
    }

    this.connections.delete(userId);
    this.pendingIceCandidates.delete(userId);
    // לא מוחקים את failedConnections כאן - זה נשמר למידע על retries
  }

  /**
   * הסרת כל החיבורים
   */
  removeAllConnections() {
    logger.info('ConnectionManager', 'Removing all connections');
    
    for (const [userId, _] of this.connections) {
      this.removeConnection(userId);
    }
    
    // ניקוי גם את failedConnections
    this.failedConnections.clear();
  }

  /**
   * קבלת כל החיבורים
   */
  getAllConnections() {
    return Array.from(this.connections.values());
  }
}
