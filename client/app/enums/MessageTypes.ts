/**
 * סוגי הודעות WebRTC
 */
export enum MessageTypes {
  JOIN = 'join',
  RECONNECT = 'reconnect',
  USER_JOINED = 'user_joined',
  USER_LEFT = 'user_left',
  USER_LIST = 'user_list',
  OFFER = 'offer',
  ANSWER = 'answer',
  ICE_CANDIDATE = 'ice_candidate',
  PING = 'ping',
  ERROR = 'error'
}
