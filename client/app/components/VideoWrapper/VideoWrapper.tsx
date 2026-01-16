/**
 * VideoWrapper Component
 */

'use client';

import './VideoWrapper.scss';
import { useVideoWrapper } from './useVideoWrapper';

interface VideoWrapperProps {
  stream: MediaStream | null;
  userId: string;
  username: string;
  isLocal?: boolean;
}

export function VideoWrapper({ stream, userId, username, isLocal = false }: VideoWrapperProps) {
  const { videoRef } = useVideoWrapper({ stream, userId, username });

  return (
    <div className={`video-wrapper ${isLocal ? 'local-video' : ''}`}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isLocal}
      />
      <div className="video-label">{username}</div>
    </div>
  );
}
