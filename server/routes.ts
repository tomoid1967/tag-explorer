import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";

// Perplexity API call helper
async function searchWithPerplexity(tags: string[]): Promise<{
  title: string;
  url: string;
  description: string;
  sourceType: string;
  relevanceScore: number;
  relevanceReason: string;
  tags: string[];
}[]> {
  const apiKey = process.env.PERPLEXITY_API_KEY;
  if (!apiKey) throw new Error("PERPLEXITY_API_KEY not set");

  const tagList = tags.join(", ");

  const systemPrompt = `You are a research assistant for a brand management expert. 
Your task: Given a set of conceptual tags, find the highest-quality resources (articles, academic papers, YouTube videos, podcasts, essays) that are relevant to those concepts — even if they are not explicitly about brand management.
For each resource, assess its relevance to brand management practice and theory (brand identity, consumer psychology, brand equity, advertising effectiveness, semiotics, cultural analysis, behavioral economics, etc.).
Return ONLY a valid JSON array of objects. No markdown, no explanation, just the JSON array.
Each object must have these exact fields:
- title: string (full title of the resource)
- url: string (direct, working URL)
- description: string (2-3 sentences describing the resource and its key insights)
- sourceType: "web" | "academic" | "youtube" | "podcast"
- relevanceScore: number 1-100 (how relevant to brand management)
- relevanceReason: string (1-2 sentences explaining why this is relevant to brand management)
- tags: string[] (which of the input tags this resource addresses)

Return 6-10 results, prioritizing quality and diversity of source types. Include at least one academic source if possible. Only return URLs you are confident exist.`;

  const userPrompt = `Find quality resources for these conceptual tags: ${tagList}

Focus on foundational texts, seminal papers, influential talks, and insightful articles. Include adjacent disciplines (anthropology, cognitive science, semiotics, behavioral economics, sociology) where they have strong brand management relevance.`;

  const response = await fetch("https://api.perplexity.ai/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "sonar",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.2,
      max_tokens: 4000,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Perplexity API error: ${response.status} — ${errorText}`);
  }

  const data = await response.json() as any;
  const content = data.choices?.[0]?.message?.content ?? "";

  // Parse JSON from response (may be wrapped in markdown code blocks)
  const jsonMatch = content.match(/\[[\s\S]*\]/);
  if (!jsonMatch) throw new Error("No JSON array found in response");

  const parsed = JSON.parse(jsonMatch[0]);
  return parsed;
}

export function registerRoutes(httpServer: Server, app: Express) {
  // POST /api/search — run a new tag search
  app.post("/api/search", async (req, res) => {
    try {
      const { tags } = req.body;
      if (!Array.isArray(tags) || tags.length === 0) {
        return res.status(400).json({ error: "tags must be a non-empty array" });
      }

      const now = new Date().toISOString();
      const search = storage.createSearch({ tags: JSON.stringify(tags), searchedAt: now });

      // Call Perplexity
      const results = await searchWithPerplexity(tags);

      // Save each result
      const saved = results.map(r => storage.createResource({
        searchId: search.id,
        title: r.title,
        url: r.url,
        description: r.description,
        sourceType: r.sourceType,
        relevanceScore: r.relevanceScore,
        relevanceReason: r.relevanceReason,
        tags: JSON.stringify(r.tags),
        savedAt: now,
        isSaved: false,
      }));

      res.json({ search, resources: saved });
    } catch (err: any) {
      console.error("Search error:", err);
      res.status(500).json({ error: err.message ?? "Search failed" });
    }
  });

  // GET /api/searches — recent search history
  app.get("/api/searches", (_req, res) => {
    const searches = storage.getRecentSearches(30);
    res.json(searches);
  });

  // GET /api/searches/:id/resources
  app.get("/api/searches/:id/resources", (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "invalid id" });
    const results = storage.getResourcesBySearchId(id);
    res.json(results);
  });

  // PATCH /api/resources/:id/toggle-saved
  app.patch("/api/resources/:id/toggle-saved", (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "invalid id" });
    const updated = storage.toggleSaved(id);
    if (!updated) return res.status(404).json({ error: "not found" });
    res.json(updated);
  });

  // GET /api/saved — all bookmarked resources
  app.get("/api/saved", (_req, res) => {
    res.json(storage.getSavedResources());
  });

  // DELETE /api/searches/:id
  app.delete("/api/searches/:id", (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "invalid id" });
    storage.deleteSearch(id);
    res.json({ success: true });
  });
}
