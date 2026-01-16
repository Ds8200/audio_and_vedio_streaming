/**
 * Controls Hook
 */

import { useState } from 'react';
import { logger } from '@/app/utils';

interface UseControlsProps {
  onToggleMute: (muted: boolean) => void;
  onToggleVideo: (enabled: boolean) => void;
  onLeave: () => void;
}

export function useControls({ onToggleMute, onToggleVideo, onLeave }: UseControlsProps) {
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);

  const handleMuteClick = () => {
    const newMuted = !isMuted;
    setIsMuted(newMuted);
    onToggleMute(newMuted);
    logger.info('Controls', `Audio ${newMuted ? 'muted' : 'unmuted'}`);
  };

  const handleVideoClick = () => {
    const newEnabled = !isVideoEnabled;
    setIsVideoEnabled(newEnabled);
    onToggleVideo(newEnabled);
    logger.info('Controls', `Video ${newEnabled ? 'enabled' : 'disabled'}`);
  };

  const handleLeaveClick = () => {
    if (confirm('האם אתה בטוח שברצונך לעזוב את השיחה?')) {
      logger.info('Controls', 'User confirmed leave');
      onLeave();
    }
  };

  return {
    isMuted,
    isVideoEnabled,
    handleMuteClick,
    handleVideoClick,
    handleLeaveClick
  };
}
