import { Collection, Document, ObjectId } from "mongodb";
import { collections } from "../database";

type CollectionName = "users" | "events";

// Shared database code for every collection. [Inheritance]
// Subclasses only say which collection they use and how to turn a stored document into the
// object the rest of the app sees. That's where UserRepository adds encryption, so no controller
// can forget to encrypt or decrypt PII.
export abstract class BaseRepository<TModel> {
  protected abstract readonly collectionName: CollectionName;

  // `protected`: subclasses can use the raw collection, controllers can't.
  protected get collection(): Collection<Document> {
    const collection = collections[this.collectionName];
    if (!collection) {
      throw new Error(`${this.collectionName} collection not initialised`);
    }
    return collection;
  }

  protected abstract fromStored(doc: Document): TModel;

  // Invalid IDs return null instead of throwing, so bad input never becomes a 500 error.
  protected static toObjectId(id: string): ObjectId | null {
    return ObjectId.isValid(id) ? new ObjectId(id) : null;
  }

  async findById(id: string): Promise<TModel | null> {
    const _id = BaseRepository.toObjectId(id);
    if (!_id) return null;
    const doc = await this.collection.findOne({ _id });
    return doc ? this.fromStored(doc) : null;
  }

  async deleteById(id: string): Promise<boolean> {
    const _id = BaseRepository.toObjectId(id);
    if (!_id) return false;
    const result = await this.collection.deleteOne({ _id });
    return result.deletedCount === 1;
  }
}
