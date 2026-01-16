/**
 * VideoGrid Component
 */

'use client';

import './VideoGrid.scss';
import { useVideoGrid } from './useVideoGrid';
import { VideoWrapper } from '../VideoWrapper/VideoWrapper';

interface RemoteUser {
  userId: string;
  username: string;
  stream: MediaStream;
}

interface VideoGridProps {
  localStream: MediaStream | null;
  currentUsername: string;
  remoteUsers: Map<string, RemoteUser>;
}

export function VideoGrid({ localStream, currentUsername, remoteUsers }: VideoGridProps) {
  const { users } = useVideoGrid({ remoteUsers });

  return (
    <div className="videos-grid">
      {/* Local video */}
      {localStream && (
        <VideoWrapper
          stream={localStream}
          userId="local"
          username="אני"
          isLocal={true}
        />
      )}

      {/* Remote videos */}
      {users.map((user) => (
        <VideoWrapper
          key={user.userId}
          stream={user.stream}
          userId={user.userId}
          username={user.username}
        />
      ))}
    </div>
  );
}
