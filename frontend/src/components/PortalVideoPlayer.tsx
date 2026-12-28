'use client';

import React, { useMemo } from 'react';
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
import { extractYoutubeEmbedUrl } from '@/data/finals-plan';

export interface PortalVideoPlayerProps {
  src: string;
  title?: string;
  autoPlay?: boolean;
  lectureReader?: boolean;
  className?: string;
  onLoadedMetadata?: (videoEl: HTMLVideoElement) => void;
  onTimeUpdate?: (videoEl: HTMLVideoElement) => void;
  onPause?: () => void;
  onEnded?: () => void;
  unsupportedText?: string;
}

export default function PortalVideoPlayer({
  src,
  title,
  autoPlay = false,
  lectureReader = false,
  className = '',
  onLoadedMetadata,
  onTimeUpdate,
  onPause,
  onEnded,
  unsupportedText = 'المتصفح لا يدعم تشغيل هذا الفيديو.',
}: PortalVideoPlayerProps) {
  const youtubeEmbedUrl = useMemo(() => extractYoutubeEmbedUrl(src), [src]);

  // YouTube videos/playlists use clean native youtube-nocookie iframe (avoids double overlays with YouTube's forced pause UI)
  if (youtubeEmbedUrl) {
    return (
      <div className={`relative w-full aspect-video bg-black overflow-hidden ${lectureReader ? 'box-content pb-[97px] sm:pb-[53px]' : ''} ${className}`}>
        <iframe
          src={youtubeEmbedUrl}
          title={title || 'فيديو يوتيوب'}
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
    '--media-primary-color': '#FFFFFF',
    '--media-secondary-color': 'rgba(14, 14, 14, 0.88)',
    '--media-control-background': 'transparent',
    '--media-control-hover-background': 'rgba(255, 255, 255, 0.16)',
    '--media-range-track-background': 'rgba(255, 255, 255, 0.35)',
    '--media-range-bar-color': 'var(--accent)',
    '--media-range-thumb-background': 'var(--accent)',
    '--media-range-track-height': '4px',
    '--media-range-thumb-height': '12px',
    '--media-range-thumb-width': '12px',
    '--media-range-thumb-border-radius': '9999px',
    '--media-font-family': 'var(--font-cairo), system-ui, sans-serif',
    '--media-control-padding': '7px',
  } as React.CSSProperties;

  return (
    <div
      dir="ltr"
      className={`relative w-full aspect-video bg-black overflow-hidden ${lectureReader ? 'box-content pb-[97px] sm:pb-[53px]' : ''} ${className}`}
    >
      <MediaController
        className={lectureReader ? 'absolute inset-0 [&:not(:fullscreen)>media-control-bar]:!opacity-100 [&:not(:fullscreen)>video]:pb-[97px] sm:[&:not(:fullscreen)>video]:pb-[53px]' : undefined}
        style={controllerStyle}
        hotkeys="noarrowleft noarrowright"
      >
        <video
          key={src}
          slot="media"
          src={src}
          playsInline
          autoPlay={autoPlay}
          preload="metadata"
          crossOrigin={lectureReader ? undefined : 'anonymous'}
          className="w-full h-full bg-black object-contain"
          onLoadedMetadata={(e) => onLoadedMetadata?.(e.currentTarget)}
          onTimeUpdate={(e) => onTimeUpdate?.(e.currentTarget)}
          onPause={() => onPause?.()}
          onEnded={() => onEnded?.()}
        >
          {unsupportedText}
        </video>

        <MediaLoadingIndicator slot="centered-chrome" noAutohide />

        <MediaControlBar
          className={lectureReader ? 'flex-wrap justify-between [&>*]:min-h-[44px] [&>*]:min-w-[44px] max-sm:[&_media-time-display]:order-first max-sm:[&_media-time-range]:order-first max-sm:[&_media-time-range]:!basis-[calc(100%-104px)]' : undefined}
          style={{
            width: '100%',
            padding: '4px 6px',
            alignItems: 'center',
            background: 'rgba(14, 14, 14, 0.88)',
            backdropFilter: 'blur(8px)',
            borderTop: '1px solid rgba(255, 255, 255, 0.1)',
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
          <MediaPipButton className="hidden sm:inline-flex" />
          <MediaFullscreenButton />
        </MediaControlBar>
      </MediaController>
    </div>
  );
}
