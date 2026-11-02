import { tokens } from '@trellis/design-tokens';

type WidthBand = 'narrow' | 'medium' | 'wide';

function bandFor(width: number): WidthBand {
  if (width >= tokens.layout.bandWideFrom) return 'wide';
  return width >= tokens.layout.bandMediumFrom ? 'medium' : 'narrow';
}

export function railBeside(width: number): boolean {
  return bandFor(width) !== 'narrow';
}

function contentRegion(width: number): number {
  return railBeside(width) ? width - tokens.layout.navRailWidth : width;
}

export function containerWidth(width: number, gutter: number = tokens.layout.screenGutter): number {
  const filled = Math.min(contentRegion(width), tokens.layout.contentMax) - gutter * 2;
  return Math.max(tokens.layout.containerMin, filled);
}
