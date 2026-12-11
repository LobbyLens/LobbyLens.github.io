import { describe, expect, it } from 'vitest';
import { adjustCrop, intersectCrops, resizedDimensions, visibleImageCrop } from '../services/imageProcessing';

describe('pre-OCR resizing', () => {
  it('preserves aspect ratio for a captured phone photo', () => {
    expect(resizedDimensions(4032, 3024, 1280)).toEqual({ width: 1280, height: 960 });
    expect(resizedDimensions(4032, 3024, 800)).toEqual({ width: 800, height: 600 });
  });
  it('does not enlarge a smaller label', () => {
    expect(resizedDimensions(1000, 700, 1280)).toEqual({ width: 1000, height: 700 });
  });
});

describe('interactive crop boundaries', () => {
  it('moves a crop without leaving the image', () => {
    expect(adjustCrop({ x: .2, y: .2, width: .5, height: .5 }, 'move', 1, -1)).toEqual({ x: .5, y: 0, width: .5, height: .5 });
  });
  it('resizes edges and keeps at least ten percent of the image', () => {
    const crop = { x: .2, y: .2, width: .6, height: .6 };
    expect(adjustCrop(crop, 'nw', .1, .1)).toEqual({ x: .30000000000000004, y: .30000000000000004, width: .5, height: .5 });
    const small = adjustCrop(crop, 'w', 1, 0);
    expect(small.width).toBeCloseTo(.1);
    expect(small.x + small.width).toBeCloseTo(.8);
  });
});

describe('visible zoom area sent to OCR', () => {
  it('maps the displayed viewport back to source image coordinates', () => {
    const visible = visibleImageCrop(
      { left: 0, top: 0, width: 1000, height: 700 },
      { left: 250, top: 175, width: 500, height: 350 }
    );
    expect(visible).toEqual({ x: .25, y: .25, width: .5, height: .5 });
    expect(resizedDimensions(1000 * visible.width, 700 * visible.height, 1280)).toEqual({ width: 500, height: 350 });
  });
  it('excludes the invisible part of a manual crop', () => {
    expect(intersectCrops(
      { x: .1, y: .1, width: .8, height: .8 },
      { x: .25, y: .25, width: .5, height: .5 }
    )).toEqual({ x: .25, y: .25, width: .5, height: .5 });
    expect(intersectCrops(
      { x: 0, y: 0, width: .2, height: .2 },
      { x: .5, y: .5, width: .5, height: .5 }
    ).width).toBe(0);
  });
});
