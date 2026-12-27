import { memo } from 'react';
import { BLOCK_PALETTES } from '../game/shapes';
import type { BlockColor } from '../game/types';

interface BlockTileProps {
  color: BlockColor;
  gem?: boolean;
  ice?: 1 | 2;
  star?: boolean;
  ghost?: boolean;
  invalid?: boolean;
  clearPreview?: boolean;
  dimmed?: boolean;
  pop?: boolean;
  sizeClass?: string;
  elevated?: boolean;
}

/**
 * Rich gem-cut 3D matte-acrylic beveled block tile with prismatic inner facets,
 * specular corner glint, warm bounce light, animated star/gem sparkle, and 2-hit ice overlay.
 */
export const BlockTile = memo(function BlockTile({
  color,
  gem = false,
  ice,
  star = false,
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
        className={`${sizeClass} rounded-[21%] transition-transform duration-100`}
        style={{
          backgroundColor: invalid ? 'rgba(239, 68, 68, 0.28)' : palette.ghost,
          border: invalid
            ? '2px dashed rgba(248, 113, 113, 0.9)'
            : `2px solid ${palette.light}`,
          boxShadow: invalid ? 'none' : `inset 0 0 12px ${palette.light}66`,
        }}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} relative rounded-[22%] select-none overflow-hidden transition-transform duration-100 ${
        elevated ? 'block-bevel-lg -translate-y-[2px]' : 'block-bevel'
      } ${clearPreview ? 'animate-clear-preview ring-2 ring-white' : ''} ${
        pop ? 'animate-snap-pop' : ''
      } ${dimmed ? 'opacity-40 grayscale-[35%]' : ''} ${
        star ? 'ring-1 ring-amber-200/90' : ''
      }`}
      style={{
        background: `linear-gradient(152deg, ${palette.light} 0%, ${palette.base} 34%, ${palette.dark} 78%, ${palette.edge} 100%)`,
        borderBottom: `${elevated ? 6 : 4.5}px solid ${palette.edge}`,
        borderRight: `${elevated ? 2.5 : 2}px solid ${palette.edge}dd`,
        borderTop: `1px solid rgba(255,255,255,0.45)`,
        borderLeft: `1px solid rgba(255,255,255,0.22)`,
        boxShadow: elevated
          ? `0 10px 18px rgba(0,0,0,0.46), 0 3px 0 ${palette.edge}, inset 0 2px 3px rgba(255,255,255,0.48), inset 0 -3px 6px rgba(0,0,0,0.34)`
          : `0 4px 8px rgba(0,0,0,0.38), inset 0 2px 2px rgba(255,255,255,0.42), inset 0 -2px 5px rgba(0,0,0,0.3)`,
        filter: clearPreview ? 'brightness(1.3)' : undefined,
      }}
    >
      {/* Top chamfer bevel light */}
      <div
        className="absolute inset-x-[7%] top-[5%] h-[20%] rounded-full pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.58) 0%, rgba(255,255,255,0.04) 100%)',
        }}
      />

      {/* Crisp corner specular sparkle dot */}
      <div
        className="absolute top-[11%] left-[12%] w-[16%] h-[16%] rounded-full pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, rgba(255,255,255,0.88) 0%, rgba(255,255,255,0) 72%)',
        }}
      />

      {/* Bottom bounce rim highlight */}
      <div
        className="absolute inset-x-[14%] bottom-[7%] h-[10%] rounded-full pointer-events-none opacity-45"
        style={{
          background: `linear-gradient(0deg, ${palette.light} 0%, rgba(255,255,255,0) 100%)`,
        }}
      />

      {/* Inner jewel-cut recessed facet */}
      <div
        className="absolute inset-[16%] rounded-[18%] pointer-events-none flex items-center justify-center overflow-hidden"
        style={{
          background:
            'linear-gradient(135deg, rgba(255,255,255,0.18) 0%, rgba(0,0,0,0.08) 48%, rgba(255,255,255,0.14) 100%)',
          boxShadow:
            'inset 0 1.5px 1.5px rgba(0,0,0,0.16), inset 0 -1px 1px rgba(255,255,255,0.22)',
        }}
      >
        {/* Subtle diagonal crystal sheen */}
        <div
          className="absolute -inset-[30%] pointer-events-none opacity-25"
          style={{
            background:
              'linear-gradient(120deg, transparent 38%, rgba(255,255,255,0.85) 48%, transparent 56%)',
          }}
        />

        {gem ? (
          <svg
            viewBox="0 0 24 24"
            className="relative z-10 w-[84%] h-[84%] drop-shadow-[0_2px_3px_rgba(0,0,0,0.5)] animate-jewel-glint"
            aria-label="Target gem"
          >
            <path
              d="M12 1.8L20.4 9.3L12 22.2L3.6 9.3L12 1.8Z"
              fill="#FFFFFF"
              fillOpacity="0.96"
            />
            <path d="M12 1.8L20.4 9.3H12V1.8Z" fill={palette.light} fillOpacity="0.65" />
            <path d="M12 22.2L3.6 9.3H12V22.2Z" fill={palette.dark} fillOpacity="0.45" />
            <path d="M7.5 9.3L12 18L16.5 9.3L12 5.2L7.5 9.3Z" fill="#FFFFFF" fillOpacity="0.6" />
          </svg>
        ) : star ? (
          <svg
            viewBox="0 0 24 24"
            className="relative z-10 w-[88%] h-[88%] drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)] animate-jewel-glint"
            aria-label="Bonus star"
          >
            <path
              d="M12 2l2.8 5.7 6.3.9-4.5 4.4 1.1 6.2L12 16.3l-5.7 3 1.1-6.2-4.5-4.4 6.3-.9L12 2z"
              fill="#FEF08A"
              stroke="#B45309"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M12 4.6l1.7 3.6 4 .6-2.9 2.8.7 3.9L12 13.7V4.6z"
              fill="#FFFFFF"
              fillOpacity="0.5"
            />
          </svg>
        ) : (
          <svg
            viewBox="0 0 16 16"
            className="relative z-10 w-[44%] h-[44%] text-white/30"
            aria-hidden="true"
          >
            {palette.symbol === 'circle' && <circle cx="8" cy="8" r="4" fill="currentColor" />}
            {palette.symbol === 'diamond' && <path d="M8 2.4L13.6 8L8 13.6L2.4 8Z" fill="currentColor" />}
            {palette.symbol === 'square' && <rect x="4" y="4" width="8" height="8" rx="1.8" fill="currentColor" />}
            {palette.symbol === 'triangle' && <path d="M8 2.8L13.2 12.2H2.8Z" fill="currentColor" />}
            {palette.symbol === 'ring' && (
              <circle cx="8" cy="8" r="4" fill="none" stroke="currentColor" strokeWidth="2.1" />
            )}
            {palette.symbol === 'plus' && (
              <path d="M6.6 3h2.8v3.6H13v2.8H9.4V13H6.6V9.4H3V6.6h3.6z" fill="currentColor" />
            )}
          </svg>
        )}
      </div>

      {/* Frosted 2-hit Ice layer overlay */}
      {ice && (
        <div
          className="absolute inset-0 pointer-events-none rounded-[21%]"
          style={{
            background:
              ice === 2
                ? 'linear-gradient(135deg, rgba(224,242,254,0.68) 0%, rgba(186,230,253,0.22) 48%, rgba(255,255,255,0.52) 100%)'
                : 'linear-gradient(135deg, rgba(224,242,254,0.36) 0%, rgba(186,230,253,0.08) 55%, rgba(255,255,255,0.22) 100%)',
            boxShadow:
              ice === 2
                ? 'inset 0 0 0 2px rgba(224, 242, 254, 0.9), inset 0 0 12px rgba(125, 211, 252, 0.6)'
                : 'inset 0 0 0 1.5px rgba(224, 242, 254, 0.7)',
          }}
        >
          <svg
            viewBox="0 0 32 32"
            className="w-full h-full"
            aria-label={ice === 2 ? 'Frosted ice block' : 'Cracked ice block'}
          >
            <path d="M4 21L21 4" stroke="rgba(255,255,255,0.72)" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M12 28L28 12" stroke="rgba(255,255,255,0.38)" strokeWidth="1.6" strokeLinecap="round" />
            {ice === 1 && (
              <path
                d="M7 7L14 15L11 21L18 17L25 25M14 15L21 11"
                stroke="rgba(255,255,255,0.95)"
                strokeWidth="1.8"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>
        </div>
      )}
    </div>
  );
});
