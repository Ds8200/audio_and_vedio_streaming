/**
 * UsersMenu Component
 */

'use client';

import './UsersMenu.scss';
import { useUsersMenu } from './useUsersMenu';

interface User {
  user_id: string;
  username: string;
}

interface UsersMenuProps {
  users: User[];
  currentUserId: string | null;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
}

export function UsersMenu({ users, currentUserId, isOpen, onToggle, onClose }: UsersMenuProps) {
  const {
    selectedUserId,
    filteredUsers,
    selectUser
  } = useUsersMenu({ users, currentUserId });

  return (
    <div className={`users-menu ${isOpen ? 'open' : ''}`}>
      <div className="users-menu-header">
        <h3>משתתפים</h3>
        <button className="close-menu" onClick={onClose}>
          ✕
        </button>
      </div>

      <div className="users-menu-list">
        {filteredUsers.length > 0 ? (
          filteredUsers.map((user) => (
            <div
              key={user.user_id}
              className={`user-item ${selectedUserId === user.user_id ? 'selected' : ''}`}
              onClick={() => selectUser(user.user_id)}
            >
              {user.username}
            </div>
          ))
        ) : (
          <div className="no-users">אין משתתפים נוספים</div>
        )}
      </div>
    </div>
  );
}
