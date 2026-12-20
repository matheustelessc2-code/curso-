import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume1, Volume2, VolumeX } from 'lucide-react';

interface VerticalVideoPlayerProps {
  videoUrl: string;
  posterUrl: string;
  title: string;
}

const PREVIEW_DURATION_SECONDS = 18;

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function VerticalVideoPlayer({
  videoUrl,
  posterUrl,
  title,
}: VerticalVideoPlayerProps) {
  const hasRealVideo = Boolean(videoUrl && videoUrl.trim().length > 0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);
  const previewTimeRef = useRef<number>(0);
  const hideControlsTimerRef = useRef<number | null>(null);

  // Web Audio refs for gentle ambient tone during built-in motion preview
  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(
    hasRealVideo ? 0 : PREVIEW_DURATION_SECONDS
  );
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [needsUnmutePrompt, setNeedsUnmutePrompt] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [posterFailed, setPosterFailed] = useState(false);
  const [videoError, setVideoError] = useState(false);

  const effectiveVolume = isMuted ? 0 : volume;

  const scheduleHideControls = useCallback(() => {
    if (hideControlsTimerRef.current !== null) {
      window.clearTimeout(hideControlsTimerRef.current);
    }
    setShowControls(true);
    hideControlsTimerRef.current = window.setTimeout(() => {
      setShowControls(false);
    }, 2800);
  }, []);

  const clearHideControlsTimer = useCallback(() => {
    if (hideControlsTimerRef.current !== null) {
      window.clearTimeout(hideControlsTimerRef.current);
      hideControlsTimerRef.current = null;
    }
  }, []);

  // Ensure controls remain visible whenever paused
  useEffect(() => {
    if (!isPlaying) {
      clearHideControlsTimer();
      setShowControls(true);
    } else {
      scheduleHideControls();
    }
    return clearHideControlsTimer;
  }, [isPlaying, clearHideControlsTimer, scheduleHideControls]);

  // Subtle Web Audio harmonic pad for built-in preview when no custom MP4 is set yet
  const ensurePreviewAudio = useCallback(() => {
    if (hasRealVideo) return;
    if (audioCtxRef.current) return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      filter.connect(master);

      // Warm minimalist triad (A2, E3, B3)
      const frequencies = [110, 164.81, 246.94];
      frequencies.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const oscGain = ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        oscGain.gain.value = idx === 0 ? 0.14 : 0.045;
        osc.connect(oscGain);
        oscGain.connect(filter);
        osc.start();
      });

      audioCtxRef.current = ctx;
      masterGainRef.current = master;
    } catch {
      // Audio playback blocked or unavailable; visual playback continues smoothly
    }
  }, [hasRealVideo]);

  const updatePreviewAudioGain = useCallback(
    (playing: boolean, vol: number) => {
      if (hasRealVideo) return;
      const ctx = audioCtxRef.current;
      const gain = masterGainRef.current;
      if (!ctx || !gain) return;

      if (playing && ctx.state === 'suspended') {
        void ctx.resume();
      }
      const targetGain = playing ? vol * 0.22 : 0;
      gain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.08);
    },
    [hasRealVideo]
  );

  // Cleanup Web Audio on unmount
  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
        audioCtxRef.current = null;
        masterGainRef.current = null;
      }
    };
  }, []);

  // Sync volume & mute to either <video> or preview Web Audio
  useEffect(() => {
    if (hasRealVideo && videoRef.current) {
      videoRef.current.volume = volume;
      videoRef.current.muted = isMuted;
    } else {
      updatePreviewAudioGain(isPlaying, effectiveVolume);
    }
  }, [hasRealVideo, volume, isMuted, isPlaying, effectiveVolume, updatePreviewAudioGain]);

  // Automatic playback on page load: tries with sound first, falls back to muted autoplay if browser blocks audio
  useEffect(() => {
    let cancelled = false;

    if (hasRealVideo) {
      const video = videoRef.current;
      if (!video) return;

      const startAutoplay = async () => {
        try {
          video.muted = false;
          video.volume = 0.8;
          await video.play();
          if (!cancelled) {
            setIsMuted(false);
            setNeedsUnmutePrompt(false);
            setIsPlaying(true);
            setHasStarted(true);
          }
        } catch {
          if (cancelled) return;
          try {
            video.muted = true;
            await video.play();
            if (!cancelled) {
              setIsMuted(true);
              setNeedsUnmutePrompt(true);
              setIsPlaying(true);
              setHasStarted(true);
            }
          } catch {
            if (!cancelled) {
              setIsPlaying(false);
            }
          }
        }
      };

      void startAutoplay();
    } else {
      setIsMuted(true);
      setNeedsUnmutePrompt(true);
      setHasStarted(true);
      setIsPlaying(true);
    }

    return () => {
      cancelled = true;
    };
  }, [hasRealVideo, videoUrl]);

  // Draw a sleek, subtle 9:16 motion-design animation preview on canvas when no videoUrl is set yet
  const drawPreviewFrame = useCallback((timeSec: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle dark veil to let kinetic gold lines pop cleanly over the poster
    ctx.fillStyle = 'rgba(10, 10, 10, 0.36)';
    ctx.fillRect(0, 0, w, h);

    const progress = (timeSec % PREVIEW_DURATION_SECONDS) / PREVIEW_DURATION_SECONDS;
    const angle = progress * Math.PI * 2;

    // Soft moving warm rim light
    const lightX = w * (0.5 + 0.28 * Math.sin(angle));
    const lightY = h * (0.45 + 0.22 * Math.cos(angle * 0.85));
    const glow = ctx.createRadialGradient(lightX, lightY, 10, lightX, lightY, w * 0.72);
    glow.addColorStop(0, 'rgba(217, 164, 65, 0.22)');
    glow.addColorStop(0.55, 'rgba(217, 164, 65, 0.05)');
    glow.addColorStop(1, 'rgba(16, 16, 16, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Kinetic brushed-gold Bezier motion ribbons
    const ribbonCount = 4;
    for (let i = 0; i < ribbonCount; i++) {
      const phase = angle + i * 0.65;
      const offset = (i - 1.5) * 34;

      ctx.beginPath();
      const startX = w * 0.12 + Math.sin(phase) * 28;
      const startY = h * 0.16 + offset;
      const cp1x = w * (0.85 + 0.15 * Math.cos(phase * 1.2));
      const cp1y = h * (0.35 + 0.08 * Math.sin(phase));
      const cp2x = w * (0.14 + 0.14 * Math.sin(phase * 1.4));
      const cp2y = h * (0.64 + 0.08 * Math.cos(phase));
      const endX = w * 0.88 + Math.cos(phase) * 24;
      const endY = h * 0.84 + offset;

      ctx.moveTo(startX, startY);
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, endX, endY);

      const strokeGrad = ctx.createLinearGradient(0, startY, w, endY);
      strokeGrad.addColorStop(0, 'rgba(217, 164, 65, 0.06)');
      strokeGrad.addColorStop(0.5, i === 1 ? 'rgba(243, 207, 122, 0.78)' : 'rgba(217, 164, 65, 0.42)');
      strokeGrad.addColorStop(1, 'rgba(217, 164, 65, 0.06)');

      ctx.strokeStyle = strokeGrad;
      ctx.lineWidth = i === 1 ? 2.5 : 1.4;
      ctx.stroke();

      // Animated keyframe handle travelling along the path
      const t = (progress * 1.5 + i * 0.24) % 1;
      const inv = 1 - t;
      const px =
        inv * inv * inv * startX +
        3 * inv * inv * t * cp1x +
        3 * inv * t * t * cp2x +
        t * t * t * endX;
      const py =
        inv * inv * inv * startY +
        3 * inv * inv * t * cp1y +
        3 * inv * t * t * cp2y +
        t * t * t * endY;

      ctx.beginPath();
      ctx.arc(px, py, i === 1 ? 5.5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = i === 1 ? '#F3CF7A' : '#D9A441';
      ctx.fill();
    }

    // Precision easing ring in the center
    const cx = w * 0.5;
    const cy = h * 0.48;
    const pulseRadius = w * (0.21 + 0.025 * Math.sin(angle * 2));
    ctx.beginPath();
    ctx.arc(cx, cy, pulseRadius, angle * 0.8, angle * 0.8 + Math.PI * 1.35);
    ctx.strokeStyle = 'rgba(217, 164, 65, 0.52)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }, []);

  // Animation loop for built-in preview playback
  useEffect(() => {
    if (hasRealVideo) return;

    if (!isPlaying) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (hasStarted) {
        drawPreviewFrame(previewTimeRef.current);
      }
      return;
    }

    lastFrameRef.current = performance.now();

    const step = (now: number) => {
      const dt = Math.min((now - lastFrameRef.current) / 1000, 0.1);
      lastFrameRef.current = now;

      let nextTime = previewTimeRef.current + dt;
      if (nextTime >= PREVIEW_DURATION_SECONDS) {
        nextTime = 0;
        previewTimeRef.current = 0;
        setCurrentTime(0);
        setIsPlaying(false);
        drawPreviewFrame(0);
        return;
      }

      previewTimeRef.current = nextTime;
      setCurrentTime(nextTime);
      drawPreviewFrame(nextTime);
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [hasRealVideo, isPlaying, hasStarted, drawPreviewFrame]);

  const togglePlay = useCallback(() => {
    if (hasRealVideo) {
      const video = videoRef.current;
      if (!video) return;
      if (video.paused || video.ended) {
        setHasStarted(true);
        setVideoError(false);
        void video.play().catch(() => {
          setIsPlaying(false);
        });
      } else {
        video.pause();
      }
    } else {
      ensurePreviewAudio();
      setHasStarted(true);
      setIsPlaying((prev) => {
        const next = !prev;
        if (next && previewTimeRef.current >= PREVIEW_DURATION_SECONDS - 0.1) {
          previewTimeRef.current = 0;
          setCurrentTime(0);
        }
        return next;
      });
    }
  }, [hasRealVideo, ensurePreviewAudio]);

  const activateSound = useCallback(() => {
    setNeedsUnmutePrompt(false);
    setIsMuted(false);
    setVolume((prev) => (prev === 0 ? 0.8 : prev));

    if (hasRealVideo && videoRef.current) {
      videoRef.current.muted = false;
      if (videoRef.current.volume === 0) {
        videoRef.current.volume = 0.8;
      }
      if (videoRef.current.paused) {
        void videoRef.current.play().catch(() => {});
      }
    } else {
      ensurePreviewAudio();
      if (!isPlaying) {
        setHasStarted(true);
        setIsPlaying(true);
      }
    }
    scheduleHideControls();
  }, [hasRealVideo, ensurePreviewAudio, isPlaying, scheduleHideControls]);

  const handleSurfaceClick = useCallback(() => {
    if (needsUnmutePrompt && isPlaying) {
      activateSound();
      return;
    }
    togglePlay();
  }, [needsUnmutePrompt, isPlaying, activateSound, togglePlay]);

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const target = Number(e.target.value);
    if (hasRealVideo && videoRef.current) {
      videoRef.current.currentTime = target;
      setCurrentTime(target);
    } else {
      previewTimeRef.current = target;
      setCurrentTime(target);
      setHasStarted(true);
      drawPreviewFrame(target);
    }
    if (isPlaying) scheduleHideControls();
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    setNeedsUnmutePrompt(false);
    if (!hasRealVideo) ensurePreviewAudio();
    setIsMuted((prev) => {
      const nextMuted = !prev;
      if (!nextMuted && volume === 0) {
        setVolume(0.75);
      }
      return nextMuted;
    });
    if (isPlaying) scheduleHideControls();
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.stopPropagation();
    setNeedsUnmutePrompt(false);
    if (!hasRealVideo) ensurePreviewAudio();
    const nextVol = Number(e.target.value);
    setVolume(nextVol);
    setIsMuted(nextVol === 0);
    if (isPlaying) scheduleHideControls();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.target instanceof HTMLInputElement) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      togglePlay();
    } else if (e.key.toLowerCase() === 'm') {
      e.preventDefault();
      setIsMuted((prev) => !prev);
    }
  };

  const progressPercent =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <div
      role="region"
      aria-label={`Player de vídeo: ${title}`}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseMove={() => {
        if (isPlaying) scheduleHideControls();
      }}
      onTouchStart={() => {
        if (isPlaying) scheduleHideControls();
      }}
      className="group relative w-full aspect-[9/16] rounded-2xl overflow-hidden bg-[#0A0A0A] ring-1 ring-white/[0.08] shadow-[0_24px_64px_-16px_rgba(0,0,0,0.9)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9A441]"
    >
      {/* Resilient styled fallback canvas behind media so a broken frame is never shown */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(217,164,65,0.16),rgba(16,16,16,0.96)_72%)]"
      />

      {hasRealVideo && !videoError ? (
        <video
          ref={videoRef}
          src={videoUrl}
          poster={posterUrl && !posterFailed ? posterUrl : undefined}
          autoPlay
          playsInline
          preload="auto"
          onClick={handleSurfaceClick}
          onPlay={() => {
            setIsPlaying(true);
            setHasStarted(true);
          }}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
          onLoadedMetadata={(e) => {
            const vid = e.currentTarget;
            if (Number.isFinite(vid.duration)) {
              setDuration(vid.duration);
            }
          }}
          onTimeUpdate={(e) => {
            setCurrentTime(e.currentTarget.currentTime);
          }}
          onError={() => {
            setVideoError(true);
            setIsPlaying(false);
          }}
          className="relative z-10 w-full h-full object-contain bg-black cursor-pointer"
        />
      ) : (
        <div
          onClick={handleSurfaceClick}
          className="relative z-10 w-full h-full cursor-pointer"
        >
          {!posterFailed && (
            <img
              src={posterUrl}
              alt="Prévia do curso de animações"
              referrerPolicy="no-referrer"
              onError={() => setPosterFailed(true)}
              className="w-full h-full object-cover"
            />
          )}

          {/* Animated kinetic motion overlay active once the visitor plays the preview */}
          <canvas
            ref={canvasRef}
            width={540}
            height={960}
            aria-hidden="true"
            className={`absolute inset-0 w-full h-full pointer-events-none transition-opacity duration-300 ${
              hasStarted ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </div>
      )}

      {/* Subtle top-to-bottom vignette for cinematic edge polish */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-b from-black/20 via-transparent to-black/40"
      />

      {/* One-tap unmute action when browser enforces muted autoplay */}
      {isPlaying && needsUnmutePrompt && isMuted && (
        <div className="absolute inset-x-0 top-4 z-30 flex justify-center px-4 pointer-events-none">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              activateSound();
            }}
            aria-label="Ativar som do vídeo"
            className="pointer-events-auto flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-black/75 backdrop-blur-md text-white text-sm font-semibold whitespace-nowrap ring-1 ring-[#D9A441]/75 shadow-[0_10px_28px_rgba(0,0,0,0.65)] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-[#D9A441] hover:text-[#101010] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9A441]"
          >
            <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Ativar som</span>
          </button>
        </div>
      )}

      {/* Center Play overlay when paused */}
      <div
        className={`absolute inset-0 z-30 flex items-center justify-center transition-opacity duration-200 ${
          isPlaying ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            togglePlay();
          }}
          aria-label="Reproduzir vídeo"
          className="flex items-center justify-center w-[68px] h-[68px] rounded-full bg-black/60 backdrop-blur-md text-white ring-1 ring-[#D9A441]/60 shadow-[0_12px_32px_rgba(0,0,0,0.65)] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-105 hover:bg-[#D9A441] hover:text-[#101010] hover:ring-[#D9A441] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9A441]"
        >
          <Play className="w-7 h-7 fill-current translate-x-[2px]" aria-hidden="true" />
        </button>
      </div>

      {/* Bottom minimalist playback & volume controls */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-3.5 pt-10 pb-3 transition-opacity duration-200 ${
          showControls || !isPlaying
            ? 'opacity-100'
            : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Scrubber bar */}
        <div className="relative flex items-center w-full h-5 mb-1">
          <div className="w-full h-1 rounded-full bg-white/25 overflow-hidden pointer-events-none">
            <div
              className="h-full bg-[#D9A441] rounded-full"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.05}
            value={Math.min(currentTime, duration || 1)}
            onChange={handleSeek}
            aria-label="Progresso do vídeo"
            className="video-range absolute inset-0 w-full h-full"
          />
        </div>

        {/* Control row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pausar vídeo' : 'Reproduzir vídeo'}
              className="flex items-center justify-center min-w-[44px] min-h-[44px] -ml-2 rounded-lg text-white/95 hover:text-[#D9A441] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9A441]"
            >
              {isPlaying ? (
                <Pause className="w-5 h-5 fill-current" aria-hidden="true" />
              ) : (
                <Play className="w-5 h-5 fill-current translate-x-[1px]" aria-hidden="true" />
              )}
            </button>

            <span className="text-xs font-medium text-neutral-300 tabular-nums whitespace-nowrap select-none">
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={effectiveVolume === 0 ? 'Ativar som' : 'Silenciar vídeo'}
              className="flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg text-white/95 hover:text-[#D9A441] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9A441]"
            >
              {effectiveVolume === 0 ? (
                <VolumeX className="w-5 h-5" aria-hidden="true" />
              ) : effectiveVolume < 0.5 ? (
                <Volume1 className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Volume2 className="w-5 h-5" aria-hidden="true" />
              )}
            </button>

            <div className="relative flex items-center w-16 sm:w-20 h-5">
              <div className="w-full h-1 rounded-full bg-white/25 overflow-hidden pointer-events-none">
                <div
                  className="h-full bg-white/90 rounded-full"
                  style={{ width: `${effectiveVolume * 100}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={effectiveVolume}
                onChange={handleVolumeChange}
                aria-label="Volume do vídeo"
                className="video-range absolute inset-0 w-full h-full"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
