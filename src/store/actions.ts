import { ingredientById } from '../data/ingredients';
import { sauceById } from '../data/sauces';
import type { IngredientId, SauceId } from '../types/ingredient';
import { selectActivePizza, useBuilder } from './builderStore';
import { useUi } from './uiStore';

/** Ações de alto nível usadas pela interface (com mensagens de retorno). */

const blocked = () => {
  if (useUi.getState().baking) {
    useUi.getState().showToast('Aguarde: a pizza está no forno.', 'warn');
    return true;
  }
  return false;
};

const reopenedNote = () => (selectActivePizza(useBuilder.getState()).status === 'baked' ? ' A pizza voltou ao preparo.' : '');

export function addIngredient(id: IngredientId, focus?: { x: number; y: number }) {
  if (blocked()) return;
  const note = reopenedNote();
  const result = useBuilder.getState().addPortion(id, focus);
  const ui = useUi.getState();
  if (!result.ok) ui.showToast(result.reason, 'warn');
  else ui.showToast(`${ingredientById(id)!.name} na pizza.${note}`);
}

export function chooseSauce(id: SauceId) {
  if (blocked()) return;
  const note = reopenedNote();
  const current = selectActivePizza(useBuilder.getState()).sauceId;
  const next = current === id ? null : id;
  useBuilder.getState().setSauce(next);
  useUi.getState().showToast(next ? `${sauceById(next)!.name} espalhado.${note}` : 'Pizza sem molho.');
}

export function guardEdit(fn: () => void) {
  if (blocked()) return;
  fn();
}
