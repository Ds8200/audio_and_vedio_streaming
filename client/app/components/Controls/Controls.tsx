/**
 * Controls Component
 */

'use client';

import './Controls.scss';
import { useControls } from './useControls';

interface ControlsProps {
  onToggleMute: (muted: boolean) => void;
  onToggleVideo: (enabled: boolean) => void;
  onLeave: () => void;
}

export function Controls({ onToggleMute, onToggleVideo, onLeave }: ControlsProps) {
  const {
    isMuted,
    isVideoEnabled,
    handleMuteClick,
    handleVideoClick,
    handleLeaveClick
  } = useControls({ onToggleMute, onToggleVideo, onLeave });

  return (
    <div className="controls">
      <button
        className={`btn-mute ${!isMuted ? 'active' : ''}`}
        onClick={handleMuteClick}
        title="כבה/הפעל מיקרופון"
      >
        <span>{isMuted ? '🔇' : '🎤'}</span>
      </button>

      <button
        className={`btn-video ${isVideoEnabled ? 'active' : ''}`}
        onClick={handleVideoClick}
        title="כבה/הדלק וידאו"
      >
        <span>{isVideoEnabled ? '📹' : '📹❌'}</span>
      </button>

      <button
        className="btn-leave"
        onClick={handleLeaveClick}
        title="עזוב שיחה"
      >
        <span>📴</span>
      </button>
    </div>
  );
}
