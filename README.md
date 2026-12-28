# FOREAI — UI prototype

Static UI for FOREAI, an AI-powered discovery platform for foreclosure, bank-auction and open-sale property in India. **UI only**: no backend, no API calls, no state. All data is hardcoded in `lib/properties.ts`.

The admin panel lives in `../admin` (separate app and deployment).

## Run

```bash
npm install
npm run dev     # http://localhost:3000
```

## Screens

| Route | Screen |
| --- | --- |
| `/` | Home — hero, AI search, filter bar, editorial listings, how it works, footer |
| `/assistant` | AI assistant chat with a sample conversation and in-chat property cards |
| `/property/[id]` | Property detail — gallery, facts, description, documents, Ask-AI panel, contact form |

Example detail page: `/property/koramangala-garden-villa`.

## Structure

```
app/                      routes (App Router)
components/
  SiteHeader, SiteFooter  public chrome
  ui/                     Logo, Icons, Labels (SaleLabel, StatusText, StatusBadge, SectionKicker)
  home/                   Hero, AISearch, FilterBar, Listings, HowItWorks
  property/               PropertyCard (feature | standard | tall | wide | row | mini), Gallery,
                          DocumentsList, AskAIPanel, ContactForm
  chat/                   ChatMessage, ChatInput
lib/properties.ts         10 mock properties + ₹ / sq ft formatters
```

## Design tokens (`tailwind.config.ts`)

- `cream #F5F1EA` background · `ink #141210` text · `terracotta #C2502E` accent · `paper #ECE5D8` secondary surface
- Fraunces (display serif) + Inter Tight (body), self-hosted via Fontsource
- Radii 0–4px; thin black rules instead of shadows; sale type as small uppercase labels

Images are Unsplash URLs loaded with plain `<img>` tags — swap them in `lib/properties.ts`.
