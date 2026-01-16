/**
 * VideoGrid Hook
 */

import { useState, useEffect } from 'react';
import { logger } from '@/app/utils';

interface RemoteUser {
  userId: string;
  username: string;
  stream: MediaStream;
}

interface UseVideoGridProps {
  remoteUsers: Map<string, RemoteUser>;
}

export function useVideoGrid({ remoteUsers }: UseVideoGridProps) {
  const [users, setUsers] = useState<RemoteUser[]>([]);

  useEffect(() => {
    // המרת Map למערך
    const usersArray = Array.from(remoteUsers.values());
    
    // בדיקה לכפילויות (לפי userId)
    const uniqueUsers = new Map<string, RemoteUser>();
    const duplicates: string[] = [];
    
    usersArray.forEach(user => {
      if (uniqueUsers.has(user.userId)) {
        duplicates.push(user.userId);
        logger.warn('VideoGrid', `⚠️ Duplicate user found: ${user.username}`, {
          userId: user.userId?.substring(0, 8),
          existingUsername: uniqueUsers.get(user.userId)?.username,
          newUsername: user.username
        });
        // נשמור את ה-stream החדש יותר (אם יש)
        const existing = uniqueUsers.get(user.userId)!;
        if (user.stream && user.stream.getTracks().length > 0) {
          uniqueUsers.set(user.userId, user);
        }
      } else {
        uniqueUsers.set(user.userId, user);
      }
    });
    
    const finalUsers = Array.from(uniqueUsers.values());
    setUsers(finalUsers);
    
    logger.info('VideoGrid', `🎥 Remote users updated`, {
      totalReceived: usersArray.length,
      uniqueCount: finalUsers.length,
      duplicatesFound: duplicates.length,
      users: finalUsers.map(u => ({
        id: u.userId?.substring(0, 8),
        name: u.username,
        hasStream: !!u.stream,
        trackCount: u.stream?.getTracks().length || 0,
        streamId: u.stream?.id,
        videoTrack: u.stream?.getVideoTracks().length || 0,
        audioTrack: u.stream?.getAudioTracks().length || 0
      }))
    });
    
    if (duplicates.length > 0) {
      logger.warn('VideoGrid', `⚠️ Found ${duplicates.length} duplicate users, filtered out`);
    }
  }, [remoteUsers]);

  return {
    users
  };
}
