import { memo } from 'react';
import { BLOCK_PALETTES } from '../game/shapes';
import type { BlockColor } from '../game/types';

interface BlockTileProps {
  color: BlockColor;
  gem?: boolean;
  ghost?: boolean;
  invalid?: boolean;
  clearPreview?: boolean;
  dimmed?: boolean;
  pop?: boolean;
  sizeClass?: string;
  elevated?: boolean;
}

/**
 * Tactile matte-acrylic beveled block tile.
 * Includes a subtle top specular sheen, recessed inner facet, and faint geometric
 * emblem so block colors remain distinguishable without relying on hue alone.
 */
export const BlockTile = memo(function BlockTile({
  color,
  gem = false,
  ghost = false,
  invalid = false,
  clearPreview = false,
  dimmed = false,
  pop = false,
  sizeClass = 'w-full h-full',
  elevated = false,
}: BlockTileProps) {
  const palette = BLOCK_PALETTES[color];

  if (ghost) {
    return (
      <div
        className={`${sizeClass} rounded-[20%] transition-transform duration-100`}
        style={{
          backgroundColor: invalid ? 'rgba(239, 68, 68, 0.28)' : palette.ghost,
          border: invalid
            ? '2px dashed rgba(248, 113, 113, 0.85)'
            : `2px solid ${palette.light}`,
          boxShadow: invalid ? 'none' : `inset 0 0 10px ${palette.base}66`,
        }}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} relative rounded-[20%] select-none overflow-hidden ${
        elevated ? 'block-bevel-lg' : 'block-bevel'
      } ${clearPreview ? 'animate-clear-preview ring-2 ring-white/90' : ''} ${
        pop ? 'animate-snap-pop' : ''
      } ${dimmed ? 'opacity-40 grayscale-[35%]' : ''}`}
      style={{
        background: `linear-gradient(155deg, ${palette.light} 0%, ${palette.base} 38%, ${palette.dark} 100%)`,
        borderBottom: `2px solid ${palette.edge}`,
        filter: clearPreview ? 'brightness(1.26)' : undefined,
      }}
    >
      {/* Top glossy bevel edge */}
      <div
        className="absolute inset-x-[10%] top-[8%] h-[22%] rounded-full pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.02) 100%)',
        }}
      />

      {/* Inner recessed facet */}
      <div
        className="absolute inset-[17%] rounded-[18%] pointer-events-none flex items-center justify-center"
        style={{
          background: `linear-gradient(145deg, rgba(0,0,0,0.06) 0%, rgba(255,255,255,0.12) 100%)`,
          boxShadow: 'inset 0 1px 1px rgba(0,0,0,0.12)',
        }}
      >
        {gem ? (
          <svg
            viewBox="0 0 24 24"
            className="w-[74%] h-[74%] drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]"
            aria-label="Target gem"
          >
            <path
              d="M12 2L20 9.5L12 22L4 9.5L12 2Z"
              fill="#FFFFFF"
              fillOpacity="0.95"
            />
            <path d="M12 2L20 9.5H12V2Z" fill={palette.light} fillOpacity="0.55" />
            <path d="M12 22L4 9.5H12V22Z" fill={palette.dark} fillOpacity="0.45" />
          </svg>
        ) : (
          <svg
            viewBox="0 0 16 16"
            className="w-[46%] h-[46%] text-white/25"
            aria-hidden="true"
          >
            {palette.symbol === 'circle' && (
              <circle cx="8" cy="8" r="4" fill="currentColor" />
            )}
            {palette.symbol === 'diamond' && (
              <path d="M8 2.5L13.5 8L8 13.5L2.5 8Z" fill="currentColor" />
            )}
            {palette.symbol === 'square' && (
              <rect x="4" y="4" width="8" height="8" rx="1.8" fill="currentColor" />
            )}
            {palette.symbol === 'triangle' && (
              <path d="M8 3L13.2 12H2.8Z" fill="currentColor" />
            )}
            {palette.symbol === 'ring' && (
              <circle
                cx="8"
                cy="8"
                r="4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
              />
            )}
            {palette.symbol === 'plus' && (
              <path
                d="M6.6 3h2.8v3.6H13v2.8H9.4V13H6.6V9.4H3V6.6h3.6z"
                fill="currentColor"
              />
            )}
          </svg>
        )}
      </div>
    </div>
  );
});
