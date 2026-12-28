'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  MediaController,
  MediaControlBar,
  MediaTimeRange,
  MediaTimeDisplay,
  MediaVolumeRange,
  MediaPlayButton,
  MediaSeekBackwardButton,
  MediaSeekForwardButton,
  MediaMuteButton,
  MediaPlaybackRateButton,
  MediaPipButton,
  MediaFullscreenButton,
  MediaLoadingIndicator,
} from 'media-chrome/react';

export interface PortalVideoPlayerProps {
  src: string;
  title?: string;
  autoPlay?: boolean;
  className?: string;
  onLoadedMetadata?: (videoEl: HTMLVideoElement) => void;
  onTimeUpdate?: (videoEl: HTMLVideoElement) => void;
  onPause?: () => void;
  onEnded?: () => void;
  unsupportedText?: string;
}

function classifyMediaUrl(rawUrl: string): {
  kind: 'youtube-video' | 'youtube-playlist' | 'direct';
  normalizedSrc: string;
} {
  try {
    const parsed = new URL(rawUrl, typeof window !== 'undefined' ? window.location.origin : 'https://bsumath.bond');
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = parsed.pathname.slice(1).split('/')[0];
      if (id) {
        return { kind: 'youtube-video', normalizedSrc: `https://www.youtube.com/watch?v=${id}` };
      }
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const vId = parsed.searchParams.get('v');
      if (vId) {
        return { kind: 'youtube-video', normalizedSrc: `https://www.youtube.com/watch?v=${vId}` };
      }
      if (parsed.pathname.startsWith('/shorts/') || parsed.pathname.startsWith('/live/')) {
        const id = parsed.pathname.split('/')[2];
        if (id) {
          return { kind: 'youtube-video', normalizedSrc: `https://www.youtube.com/watch?v=${id}` };
        }
      }
      if (parsed.pathname.startsWith('/embed/') && !parsed.pathname.includes('videoseries')) {
        const id = parsed.pathname.split('/')[2];
        if (id) {
          return { kind: 'youtube-video', normalizedSrc: `https://www.youtube.com/watch?v=${id}` };
        }
      }
      const listId = parsed.searchParams.get('list');
      if (listId) {
        return {
          kind: 'youtube-playlist',
          normalizedSrc: `https://www.youtube-nocookie.com/embed/videoseries?list=${listId}&rel=0&modestbranding=1`,
        };
      }
    }
  } catch {
    // Relative /api/stream/... URLs fall through as direct video
  }

  return { kind: 'direct', normalizedSrc: rawUrl };
}

export default function PortalVideoPlayer({
  src,
  title,
  autoPlay = false,
  className = '',
  onLoadedMetadata,
  onTimeUpdate,
  onPause,
  onEnded,
  unsupportedText = 'المتصفح لا يدعم تشغيل هذا الفيديو.',
}: PortalVideoPlayerProps) {
  const { kind, normalizedSrc } = useMemo(() => classifyMediaUrl(src), [src]);
  const [ytElementReady, setYtElementReady] = useState(false);

  // Register <youtube-video> web component strictly on client to keep Next.js SSR safe
  useEffect(() => {
    if (kind !== 'youtube-video') return;
    let cancelled = false;
    import('youtube-video-element')
      .then(() => {
        if (!cancelled) setYtElementReady(true);
      })
      .catch(() => {
        if (!cancelled) setYtElementReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [kind]);

  // YouTube playlists keep native playlist drawer via clean nocookie iframe
  if (kind === 'youtube-playlist') {
    return (
      <div className={`relative w-full aspect-video bg-black overflow-hidden ${className}`}>
        <iframe
          src={normalizedSrc}
          title={title || 'قائمة تشغيل يوتيوب'}
          className="w-full h-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
    );
  }

  const controllerStyle = {
    width: '100%',
    height: '100%',
    display: 'block',
    backgroundColor: '#000000',
    '--media-primary-color': '#F2EDE4',
    '--media-secondary-color': 'rgba(17, 16, 14, 0.72)',
    '--media-control-background': 'transparent',
    '--media-control-hover-background': 'rgba(255, 255, 255, 0.14)',
    '--media-control-bar-background':
      'linear-gradient(to top, rgba(0, 0, 0, 0.86) 0%, rgba(0, 0, 0, 0.42) 65%, transparent 100%)',
    '--media-range-track-background': 'rgba(255, 255, 255, 0.25)',
    '--media-range-bar-color': 'var(--accent)',
    '--media-range-thumb-background': 'var(--accent)',
    '--media-range-track-height': '4px',
    '--media-range-thumb-height': '12px',
    '--media-range-thumb-width': '12px',
    '--media-range-thumb-border-radius': '9999px',
    '--media-font-family': 'var(--font-cairo), system-ui, sans-serif',
    '--media-control-padding': '8px',
  } as React.CSSProperties;

  return (
    <div
      dir="ltr"
      className={`relative w-full aspect-video bg-black overflow-hidden ${className}`}
    >
      <MediaController
        style={controllerStyle}
        hotkeys="noarrowleft noarrowright"
      >
        {kind === 'youtube-video' ? (
          ytElementReady ? (
            React.createElement('youtube-video', {
              key: normalizedSrc,
              slot: 'media',
              src: normalizedSrc,
              playsinline: true,
              autoplay: autoPlay ? true : undefined,
              crossorigin: 'anonymous',
              style: { width: '100%', height: '100%', display: 'block' },
            })
          ) : (
            <div slot="media" className="w-full h-full bg-black" />
          )
        ) : (
          <video
            key={normalizedSrc}
            slot="media"
            src={normalizedSrc}
            playsInline
            autoPlay={autoPlay}
            preload="metadata"
            crossOrigin="anonymous"
            className="w-full h-full bg-black object-contain"
            onLoadedMetadata={(e) => onLoadedMetadata?.(e.currentTarget)}
            onTimeUpdate={(e) => onTimeUpdate?.(e.currentTarget)}
            onPause={() => onPause?.()}
            onEnded={() => onEnded?.()}
          >
            {unsupportedText}
          </video>
        )}

        <MediaLoadingIndicator slot="centered-chrome" noAutohide />

        <MediaControlBar
          style={{
            width: '100%',
            padding: '12px 6px 4px',
            alignItems: 'center',
          }}
        >
          <MediaPlayButton />
          <MediaSeekBackwardButton seekOffset={10} />
          <MediaSeekForwardButton seekOffset={10} />
          <MediaTimeDisplay showDuration style={{ fontSize: '12px', paddingInline: '6px' }} />
          <MediaTimeRange style={{ flex: 1, minWidth: '60px' }} />
          <MediaPlaybackRateButton
            rates={[1, 1.25, 1.5, 1.75, 2]}
            style={{ fontSize: '12px', fontWeight: 700 }}
          />
          <MediaMuteButton />
          <MediaVolumeRange className="hidden sm:inline-flex" style={{ maxWidth: '72px' }} />
          {kind === 'direct' && <MediaPipButton className="hidden sm:inline-flex" />}
          <MediaFullscreenButton />
        </MediaControlBar>
      </MediaController>
    </div>
  );
}
