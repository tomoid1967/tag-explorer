import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Link } from "wouter";
import { Bookmark, BookmarkCheck, ExternalLink, ArrowLeft } from "lucide-react";
import type { Resource } from "@shared/schema";

function parseTags(json: string): string[] {
  try { return JSON.parse(json); } catch { return []; }
}

const SOURCE_ICONS: Record<string, string> = { web: "🌐", academic: "📄", youtube: "▶️", podcast: "🎙️" };
const SOURCE_LABELS: Record<string, string> = { web: "Web", academic: "Akademický", youtube: "YouTube", podcast: "Podcast" };

function RelevanceBar({ score }: { score: number }) {
  const color = score >= 80 ? "bg-emerald-500" : score >= 60 ? "bg-blue-500" : score >= 40 ? "bg-amber-500" : "bg-red-500";
  return (
    <div className="relevance-bar w-full">
      <div className={`relevance-fill ${color}`} style={{ width: `${score}%` }} />
    </div>
  );
}

export default function SavedResources() {
  const qc = useQueryClient();
  const { data: saved = [], isLoading } = useQuery<Resource[]>({ queryKey: ["/api/saved"] });

  const saveMutation = useMutation({
    mutationFn: (id: number) => apiRequest("PATCH", `/api/resources/${id}/toggle-saved`).then(r => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/saved"] });
    },
  });

  return (
    <div className="min-h-screen bg-background text-foreground px-6 py-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors mb-4">
          <ArrowLeft className="w-3.5 h-3.5" />
          Zpět na vyhledávání
        </Link>
        <h1 className="text-base font-bold text-foreground">Uložené záložky</h1>
        <p className="text-xs text-muted-foreground mt-1">{saved.length} uložených zdrojů</p>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Načítám...</p>
      ) : saved.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <Bookmark className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Žádné uložené záložky.</p>
          <p className="text-xs mt-1">Klikni na ikonu záložky u zdroje pro uložení.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {saved.map(resource => {
            const tags = parseTags(resource.tags);
            const sourceClass = `badge-${resource.sourceType}`;
            return (
              <div key={resource.id} className="resource-card rounded-lg border border-border bg-card p-4 flex flex-col gap-3" data-testid={`saved-card-${resource.id}`}>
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
                    >
                      <span className="flex-1">{resource.title}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-0.5 opacity-40 group-hover:opacity-100 transition-opacity" />
                    </a>
                  </div>
                  <button
                    onClick={() => saveMutation.mutate(resource.id)}
                    className="shrink-0 text-primary hover:text-muted-foreground transition-colors mt-0.5"
                    title="Odebrat záložku"
                    data-testid={`btn-unsave-${resource.id}`}
                  >
                    <BookmarkCheck className="w-4 h-4" />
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
          })}
        </div>
      )}

      <div className="mt-12 pt-4 border-t border-border">
        <a href="https://www.perplexity.ai/computer" target="_blank" rel="noopener noreferrer" className="text-xs text-muted-foreground">
          Created with Perplexity Computer
        </a>
      </div>
    </div>
  );
}
