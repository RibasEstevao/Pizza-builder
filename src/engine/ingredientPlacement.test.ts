import { describe, expect, it } from 'vitest';
import { INGREDIENTS, ingredientById } from '../data/ingredients';
import { maxCenterRadius, placePortion } from './ingredientPlacement';

describe('placePortion', () => {
  it('mantém todas as peças dentro da área comestível', () => {
    for (const ing of INGREDIENTS) {
      let placed = placePortion(ing, [], { portion: 0, seed: 7, idPrefix: 'a' });
      placed = placed.concat(placePortion(ing, placed, { portion: 1, seed: 8, idPrefix: 'b', focus: { x: 0.95, y: 0.2 } }));
      expect(placed).toHaveLength(ing.piecesPerPortion * 2);
      for (const p of placed) {
        expect(Math.hypot(p.x, p.y)).toBeLessThanOrEqual(maxCenterRadius(ing, p.scale) + 1e-3);
      }
    }
  });

  it('é determinística para a mesma semente', () => {
    const ing = ingredientById('pepperoni')!;
    const a = placePortion(ing, [], { portion: 0, seed: 42, idPrefix: 'x' });
    const b = placePortion(ing, [], { portion: 0, seed: 42, idPrefix: 'x' });
    expect(a).toEqual(b);
  });

  it('espalha as peças (sem amontoar no mesmo ponto)', () => {
    const ing = ingredientById('pepperoni')!;
    const placed = placePortion(ing, [], { portion: 0, seed: 3, idPrefix: 'x' });
    let minD = Infinity;
    for (let i = 0; i < placed.length; i++)
      for (let j = i + 1; j < placed.length; j++)
        minD = Math.min(minD, Math.hypot(placed[i].x - placed[j].x, placed[i].y - placed[j].y));
    expect(minD).toBeGreaterThan(ing.pieceSize * 0.8);
  });

  it('ao soltar, concentra as peças perto do ponto', () => {
    const ing = ingredientById('manjericao')!;
    const focus = { x: 0.5, y: -0.4 };
    const placed = placePortion(ing, [], { portion: 0, seed: 11, idPrefix: 'x', focus });
    const avg = placed.reduce((s, p) => s + Math.hypot(p.x - focus.x, p.y - focus.y), 0) / placed.length;
    expect(avg).toBeLessThan(0.45);
  });
});
