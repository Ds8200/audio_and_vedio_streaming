/**
 * CallScreen Hook
 */

import { useState } from 'react';
import { WebSocketStates } from '@/app/enums';
import { logger } from '@/app/utils';

interface User {
  user_id: string;
  username: string;
}

interface RemoteUser {
  userId: string;
  username: string;
  stream: MediaStream;
}

interface UseCallScreenProps {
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

export function useCallScreen(props: UseCallScreenProps) {
  const [isUsersMenuOpen, setIsUsersMenuOpen] = useState(false);

  const toggleUsersMenu = () => {
    setIsUsersMenuOpen(!isUsersMenuOpen);
  };

  const closeUsersMenu = () => {
    setIsUsersMenuOpen(false);
  };

  // מספר משתתפים (ללא עצמי)
  const usersCount = props.users.filter(u => u.user_id !== props.currentUserId).length;
  
  logger.info('CallScreen', `👥 Users count calculation`, {
    usersCount,
    totalUsers: props.users.length,
    currentUserId: props.currentUserId?.substring(0, 8) || 'NOT SET',
    users: props.users.map(u => ({
      id: u.user_id?.substring(0, 8),
      name: u.username,
      isMe: u.user_id === props.currentUserId ? '✅ ME' : '❌ OTHER'
    }))
  });

  return {
    isUsersMenuOpen,
    usersCount,
    toggleUsersMenu,
    closeUsersMenu
  };
}
