/**
 * Notification Component
 */

'use client';

import './Notification.scss';
import { NotificationTypes } from '@/app/enums';

interface NotificationProps {
  message: string;
  type: NotificationTypes;
  id: number;
  onClose: (id: number) => void;
}

export function Notification({ message, type, id, onClose }: NotificationProps) {
  return (
    <div className={`notification ${type}`}>
      {message}
    </div>
  );
}
