/**
 * WebRTCApp - הקומפוננטה הראשית
 */

'use client';

import './WebRTCApp.scss';
import { useWebRTCApp } from './useWebRTCApp';
import { LoginScreen } from '../LoginScreen/LoginScreen';
import { CallScreen } from '../CallScreen/CallScreen';
import { Notification } from '../Notification/Notification';

export function WebRTCApp() {
  const {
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
    handleToggleVideo
  } = useWebRTCApp();

  return (
    <div className="webrtc-app">
      <LoginScreen
        visible={currentScreen === 'login'}
        onJoin={handleJoin}
      />

      <CallScreen
        visible={currentScreen === 'call'}
        connectionState={connectionState}
        users={users}
        currentUserId={currentUserId}
        currentUsername={currentUsername}
        localStream={localStream}
        remoteUsers={remoteUsers}
        onToggleMute={handleToggleMute}
        onToggleVideo={handleToggleVideo}
        onLeave={handleLeave}
      />

      {/* Notifications */}
      {notifications.map((notification) => (
        <Notification
          key={notification.id}
          {...notification}
          onClose={() => {}}
        />
      ))}
    </div>
  );
}
