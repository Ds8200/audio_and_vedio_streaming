/**
 * Header Hook
 */

import { useState } from 'react';
import { WebSocketStates } from '@/app/enums';

interface UseHeaderProps {
  connectionState: WebSocketStates;
  usersCount: number;
}

export function useHeader({ connectionState, usersCount }: UseHeaderProps) {
  const [debugClickCount, setDebugClickCount] = useState(0);

  const getStatusText = (state: WebSocketStates): string => {
    const texts = {
      [WebSocketStates.CONNECTED]: 'מחובר',
      [WebSocketStates.CONNECTING]: 'מתחבר...',
      [WebSocketStates.RECONNECTING]: 'מתחבר מחדש...',
      [WebSocketStates.DISCONNECTED]: 'מנותק',
      [WebSocketStates.ERROR]: 'שגיאת חיבור'
    };
    return texts[state] || 'לא ידוע';
  };

  const handleStatusClick = () => {
    setDebugClickCount(prev => prev + 1);
    
    // איפוס לאחר 1 שנייה
    setTimeout(() => {
      setDebugClickCount(0);
    }, 1000);

    // אם לחצו 3 פעמים - הפעל debug mode
    if (debugClickCount === 2) {
      // TODO: Toggle debug panel
      console.log('Debug mode toggled');
      setDebugClickCount(0);
    }
  };

  return {
    statusText: getStatusText(connectionState),
    handleStatusClick
  };
}
