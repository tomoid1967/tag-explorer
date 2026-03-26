import { useState, useRef, KeyboardEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Link } from "wouter";
import { Bookmark, BookmarkCheck, ExternalLink, Trash2, Clock, Sparkles, Search, X, ChevronDown, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import type { Search as SearchRecord, Resource } from "@shared/schema";

// --- helpers ---
function parseTags(json: string): string[] {
  try { return JSON.parse(json); } catch { return []; }
}

const SOURCE_ICONS: Record<string, string> = {
  web: "🌐",
  academic: "📄",
  youtube: "▶️",
  podcast: "🎙️",
};

const SOURCE_LABELS: Record<string, string> = {
  web: "Web",
  academic: "Akademický",
  youtube: "YouTube",
  podcast: "Podcast",
};

function RelevanceBar({ score }: { score: number }) {
  const color =
    score >= 80 ? "bg-emerald-500" :
    score >= 60 ? "bg-blue-500" :
    score >= 40 ? "bg-amber-500" :
    "bg-red-500";
  return (
    <div className="relevance-bar w-full">
      <div className={`relevance-fill ${color}`} style={{ width: `${score}%` }} />
    </div>
  );
}

function ResourceCard({ resource, onToggleSave }: { resource: Resource; onToggleSave: (id: number) => void }) {
  const tags = parseTags(resource.tags);
  const sourceClass = `badge-${resource.sourceType}`;
  return (
    <div className="resource-card rounded-lg border border-border bg-card p-4 flex flex-col gap-3" data-testid={`card-resource-${resource.id}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className={`tag-pill border text-xs px-2 py-0.5 rounded-full ${sourceClass}`}>
              {SOURCE_ICONS[resource.sourceType]} {SOURCE_LABELS[resource.sourceType] ?? resource.sourceType}
            </span>
            {tags.map(t => (
              <span key={t} className="tag-pill text-xs">{t}</span>
            ))}
          </div>
          <a
            href={resource.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-semibold text-foreground hover:text-primary transition-colors line-clamp-2 leading-snug group flex items-start gap-1"
            data-testid={`link-resource-${resource.id}`}
          >
            <span className="flex-1">{resource.title}</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-0.5 opacity-40 group-hover:opacity-100 transition-opacity" />
          </a>
        </div>
        <button
          onClick={() => onToggleSave(resource.id)}
          className="shrink-0 text-muted-foreground hover:text-primary transition-colors mt-0.5"
          title={resource.isSaved ? "Odebrat záložku" : "Uložit"}
          data-testid={`btn-save-${resource.id}`}
        >
          {resource.isSaved ? <BookmarkCheck className="w-4 h-4 text-primary" /> : <Bookmark className="w-4 h-4" />}
        </button>
      </div>

      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">{resource.description}</p>

      <div>
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-muted-foreground">Relevance k brand managementu</span>
          <span className="text-xs font-mono font-semibold text-foreground">{resource.relevanceScore}/100</span>
        </div>
        <RelevanceBar score={resource.relevanceScore} />
        <p className="text-xs text-muted-foreground mt-1.5 italic leading-relaxed">{resource.relevanceReason}</p>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="rounded-lg border border-border bg-card p-4 flex flex-col gap-3">
      <div className="skeleton-shimmer h-3 w-24 rounded" />
      <div className="skeleton-shimmer h-4 w-full rounded" />
      <div className="skeleton-shimmer h-4 w-3/4 rounded" />
      <div className="skeleton-shimmer h-12 w-full rounded" />
      <div className="skeleton-shimmer h-2 w-full rounded" />
    </div>
  );
}

function HistoryItem({
  search,
  isActive,
  onClick,
  onDelete,
}: {
  search: SearchRecord;
  isActive: boolean;
  onClick: () => void;
  onDelete: (id: number) => void;
}) {
  const tags = parseTags(search.tags);
  const date = new Date(search.searchedAt);
  const dateStr = date.toLocaleDateString("cs-CZ", { day: "numeric", month: "short" });

  return (
    <div
      className={`group flex items-center gap-2 px-3 py-2 rounded-md cursor-pointer transition-colors ${
        isActive ? "bg-primary/15 text-primary" : "hover:bg-secondary text-muted-foreground hover:text-foreground"
      }`}
      onClick={onClick}
      data-testid={`history-item-${search.id}`}
    >
      <Clock className="w-3 h-3 shrink-0 opacity-60" />
      <div className="flex-1 min-w-0">
        <div className="text-xs font-medium truncate">{tags.join(", ")}</div>
        <div className="text-xs opacity-50">{dateStr}</div>
      </div>
      <button
        onClick={(e) => { e.stopPropagation(); onDelete(search.id); }}
        className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
        data-testid={`btn-delete-${search.id}`}
      >
        <Trash2 className="w-3 h-3" />
      </button>
    </div>
  );
}

export default function TagExplorer() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [inputValue, setInputValue] = useState("");
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [activeSearchId, setActiveSearchId] = useState<number | null>(null);
  const [showHistory, setShowHistory] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);

  // Search history
  const { data: history = [] } = useQuery<SearchRecord[]>({
    queryKey: ["/api/searches"],
  });

  // Resources for active search
  const { data: activeResources = [], isLoading: loadingResources } = useQuery<Resource[]>({
    queryKey: ["/api/searches", activeSearchId, "resources"],
    queryFn: () => apiRequest("GET", `/api/searches/${activeSearchId}/resources`).then(r => r.json()),
    enabled: activeSearchId !== null,
  });

  // Perform search
  const searchMutation = useMutation({
    mutationFn: (tags: string[]) => apiRequest("POST", "/api/search", { tags }).then(r => r.json()),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["/api/searches"] });
      setActiveSearchId(data.search.id);
      setActiveTags([]);
      setInputValue("");
    },
    onError: (err: any) => {
      toast({ title: "Chyba při vyhledávání", description: err.message, variant: "destructive" });
    },
  });

  // Toggle save
  const saveMutation = useMutation({
    mutationFn: (id: number) => apiRequest("PATCH", `/api/resources/${id}/toggle-saved`).then(r => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/searches", activeSearchId, "resources"] });
      qc.invalidateQueries({ queryKey: ["/api/saved"] });
    },
  });

  // Delete search
  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/searches/${id}`).then(r => r.json()),
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ["/api/searches"] });
      if (activeSearchId === id) setActiveSearchId(null);
    },
  });

  // Tag input handlers
  function addTag(value: string) {
    const cleaned = value.trim().toLowerCase().replace(/\s+/g, "_");
    if (cleaned && !activeTags.includes(cleaned)) {
      setActiveTags(prev => [...prev, cleaned]);
    }
    setInputValue("");
  }

  function removeTag(tag: string) {
    setActiveTags(prev => prev.filter(t => t !== tag));
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === "," || e.key === "Tab") {
      e.preventDefault();
      if (inputValue.trim()) addTag(inputValue);
      else if (activeTags.length > 0) handleSearch();
    } else if (e.key === "Backspace" && !inputValue && activeTags.length > 0) {
      setActiveTags(prev => prev.slice(0, -1));
    }
  }

  function handleSearch() {
    if (activeTags.length === 0 && !inputValue.trim()) return;
    const tags = inputValue.trim() ? [...activeTags, inputValue.trim().toLowerCase().replace(/\s+/g, "_")] : activeTags;
    searchMutation.mutate(tags);
  }

  const isLoading = searchMutation.isPending;

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 border-r border-border flex flex-col overflow-hidden bg-card">
        {/* Logo */}
        <div className="px-4 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <svg viewBox="0 0 28 28" className="w-7 h-7 shrink-0" fill="none" aria-label="Tag Explorer">
              <rect width="28" height="28" rx="6" fill="hsl(211,73%,40%)" />
              <circle cx="10" cy="14" r="4" stroke="white" strokeWidth="2" />
              <line x1="13.5" y1="10.5" x2="19" y2="7" stroke="white" strokeWidth="2" strokeLinecap="round" />
              <line x1="13.5" y1="17.5" x2="19" y2="21" stroke="white" strokeWidth="2" strokeLinecap="round" />
              <circle cx="20" cy="7" r="2.5" fill="hsl(174,60%,45%)" />
              <circle cx="20" cy="21" r="2.5" fill="hsl(174,60%,45%)" />
            </svg>
            <div>
              <div className="text-sm font-bold text-foreground leading-none">Tag Explorer</div>
              <div className="text-xs text-muted-foreground mt-0.5">Brand Management</div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="px-3 py-3 border-b border-border">
          <Link
            href="/"
            className="flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium bg-primary/15 text-primary"
          >
            <Search className="w-3.5 h-3.5" />
            Hledat zdroje
          </Link>
          <Link
            href="/saved"
            className="flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors mt-1"
          >
            <BookmarkCheck className="w-3.5 h-3.5" />
            Uložené záložky
          </Link>
        </nav>

        {/* History */}
        <div className="flex-1 overflow-y-auto py-2">
          <button
            onClick={() => setShowHistory(v => !v)}
            className="flex items-center gap-1.5 px-4 py-1.5 w-full text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
          >
            {showHistory ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            Historie ({history.length})
          </button>
          {showHistory && (
            <div className="px-2 mt-1 flex flex-col gap-0.5">
              {history.length === 0 && (
                <p className="px-3 py-2 text-xs text-muted-foreground">Zatím žádná hledání</p>
              )}
              {history.map(s => (
                <HistoryItem
                  key={s.id}
                  search={s}
                  isActive={activeSearchId === s.id}
                  onClick={() => setActiveSearchId(s.id)}
                  onDelete={(id) => deleteMutation.mutate(id)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-border">
          <a
            href="https://www.perplexity.ai/computer"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            Created with Perplexity Computer
          </a>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="px-6 py-4 border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10">
          <div className="max-w-4xl mx-auto">
            <h1 className="text-base font-bold text-foreground mb-1">Vyhledávání zdrojů podle tagů</h1>
            <p className="text-xs text-muted-foreground mb-3">
              Zadej konceptuální tagy (např. <code className="bg-secondary px-1 py-0.5 rounded text-xs">thick_description</code>, <code className="bg-secondary px-1 py-0.5 rounded text-xs">geertz</code>, <code className="bg-secondary px-1 py-0.5 rounded text-xs">associative_network</code>) — AI najde kvalitní zdroje a posoudí jejich relevanci pro brand management.
            </p>

            {/* Tag input */}
            <div
              className="search-input-glow flex flex-wrap items-center gap-2 px-3 py-2.5 rounded-lg border border-border bg-input cursor-text min-h-[44px]"
              onClick={() => inputRef.current?.focus()}
              data-testid="tag-input-wrapper"
            >
              {activeTags.map(tag => (
                <span key={tag} className="tag-pill tag-pill-removable cursor-pointer" onClick={() => removeTag(tag)} data-testid={`active-tag-${tag}`}>
                  {tag}
                  <X className="w-3 h-3" />
                </span>
              ))}
              <input
                ref={inputRef}
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={activeTags.length === 0 ? "Zadej tag a stiskni Enter nebo čárku..." : "Přidat další tag..."}
                className="flex-1 min-w-32 bg-transparent outline-none text-sm text-foreground placeholder:text-muted-foreground"
                disabled={isLoading}
                data-testid="input-tag"
              />
              {(activeTags.length > 0 || inputValue.trim()) && (
                <Button
                  size="sm"
                  onClick={handleSearch}
                  disabled={isLoading}
                  className="h-7 px-3 text-xs shrink-0"
                  data-testid="btn-search"
                >
                  {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  {isLoading ? "Hledám..." : "Hledat"}
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1.5">
              Enter nebo čárka pro přidání tagu · Enter pro spuštění hledání · Backspace pro smazání posledního tagu
            </p>
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          <div className="max-w-4xl mx-auto">
            {/* Loading */}
            {isLoading && (
              <div>
                <div className="flex items-center gap-2 mb-4 text-sm text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                  AI prohledává web, akademické zdroje a video...
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
                </div>
              </div>
            )}

            {/* Results */}
            {!isLoading && activeSearchId !== null && (
              <div>
                {loadingResources ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
                  </div>
                ) : activeResources.length > 0 ? (
                  <>
                    <div className="flex items-center gap-3 mb-4">
                      <span className="text-sm font-medium text-foreground">{activeResources.length} zdrojů nalezeno</span>
                      <span className="text-xs text-muted-foreground">·</span>
                      <span className="text-xs text-muted-foreground">
                        Průměrná relevance: {Math.round(activeResources.reduce((a, r) => a + r.relevanceScore, 0) / activeResources.length)}/100
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {activeResources.map(r => (
                        <ResourceCard key={r.id} resource={r} onToggleSave={(id) => saveMutation.mutate(id)} />
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="text-center py-20 text-muted-foreground">
                    <Search className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p className="text-sm">Žádné výsledky pro toto hledání.</p>
                  </div>
                )}
              </div>
            )}

            {/* Empty state */}
            {!isLoading && activeSearchId === null && (
              <div className="text-center py-24 text-muted-foreground">
                <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center mx-auto mb-4">
                  <Sparkles className="w-7 h-7 text-primary" />
                </div>
                <h2 className="text-sm font-semibold text-foreground mb-2">Začni zadáním tagů</h2>
                <p className="text-xs max-w-sm mx-auto leading-relaxed">
                  Tagy mohou být jména autorů, koncepty, teorie nebo disciplíny — AI posoudí jejich relevanci k brand managementu a najde kvalitní zdroje.
                </p>
                <div className="flex flex-wrap justify-center gap-2 mt-5">
                  {["thick_description", "geertz", "associative_network", "mental_availability", "salience", "semiotic", "behavioral_economics"].map(t => (
                    <button
                      key={t}
                      className="tag-pill cursor-pointer hover:bg-primary/25 transition-colors"
                      onClick={() => setActiveTags(prev => prev.includes(t) ? prev : [...prev, t])}
                      data-testid={`suggestion-${t}`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
