/**
 * UsersMenu Hook
 */

import { useState, useEffect } from 'react';
import { logger } from '@/app/utils';

interface User {
  user_id: string;
  username: string;
}

interface UseUsersMenuProps {
  users: User[];
  currentUserId: string | null;
}

export function useUsersMenu({ users, currentUserId }: UseUsersMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  // סינון משתמשים (ללא המשתמש הנוכחי)
  const filteredUsers = users.filter(user => user.user_id !== currentUserId);

  // Logging לבדיקה
  useEffect(() => {
    logger.info('UsersMenu', '👥 Users menu - filtering calculation', {
      totalUsers: users.length,
      currentUserId: currentUserId?.substring(0, 8) || 'NOT SET',
      filteredCount: filteredUsers.length,
      allUsers: users.map(u => ({
        id: u.user_id?.substring(0, 8),
        name: u.username,
        isMe: u.user_id === currentUserId ? '✅ ME (FILTERED OUT)' : '❌ OTHER (SHOWN)'
      })),
      filteredUsers: filteredUsers.map(u => ({
        id: u.user_id?.substring(0, 8),
        name: u.username
      }))
    });
    
    if (filteredUsers.length !== users.length - 1 && users.length > 0) {
      logger.error('UsersMenu', '❌ FILTER ERROR: Expected to filter out exactly 1 user (me)!', {
        expected: users.length - 1,
        actual: filteredUsers.length,
        currentUserId: currentUserId?.substring(0, 8)
      });
    }
  }, [users, currentUserId, filteredUsers]);

  const toggleMenu = () => {
    setIsOpen(!isOpen);
  };

  const closeMenu = () => {
    setIsOpen(false);
  };

  const selectUser = (userId: string) => {
    setSelectedUserId(userId);
  };

  return {
    isOpen,
    selectedUserId,
    filteredUsers,
    toggleMenu,
    closeMenu,
    selectUser
  };
}
