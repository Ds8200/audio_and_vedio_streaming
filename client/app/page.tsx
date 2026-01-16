/**
 * Home Page
 */

'use client';

import dynamic from 'next/dynamic';

// ייבוא דינמי ללא SSR (כי WebRTC דורש browser APIs)
const WebRTCApp = dynamic(
  () => import('./components/WebRTCApp/WebRTCApp').then((mod) => mod.WebRTCApp),
  { 
    ssr: false,
    loading: () => (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        color: 'white',
        fontSize: '24px',
        direction: 'rtl'
      }}>
        טוען...
      </div>
    )
  }
);

export default function Home() {
  return <WebRTCApp />;
}
