/**
 * Header Component
 */

'use client';

import './Header.scss';
import { useHeader } from './useHeader';
import { WebSocketStates } from '@/app/enums';

interface HeaderProps {
  connectionState: WebSocketStates;
  usersCount: number;
  onUsersMenuClick: () => void;
}

export function Header({ connectionState, usersCount, onUsersMenuClick }: HeaderProps) {
  const { statusText, handleStatusClick } = useHeader({ connectionState, usersCount });

  return (
    <div className="header">
      <div className="header-left">
        <h2>שיחת וידאו</h2>
        <span
          className={`connection-status ${connectionState}`}
          onClick={handleStatusClick}
        >
          {statusText}
        </span>
      </div>

      <button className="menu-button" onClick={onUsersMenuClick}>
        👥 משתתפים ({usersCount})
      </button>
    </div>
  );
}
