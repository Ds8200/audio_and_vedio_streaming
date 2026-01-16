/**
 * LoginScreen Component
 */

'use client';

import './LoginScreen.scss';
import { useLoginScreen } from './useLoginScreen';

interface LoginScreenProps {
  visible: boolean;
  onJoin: (username: string) => Promise<void>;
}

export function LoginScreen({ visible, onJoin }: LoginScreenProps) {
  const {
    username,
    error,
    isLoading,
    handleUsernameChange,
    handleSubmit,
    handleKeyPress
  } = useLoginScreen({ onJoin });

  if (!visible) return null;

  return (
    <div className="login-screen">
      <div className="login-box">
        <h1>📹 שיחת וידאו</h1>
        
        <input
          type="text"
          value={username}
          onChange={(e) => handleUsernameChange(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder="הזן שם משתמש..."
          maxLength={30}
          autoComplete="off"
          disabled={isLoading}
        />
        
        {error && <div className="error-message">{error}</div>}
        
        <button
          onClick={handleSubmit}
          disabled={isLoading || !username.trim()}
        >
          {isLoading ? 'מתחבר...' : 'הצטרף לשיחה'}
        </button>
      </div>
    </div>
  );
}
