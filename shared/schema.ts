import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// A search session: one or more tags searched together
export const searches = sqliteTable("searches", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  tags: text("tags").notNull(), // JSON array of tag strings
  searchedAt: text("searched_at").notNull(), // ISO timestamp
});

// A single resource result returned for a search
export const resources = sqliteTable("resources", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  searchId: integer("search_id").notNull(), // FK to searches
  title: text("title").notNull(),
  url: text("url").notNull(),
  description: text("description").notNull(),
  sourceType: text("source_type").notNull(), // "web" | "academic" | "youtube" | "podcast"
  relevanceScore: integer("relevance_score").notNull(), // 1-100
  relevanceReason: text("relevance_reason").notNull(), // Why relevant to brand management
  tags: text("tags").notNull(), // JSON array — which tags triggered this result
  savedAt: text("saved_at").notNull(), // ISO timestamp
  isSaved: integer("is_saved", { mode: "boolean" }).notNull().default(false), // user-bookmarked
});

// Insert schemas
export const insertSearchSchema = createInsertSchema(searches).omit({ id: true });
export const insertResourceSchema = createInsertSchema(resources).omit({ id: true });

// Types
export type InsertSearch = z.infer<typeof insertSearchSchema>;
export type InsertResource = z.infer<typeof insertResourceSchema>;
export type Search = typeof searches.$inferSelect;
export type Resource = typeof resources.$inferSelect;
