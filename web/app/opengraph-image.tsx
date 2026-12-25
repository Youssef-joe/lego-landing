import { ImageResponse } from 'next/og';

export const alt = 'BricoWerx: stop building the same feature twice';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const BRICKS = ['#C8452B', '#2F5D8A', '#3F7D4E', '#E3B23C', '#D9792B'];

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#F6F2EA', padding: 72, color: '#1F1A17' }}>
        <div style={{ display: 'flex', gap: 14 }}>
          {BRICKS.map((c) => (
            <div key={c} style={{ width: 64, height: 40, borderRadius: 8, background: c }} />
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 84, fontWeight: 700, letterSpacing: -3, lineHeight: 1.02 }}>Stop building the same feature twice</div>
          <div style={{ fontSize: 34, marginTop: 24, color: '#5B524B' }}>One command finds what your team built again, and what it cost. Then reuse it, checked.</div>
        </div>
        <div style={{ fontSize: 32, fontWeight: 700 }}>bricowerx.com</div>
      </div>
    ),
    size,
  );
}
