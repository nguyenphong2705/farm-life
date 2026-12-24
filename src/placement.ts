import type { GameState, StructureId } from './state';

export type Selection = { kind: 'plot'; id: number } | { kind: 'structure'; id: StructureId };
export function zoneAt(x:number,y:number) { if (x >= 0 && x <= 9 && y >= 0 && y <= 8) return 'center'; if (x >= -10 && x <= -3 && y >= 0 && y <= 8) return 'west_bank'; if (x >= 0 && x <= 9 && y >= -9 && y <= -1) return 'north_orchard'; if (x >= 0 && x <= 9 && y >= 9 && y <= 17) return 'south_dock'; return null; }
export type CellStatus = 'free' | 'locked' | 'occupied';

export function cellStatus(state: GameState, x: number, y: number, selected: Selection | null): CellStatus {
  const zone = zoneAt(x,y); if (!zone) return 'occupied'; if (!state.unlockedZones.includes(zone)) return 'locked';
  if (state.sprinklers.some(o=>o.x===x && o.y===y)) return 'occupied';
  if (state.obstacles.some(o=>o.x===x && o.y===y) || state.decorations.some(o=>o.x===x && o.y===y)) return 'occupied';
  const plots = state.plots.filter(p => !(selected?.kind === 'plot' && selected.id === p.id) && Math.hypot(p.x-x,p.y-y)<.8);
  if (plots.some(p => !p.unlocked)) return 'locked';
  if (plots.length || state.structures.some(s => s.unlocked && !(selected?.kind === 'structure' && selected.id === s.id) && Math.hypot(s.x-x,s.y-y)<1.2)) return 'occupied';
  if (Math.hypot(x-.2,y-4.6)<1.2) return 'occupied';
  if (([['east',3.7,3.7],['north',5.7,.2],['barnyard',7.8,2.5]] as [string,number,number][]).some(([id,px,py])=>!state.unlockedPads.includes(id)&&Math.hypot(x-px,y-py)<1.2)) return 'locked';
  return 'free';
}
