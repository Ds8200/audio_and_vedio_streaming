/**
 * Media Handler - מטפל במדיה (מצלמה ומיקרופון)
 */

import { logger, MEDIA_CONSTRAINTS } from '@/app/utils';

export class MediaHandler {
  private localStream: MediaStream | null = null;
  private isMuted = false;
  private isVideoEnabled = true;

  constructor() {
    logger.info('MediaHandler', 'MediaHandler initialized');
  }

  /**
   * קבלת גישה למצלמה ומיקרופון
   */
  async getLocalStream(constraints: MediaStreamConstraints = MEDIA_CONSTRAINTS): Promise<MediaStream> {
    logger.info('MediaHandler', 'Requesting media access', constraints);

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('הדפדפן לא תומך בגישה למצלמה/מיקרופון');
      }

      this.localStream = await navigator.mediaDevices.getUserMedia(constraints);

      logger.info('MediaHandler', 'Media access granted', {
        tracks: this.localStream.getTracks().map(t => ({
          kind: t.kind,
          enabled: t.enabled,
          label: t.label
        }))
      });

      return this.localStream;
    } catch (error: any) {
      logger.error('MediaHandler', 'Failed to get media access', error);

      let errorMessage = 'שגיאה בגישה למצלמה/מיקרופון';

      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        errorMessage = 'נדחתה הגישה למצלמה/מיקרופון. אנא אפשר גישה בהגדרות הדפדפן.';
      } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        errorMessage = 'לא נמצאו מצלמה/מיקרופון במכשיר.';
      } else if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
        errorMessage = 'המצלמה/מיקרופון בשימוש על ידי אפליקציה אחרת.';
      }

      throw new Error(errorMessage);
    }
  }

  /**
   * קבלת זרם המדיה
   */
  getStream(): MediaStream | null {
    return this.localStream;
  }

  /**
   * השתקה/ביטול השתקה
   */
  toggleMute(mute: boolean) {
    if (!this.localStream) {
      logger.warn('MediaHandler', 'No local stream to mute');
      return;
    }

    this.isMuted = mute;

    const audioTracks = this.localStream.getAudioTracks();
    audioTracks.forEach(track => {
      track.enabled = !mute;
    });

    logger.info('MediaHandler', `Audio ${mute ? 'muted' : 'unmuted'}`, {
      audioTracks: audioTracks.length
    });
  }

  /**
   * הפעלה/כיבוי וידאו
   */
  toggleVideo(enable: boolean) {
    if (!this.localStream) {
      logger.warn('MediaHandler', 'No local stream to toggle video');
      return;
    }

    this.isVideoEnabled = enable;

    const videoTracks = this.localStream.getVideoTracks();
    videoTracks.forEach(track => {
      track.enabled = enable;
    });

    logger.info('MediaHandler', `Video ${enable ? 'enabled' : 'disabled'}`, {
      videoTracks: videoTracks.length
    });
  }

  /**
   * עצירת זרם המדיה
   */
  stopStream() {
    if (!this.localStream) {
      logger.debug('MediaHandler', 'No stream to stop');
      return;
    }

    logger.info('MediaHandler', 'Stopping local stream');

    this.localStream.getTracks().forEach(track => {
      track.stop();
      logger.debug('MediaHandler', `Stopped track: ${track.kind}`);
    });

    this.localStream = null;
    this.isMuted = false;
    this.isVideoEnabled = true;

    logger.info('MediaHandler', 'Local stream stopped');
  }

  /**
   * קבלת מצב נוכחי
   */
  getState() {
    return {
      hasStream: !!this.localStream,
      isMuted: this.isMuted,
      isVideoEnabled: this.isVideoEnabled,
      tracks: this.localStream ? {
        audio: this.localStream.getAudioTracks().length,
        video: this.localStream.getVideoTracks().length
      } : null
    };
  }

  /**
   * בדיקת תמיכה
   */
  static isSupported(): boolean {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }
}
