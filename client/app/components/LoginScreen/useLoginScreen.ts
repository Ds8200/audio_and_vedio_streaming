/**
 * LoginScreen Hook
 */

import { useState } from 'react';
import { validateUsername } from '@/app/utils';

interface UseLoginScreenProps {
  onJoin: (username: string) => void;
}

export function useLoginScreen({ onJoin }: UseLoginScreenProps) {
  const [username, setUsername] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleUsernameChange = (value: string) => {
    setUsername(value);
    setError('');
  };

  const handleSubmit = async () => {
    // ולידציה
    const validation = validateUsername(username);
    if (!validation.valid) {
      setError(validation.error || '');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      await onJoin(username);
    } catch (err: any) {
      setError(err.message || 'שגיאה בהצטרפות');
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSubmit();
    }
  };

  return {
    username,
    error,
    isLoading,
    handleUsernameChange,
    handleSubmit,
    handleKeyPress
  };
}
