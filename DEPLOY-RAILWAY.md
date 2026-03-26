# Nasazení Tag Explorer na Railway

## Co budeš potřebovat
- Účet na [railway.app](https://railway.app) (přihlásit se přes GitHub)
- Svůj Perplexity API klíč (získáš na [perplexity.ai/settings/api](https://www.perplexity.ai/settings/api))
- Git nainstalovaný lokálně

---

## Krok 1 — Nahraj projekt na GitHub

Složku `tag-explorer` nahraj jako nový GitHub repozitář:

```bash
cd tag-explorer
git init
git add .
git commit -m "initial commit"
# Vytvoř nový repozitář na github.com a pak:
git remote add origin https://github.com/TVOJE-UZIVATELSKE-JMENO/tag-explorer.git
git push -u origin main
```

---

## Krok 2 — Nasaď na Railway

1. Jdi na [railway.app](https://railway.app) → **New Project**
2. Zvol **Deploy from GitHub repo**
3. Vyber repozitář `tag-explorer`
4. Railway automaticky detekuje `railway.toml` a spustí build

---

## Krok 3 — Nastav environment variable

V Railway dashboardu:
1. Otevři projekt → záložka **Variables**
2. Přidej proměnnou:
   - **Name:** `PERPLEXITY_API_KEY`
   - **Value:** tvůj API klíč z perplexity.ai

Railway automaticky restartuje aplikaci.

---

## Krok 4 — Získej URL a aktualizuj dashboard

1. V Railway dashboardu → záložka **Settings** → **Networking** → **Generate Domain**
2. Dostaneš URL ve tvaru `https://tag-explorer-xxx.railway.app`
3. Tuto URL vlož do hlavního brand dashboardu jako odkaz na Tag Explorer

---

## Cena
- Railway **free tier**: 500 hodin/měsíc zdarma (pro osobní použití stačí)
- Nebo **Hobby plán**: $5/měsíc za neomezený provoz
