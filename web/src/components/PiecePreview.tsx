import { memo } from 'react';
import { BlockTile } from './BlockTile';
import type { TrayPiece } from '../game/types';

interface PiecePreviewProps {
  piece: TrayPiece;
  cellSize: number;
  gap?: number;
  elevated?: boolean;
  dimmed?: boolean;
}

export const PiecePreview = memo(function PiecePreview({
  piece,
  cellSize,
  gap = 3,
  elevated = false,
  dimmed = false,
}: PiecePreviewProps) {
  const width = piece.cols * cellSize + (piece.cols - 1) * gap;
  const height = piece.rows * cellSize + (piece.rows - 1) * gap;

  return (
    <div
      className="grid pointer-events-none"
      style={{
        width,
        height,
        gridTemplateColumns: `repeat(${piece.cols}, ${cellSize}px)`,
        gridTemplateRows: `repeat(${piece.rows}, ${cellSize}px)`,
        gap,
      }}
    >
      {piece.matrix.map((row, r) =>
        row.map((val, c) => (
          <div key={`${r}-${c}`} className="w-full h-full">
            {val === 1 ? (
              <BlockTile
                color={piece.color}
                elevated={elevated}
                dimmed={dimmed}
              />
            ) : null}
          </div>
        )),
      )}
    </div>
  );
});
