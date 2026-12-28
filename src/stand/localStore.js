// Stands in for the Collector's storage: this app keeps no collections or decks.
export const entities = { Deck: { list: async () => [] } };
export const newEntry = () => ({ id: crypto.randomUUID() });
export const saveMany = async () => [];
