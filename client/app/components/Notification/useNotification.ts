/**
 * Notification Hook
 */

import { useState, useEffect } from 'react';
import { NotificationTypes } from '@/app/enums';
import { NOTIFICATION_DURATION } from '@/app/utils';

interface NotificationData {
  message: string;
  type: NotificationTypes;
  id: number;
}

export function useNotification() {
  const [notifications, setNotifications] = useState<NotificationData[]>([]);

  const showNotification = (message: string, type: NotificationTypes = NotificationTypes.INFO) => {
    const id = Date.now();
    const notification: NotificationData = { message, type, id };

    setNotifications(prev => [...prev, notification]);

    // הסרה אוטומטית
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, NOTIFICATION_DURATION);
  };

  const removeNotification = (id: number) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  return {
    notifications,
    showNotification,
    removeNotification
  };
}
