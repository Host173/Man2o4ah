import type { Connection } from 'mongoose';

/**
 * FLT-27 upgrade for existing databases, run with all app writers stopped.
 * Build both approved replacement indexes before removing either legacy
 * constraint. Never sync/drop unrelated indexes or modify documents.
 */
export async function upgradeFlightChangeIndexes(
  connection: Connection,
): Promise<void> {
  const collections = ['payments', 'refunds'].map((name) =>
    connection.collection(name),
  );
  for (const collection of collections) {
    await collection.createIndex(
      { bookingType: 1, bookingId: 1, changeId: 1 },
      { unique: true },
    );
  }
  for (const collection of collections) {
    const indexes = await collection.indexes();
    for (const index of indexes) {
      if (
        index.unique === true &&
        !index.sparse &&
        !index.partialFilterExpression &&
        Object.keys(index.key).length === 2 &&
        index.key.bookingType === 1 &&
        index.key.bookingId === 1 &&
        index.name
      ) {
        await collection.dropIndex(index.name);
      }
    }
  }
}
