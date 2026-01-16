/**
 * מצבי Connection
 */
export enum ConnectionStates {
  NEW = 'new',
  CREATING = 'creating',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  DISCONNECTED = 'disconnected',
  FAILED = 'failed',
  CLOSED = 'closed'
}
