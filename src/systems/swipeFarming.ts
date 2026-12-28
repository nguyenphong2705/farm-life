import { CROPS, addXp, giveItem, statusOf, totalInventory, type CropId, type GameState, type Plot } from '../state';
import { recordQuest } from './quests';

export type SwipeAction = 'plant' | 'water' | 'harvest';
export interface SwipeResult { action: SwipeAction; money: number; xp: number }

export function actionForPlot(plot: Plot, now: number, holdingWater: boolean): SwipeAction | null {
  if (!plot.unlocked) return null;
  if (statusOf(plot, now) === 'ready') return 'harvest';
  if (!plot.crop) return holdingWater ? null : 'plant';
  return holdingWater && !plot.watered ? 'water' : null;
}

export function applySwipeAction(state: GameState, plot: Plot, action: SwipeAction, crop: CropId, now: number): SwipeResult | null {
  if (!plot.unlocked) return null;
  if (action === 'plant' && !plot.crop && state.money >= CROPS[crop].seed) {
    state.money -= CROPS[crop].seed;
    plot.crop = crop; plot.plantedAt = now; plot.watered = false;
    return { action, money: 0, xp: 0 };
  }
  if (action === 'water' && plot.crop && !plot.watered && state.water > 0 && statusOf(plot, now) !== 'ready') {
    state.water--; plot.watered = true;
    return { action, money: 0, xp: 0 };
  }
  if (action === 'harvest' && plot.crop && statusOf(plot, now) === 'ready' && totalInventory(state) < state.maxStorage) {
    const cropId = plot.crop, info = CROPS[cropId], beforeXp = state.xp, beforeLevel = state.level;
    giveItem(state, cropId); state.money += info.sell; addXp(state, info.xp);
    recordQuest(state,'harvest',1,now);recordQuest(state,'revenue',info.sell,now);
    // addXp can cross level boundaries; show the actual award including event multipliers.
    let gainedXp = state.xp - beforeXp;
    for (let level = beforeLevel; level < state.level; level++) gainedXp += level * 100;
    plot.crop = undefined; plot.watered = false;
    return { action, money: info.sell, xp: gainedXp };
  }
  return null;
}
