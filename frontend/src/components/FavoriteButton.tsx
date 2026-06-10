import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Box, IconButton, Tooltip } from '@mui/material';
import { Heart } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface FavoriteFeedback {
  id: number;
  active: boolean;
  label: string;
}

interface FavoriteButtonProps {
  active?: boolean;
  disabled?: boolean;
  iconSize?: number;
  onToggle: () => boolean | Promise<boolean>;
  onToggled?: (active: boolean) => void;
  onError?: (error: unknown) => void;
}

const favoriteParticles = [
  { x: -24, y: -21, size: 5, delay: 0, color: '#fb7299' },
  { x: -11, y: -31, size: 4, delay: 40, color: '#ff9db8' },
  { x: 10, y: -33, size: 5, delay: 20, color: '#fb7299' },
  { x: 25, y: -18, size: 4, delay: 70, color: '#ffd2df' },
  { x: 19, y: 8, size: 4, delay: 35, color: '#ff7aa8' },
  { x: -19, y: 8, size: 4, delay: 55, color: '#ffd2df' }
];

export function FavoriteButton({ active, disabled = false, iconSize = 17, onToggle, onToggled, onError }: FavoriteButtonProps) {
  const { t } = useI18n();
  const feedbackId = useRef(0);
  const [internalActive, setInternalActive] = useState(active ?? false);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<FavoriteFeedback | null>(null);
  const controlled = active !== undefined;
  const visibleActive = controlled ? active : internalActive;

  useEffect(() => {
    if (controlled) {
      setInternalActive(active);
    }
  }, [active, controlled]);

  useEffect(() => {
    if (!feedback) return undefined;
    const timer = window.setTimeout(() => setFeedback(null), 1100);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  async function handleClick() {
    if (disabled || pending) return;
    try {
      setPending(true);
      const next = await onToggle();
      if (!controlled) {
        setInternalActive(next);
      }
      onToggled?.(next);
      feedbackId.current += 1;
      setFeedback({
        id: feedbackId.current,
        active: next,
        label: next ? t('creator.favoriteAdded') : t('creator.favoriteRemoved')
      });
    } catch (err) {
      onError?.(err);
    } finally {
      setPending(false);
    }
  }

  return (
    <Tooltip title={visibleActive ? t('player.favoriteRemove') : t('player.favoriteAdd')}>
      <Box sx={{ position: 'relative', display: 'inline-grid', placeItems: 'center', overflow: 'visible' }}>
        <IconButton
          key={feedback?.id ?? 'favorite-idle'}
          size="small"
          disabled={disabled || pending}
          onClick={() => void handleClick()}
          aria-label={visibleActive ? t('player.favoriteRemove') : t('player.favoriteAdd')}
          sx={{
            color: visibleActive ? '#fb7299' : 'text.secondary',
            transition: 'color 160ms ease, background-color 160ms ease, transform 160ms ease',
            animation: feedback ? `${feedback.active ? 'favoriteButtonPop' : 'favoriteButtonTap'} 520ms cubic-bezier(.2,.8,.2,1)` : 'none',
            '&:hover': {
              color: '#fb7299',
              bgcolor: 'rgba(251, 114, 153, 0.1)'
            },
            '@keyframes favoriteButtonPop': {
              '0%': { transform: 'scale(1)' },
              '28%': { transform: 'scale(0.78)' },
              '58%': { transform: 'scale(1.28)' },
              '100%': { transform: 'scale(1)' }
            },
            '@keyframes favoriteButtonTap': {
              '0%': { transform: 'scale(1)' },
              '45%': { transform: 'scale(0.82)' },
              '100%': { transform: 'scale(1)' }
            },
            '@media (prefers-reduced-motion: reduce)': {
              animation: 'none',
              transition: 'none'
            }
          }}
        >
          <Heart size={iconSize} fill={visibleActive ? 'currentColor' : 'none'} strokeWidth={visibleActive ? 2.5 : 2} />
        </IconButton>
        {feedback ? (
          <Box
            key={`favorite-feedback-${feedback.id}`}
            aria-hidden
            sx={{
              pointerEvents: 'none',
              position: 'absolute',
              inset: 0,
              overflow: 'visible',
              zIndex: 2
            }}
          >
            {feedback.active
              ? favoriteParticles.map((particle, index) => (
                  <Box
                    key={index}
                    style={
                      {
                        '--favorite-x': `${particle.x}px`,
                        '--favorite-y': `${particle.y}px`,
                        animationDelay: `${particle.delay}ms`
                      } as CSSProperties
                    }
                    sx={{
                      position: 'absolute',
                      left: '50%',
                      top: '50%',
                      width: particle.size,
                      height: particle.size,
                      borderRadius: '50%',
                      bgcolor: particle.color,
                      opacity: 0,
                      transform: 'translate(-50%, -50%) scale(0.2)',
                      animation: 'favoriteParticle 760ms cubic-bezier(.12,.7,.28,1) forwards',
                      '@keyframes favoriteParticle': {
                        '0%': { opacity: 0, transform: 'translate(-50%, -50%) scale(0.2)' },
                        '18%': { opacity: 1 },
                        '100%': {
                          opacity: 0,
                          transform: 'translate(calc(-50% + var(--favorite-x)), calc(-50% + var(--favorite-y))) scale(1)'
                        }
                      },
                      '@media (prefers-reduced-motion: reduce)': {
                        display: 'none'
                      }
                    }}
                  />
                ))
              : null}
            <Box
              sx={{
                position: 'absolute',
                right: 30,
                top: -8,
                px: 1,
                py: 0.35,
                borderRadius: 999,
                bgcolor: feedback.active ? '#fb7299' : 'background.paper',
                color: feedback.active ? '#fff' : 'text.primary',
                border: '1px solid',
                borderColor: feedback.active ? 'rgba(251, 114, 153, 0.35)' : 'divider',
                boxShadow: '0 8px 24px rgba(15, 23, 42, 0.18)',
                fontSize: 12,
                lineHeight: 1.3,
                whiteSpace: 'nowrap',
                animation: 'favoriteBubble 980ms cubic-bezier(.16,.84,.32,1) forwards',
                '@keyframes favoriteBubble': {
                  '0%': { opacity: 0, transform: 'translate(8px, 8px) scale(0.86)' },
                  '18%': { opacity: 1, transform: 'translate(0, -1px) scale(1)' },
                  '72%': { opacity: 1, transform: 'translate(0, -8px) scale(1)' },
                  '100%': { opacity: 0, transform: 'translate(0, -14px) scale(0.98)' }
                },
                '@media (prefers-reduced-motion: reduce)': {
                  animation: 'none',
                  opacity: 0
                }
              }}
            >
              {feedback.label}
            </Box>
          </Box>
        ) : null}
      </Box>
    </Tooltip>
  );
}
