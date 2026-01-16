/**
 * קבועים גלובליים של האפליקציה
 */

// ===============================================
// קבועי זמן (Timeouts)
// ===============================================

export const PC_TIMEOUT = 30000; // 30 שניות
export const ICE_GATHERING_TIMEOUT = 3000; // 3 שניות
export const DISCONNECT_TIMEOUT = 10000; // 10 שניות
export const ICE_SEND_DELAY = 10;
export const ICE_FLUSH_DELAY = 100;
export const WEBSOCKET_PING_INTERVAL = 15000; // 15 שניות

// ===============================================
// קבועי Reconnect
// ===============================================

export const MAX_RECONNECT_ATTEMPTS = 10;
export const INITIAL_RECONNECT_DELAY = 1000; // 1 שנייה
export const MAX_RECONNECT_DELAY = 30000; // 30 שניות
export const SESSION_TTL = 24 * 60 * 60 * 1000; // 24 שעות

// ===============================================
// קבועי Rate Limiting
// ===============================================

export const RATE_LIMITS = {
  ice_candidate: { max: 100, window: 60000 },
  offer: { max: 10, window: 60000 },
  answer: { max: 10, window: 60000 },
  ping: { max: 5, window: 60000 }
};

// ===============================================
// קבועי Logger
// ===============================================

export const MAX_LOGS = 1000;

export enum LogLevels {
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error'
}

// ===============================================
// קבועי UI
// ===============================================

export const NOTIFICATION_DURATION = 3000; // 3 שניות
export const MAX_USERS_DISPLAY = 100;

// ===============================================
// קבועי LocalStorage
// ===============================================

export const STORAGE_KEYS = {
  SESSION: 'webrtc_session',
  SETTINGS: 'webrtc_settings',
  DEBUG: 'webrtc_debug_enabled'
};

// ===============================================
// קבועי WebRTC
// ===============================================

export const ICE_CANDIDATE_POOL_SIZE = 10;
export const ICE_TRANSPORT_POLICY = 'all';
export const BUNDLE_POLICY = 'max-bundle';
export const RTCP_MUX_POLICY = 'require';

// ===============================================
// WebRTC Configuration
// ===============================================

export const RTC_CONFIGURATION: RTCConfiguration = {
  iceServers: [
    {
      urls: [
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302',
        'stun:stun2.l.google.com:19302',
        'stun:stun3.l.google.com:19302',
        'stun:stun4.l.google.com:19302'
      ]
    }
  ],
  iceCandidatePoolSize: ICE_CANDIDATE_POOL_SIZE,
  iceTransportPolicy: ICE_TRANSPORT_POLICY as RTCIceTransportPolicy,
  bundlePolicy: BUNDLE_POLICY as RTCBundlePolicy,
  rtcpMuxPolicy: RTCP_MUX_POLICY as RTCRtcpMuxPolicy
};

export const OFFER_OPTIONS: RTCOfferOptions = {
  offerToReceiveAudio: true,
  offerToReceiveVideo: true,
  iceRestart: false
};

export const ANSWER_OPTIONS: RTCAnswerOptions = {};

export const ICE_RESTART_OPTIONS: RTCOfferOptions = {
  iceRestart: true
};

export const MEDIA_CONSTRAINTS: MediaStreamConstraints = {
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true
  },
  video: {
    width: { ideal: 1280 },
    height: { ideal: 720 },
    facingMode: 'user'
  }
};
