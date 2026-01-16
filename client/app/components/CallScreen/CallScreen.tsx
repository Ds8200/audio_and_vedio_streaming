/**
 * CallScreen Component
 */

'use client';

import './CallScreen.scss';
import { useCallScreen } from './useCallScreen';
import { Header } from '../Header/Header';
import { VideoGrid } from '../VideoGrid/VideoGrid';
import { Controls } from '../Controls/Controls';
import { UsersMenu } from '../UsersMenu/UsersMenu';
import { WebSocketStates } from '@/app/enums';

interface User {
  user_id: string;
  username: string;
}

interface RemoteUser {
  userId: string;
  username: string;
  stream: MediaStream;
}

interface CallScreenProps {
  visible: boolean;
  connectionState: WebSocketStates;
  users: User[];
  currentUserId: string | null;
  currentUsername: string;
  localStream: MediaStream | null;
  remoteUsers: Map<string, RemoteUser>;
  onToggleMute: (muted: boolean) => void;
  onToggleVideo: (enabled: boolean) => void;
  onLeave: () => void;
}

export function CallScreen(props: CallScreenProps) {
  const {
    isUsersMenuOpen,
    usersCount,
    toggleUsersMenu,
    closeUsersMenu
  } = useCallScreen(props);

  if (!props.visible) return null;

  return (
    <div className="call-screen">
      <Header
        connectionState={props.connectionState}
        usersCount={usersCount}
        onUsersMenuClick={toggleUsersMenu}
      />

      <VideoGrid
        localStream={props.localStream}
        currentUsername={props.currentUsername}
        remoteUsers={props.remoteUsers}
      />

      <Controls
        onToggleMute={props.onToggleMute}
        onToggleVideo={props.onToggleVideo}
        onLeave={props.onLeave}
      />

      <UsersMenu
        users={props.users}
        currentUserId={props.currentUserId}
        isOpen={isUsersMenuOpen}
        onToggle={toggleUsersMenu}
        onClose={closeUsersMenu}
      />
    </div>
  );
}
