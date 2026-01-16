/**
 * VideoWrapper Hook
 */

import { useEffect, useRef } from 'react';
import { logger } from '@/app/utils';

interface UseVideoWrapperProps {
  stream: MediaStream | null;
  userId: string;
  username: string;
}

export function useVideoWrapper({ stream, userId, username }: UseVideoWrapperProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
      logger.debug('VideoWrapper', `Stream set for ${username}`, { userId });
    }

    return () => {
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, [stream, userId, username]);

  return {
    videoRef
  };
}
