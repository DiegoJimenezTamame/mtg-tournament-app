// Decks from Ouphe Collector, read from the same account. Nothing is ever written there.
import { boardOf } from '@/lib/cardList';
import { t } from '@/lib/i18n';
import { fromParsed } from '~/lib/decks';

const PAGE = 1000;
/** [{ id, name, format, colors }], the ones for this format first, then the latest. */
export async function cloudDecks(format) {
  const { supabase, check } = await import('@/lib/cloud');
  const rows = check(await supabase.from('records').select('id,data').eq('kind', 'Deck').eq('deleted', false).limit(PAGE));
  const fits = (d) => (d.format === format ? 1 : 0);
  return rows.filter((r) => !r.data.is_folder && !r.data.is_cube)
    .map(({ id, data }) => ({ id, name: data.name || t('Decklist'), format: data.format || '', colors: data.colors || '', at: data.updated_date || data.created_date || '' }))
    .sort((a, b) => fits(b) - fits(a) || String(b.at).localeCompare(String(a.at)));
}
/** The cards of one deck as a decklist: { cards, unknown }. */
export async function cloudDeck(id) {
  const { supabase, check } = await import('@/lib/cloud');
  const rows = check(await supabase.from('records').select('data').eq('kind', 'DeckCard').eq('deleted', false).eq('data->>deck_id', id).limit(PAGE));
  return fromParsed(rows.map(({ data }) => ({ name: data.card_name, quantity: data.quantity || 1, board: boardOf(data) })));
}
