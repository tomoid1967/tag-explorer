import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import { eq, desc } from "drizzle-orm";
import { searches, resources, type Search, type Resource, type InsertSearch, type InsertResource } from "@shared/schema";

const sqlite = new Database("data.db");
export const db = drizzle(sqlite);

// Migrate tables
sqlite.exec(`
  CREATE TABLE IF NOT EXISTS searches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tags TEXT NOT NULL,
    searched_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS resources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    search_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    description TEXT NOT NULL,
    source_type TEXT NOT NULL,
    relevance_score INTEGER NOT NULL,
    relevance_reason TEXT NOT NULL,
    tags TEXT NOT NULL,
    saved_at TEXT NOT NULL,
    is_saved INTEGER NOT NULL DEFAULT 0
  );
`);

export interface IStorage {
  createSearch(data: InsertSearch): Search;
  getRecentSearches(limit?: number): Search[];
  createResource(data: InsertResource): Resource;
  getResourcesBySearchId(searchId: number): Resource[];
  getSavedResources(): Resource[];
  toggleSaved(resourceId: number): Resource | undefined;
  deleteSearch(searchId: number): void;
}

export const storage: IStorage = {
  createSearch(data) {
    return db.insert(searches).values(data).returning().get();
  },

  getRecentSearches(limit = 20) {
    return db.select().from(searches).orderBy(desc(searches.id)).limit(limit).all();
  },

  createResource(data) {
    return db.insert(resources).values(data).returning().get();
  },

  getResourcesBySearchId(searchId) {
    return db.select().from(resources)
      .where(eq(resources.searchId, searchId))
      .orderBy(desc(resources.relevanceScore))
      .all();
  },

  getSavedResources() {
    return db.select().from(resources)
      .where(eq(resources.isSaved, true))
      .orderBy(desc(resources.relevanceScore))
      .all();
  },

  toggleSaved(resourceId) {
    const resource = db.select().from(resources).where(eq(resources.id, resourceId)).get();
    if (!resource) return undefined;
    const newVal = !resource.isSaved;
    return db.update(resources).set({ isSaved: newVal }).where(eq(resources.id, resourceId)).returning().get();
  },

  deleteSearch(searchId) {
    db.delete(resources).where(eq(resources.searchId, searchId)).run();
    db.delete(searches).where(eq(searches.id, searchId)).run();
  },
};
