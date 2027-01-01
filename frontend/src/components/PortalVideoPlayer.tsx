'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Play } from 'lucide-react';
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
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);

  useEffect(() => {
    setIsPlaying(false);
    setIsBuffering(false);
    setHasStarted(false);
  }, [src]);

  const handleTogglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused || v.ended) {
      setHasStarted(true);
      if (v.readyState < 3) setIsBuffering(true);
      const p = v.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          setIsBuffering(false);
        });
      }
    } else {
      v.pause();
    }
  };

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
    '--media-range-bar-color': 'var(--media-highlight)',
    '--media-range-thumb-background': 'var(--media-highlight)',
    '--media-range-track-height': '5px',
    '--media-range-thumb-height': '14px',
    '--media-range-thumb-width': '14px',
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
        className={lectureReader ? 'absolute inset-0 [&:not(:fullscreen)>media-control-bar]:!opacity-100 [&:not(:fullscreen)>[slot=centered-chrome]]:-translate-y-[48px] sm:[&:not(:fullscreen)>[slot=centered-chrome]]:-translate-y-[26px] [&:not(:fullscreen)>video]:pb-[97px] sm:[&:not(:fullscreen)>video]:pb-[53px]' : undefined}
        style={controllerStyle}
        hotkeys="noarrowleft noarrowright"
      >
        <video
          ref={videoRef}
          key={src}
          slot="media"
          src={src}
          playsInline
          autoPlay={autoPlay}
          preload="metadata"
          crossOrigin={lectureReader ? undefined : 'anonymous'}
          className="w-full h-full bg-black object-contain cursor-pointer touch-manipulation"
          onClick={handleTogglePlay}
          onLoadedMetadata={(e) => onLoadedMetadata?.(e.currentTarget)}
          onTimeUpdate={(e) => onTimeUpdate?.(e.currentTarget)}
          onWaiting={() => setIsBuffering(true)}
          onCanPlay={() => setIsBuffering(false)}
          onPlaying={() => {
            setHasStarted(true);
            setIsPlaying(true);
            setIsBuffering(false);
          }}
          onPause={() => {
            setIsPlaying(false);
            setIsBuffering(false);
            onPause?.();
          }}
          onEnded={() => {
            setIsPlaying(false);
            setIsBuffering(false);
            onEnded?.();
          }}
          onError={() => {
            setIsPlaying(false);
            setIsBuffering(false);
          }}
        >
          {unsupportedText}
        </video>

        {isBuffering ? (
          <div
            slot="centered-chrome"
            className="pointer-events-none flex flex-col items-center justify-center gap-2 rounded-2xl bg-black/70 px-4 py-3 text-white backdrop-blur-sm"
            aria-live="polite"
          >
            <Loader2 className="w-8 h-8 animate-spin" />
            <span className="text-xs font-bold" dir="rtl">جاري تحميل الفيديو...</span>
          </div>
        ) : !isPlaying ? (
          <button
            type="button"
            slot="centered-chrome"
            onClick={handleTogglePlay}
            aria-label={hasStarted ? 'متابعة تشغيل الفيديو' : 'تشغيل الفيديو'}
            className="flex items-center justify-center w-16 h-16 rounded-full bg-black/65 hover:bg-black/80 active:scale-95 text-white border border-white/25 backdrop-blur-sm transition-transform cursor-pointer touch-manipulation shadow-lg"
          >
            <Play className="w-7 h-7 fill-white translate-x-0.5" />
          </button>
        ) : (
          <MediaLoadingIndicator slot="centered-chrome" noAutohide />
        )}

        <MediaControlBar
          className={lectureReader ? 'flex-wrap justify-between [&>*]:min-h-[44px] [&>*]:min-w-[44px] max-sm:[&_media-time-display]:order-first max-sm:[&_media-time-range]:order-first max-sm:[&_media-time-range]:!basis-[calc(100%-116px)]' : undefined}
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
          <MediaTimeDisplay showDuration style={{ fontSize: '13px', paddingInline: '6px' }} />
          <MediaTimeRange style={{ flex: 1, minWidth: '60px' }} />
          <MediaPlaybackRateButton
            rates={[1, 1.25, 1.5, 1.75, 2]}
            style={{ fontSize: '13px', fontWeight: 700 }}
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
