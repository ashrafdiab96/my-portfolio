import { ImageResponse } from 'next/og'
import { profile } from '@/content/profile'

export const ogSize = { width: 1200, height: 630 }

/** Social preview card in the site's style, rendered at build time. */
export function ogImage(title: string, detail: string) {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 72,
          background: '#0a0a0b',
          color: '#f5f5f0',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, fontSize: 30 }}>
          <div style={{ width: 20, height: 20, background: '#c6f432', transform: 'rotate(45deg)' }} />
          {profile.name}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          <div
            style={{
              fontSize: title.length > 40 ? 68 : 104,
              lineHeight: 1.05,
              letterSpacing: '-0.03em',
            }}
          >
            {title}
          </div>
          <div style={{ fontSize: 32, lineHeight: 1.35, color: '#b0b0aa' }}>{detail}</div>
        </div>
      </div>
    ),
    ogSize,
  )
}
