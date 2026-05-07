# Article Optimizer

A 4-stage SEO content pipeline for editorial workflows, powered by **DeepSeek V4**.

## What it does

Process up to 5 articles in one batch through:

1. **Theme + Intent auto-detection** — DeepSeek reads each article and infers the publication's niche, audience, tone, primary search intent (informational / commercial / transactional / navigational), key entities, and structural signature.
2. **Internal & Authority Link Insertion** — places markdown links naturally, never inside headings, code blocks, or table cells.
3. **MarketMuse Range Optimization** — rewrites prose so each topic's count lands inside its range, with **three hard guardrails**: no artificial stuffing, no SEO-intent drift, and word count capped at +10% of original.
4. **Chart Selection** — picks the 1–2 most visualizable tables per article. You choose to embed them in the markdown or download separately as PNGs.

## DeepSeek V4 models

This tool calls **DeepSeek V4** — released April 24, 2026. The legacy `deepseek-chat` and `deepseek-reasoner` aliases are deprecated and will be retired July 24, 2026.

Available models:
- **`deepseek-v4-pro`** — 1.6T params (49B active), frontier tier
- **`deepseek-v4-flash`** — 284B params (13B active), fast and cheap

Both support 1M token context and three thinking modes: `non-thinking` (direct), `thinking` (chain-of-thought), `thinking-max` (deepest reasoning).

### Which model runs each stage

The Setup screen shows the exact assignment for each preset. The defaults:

| Stage | Balanced (default) | Max Accuracy |
|---|---|---|
| Theme detection | V4-Flash, non-thinking | V4-Flash, thinking |
| Link insertion | V4-Flash, thinking | V4-Pro, thinking |
| Density rewrite | V4-Pro, thinking | V4-Pro, thinking-max |
| Chart selection | V4-Pro, thinking | V4-Pro, thinking |
| Title extraction | V4-Flash, non-thinking | V4-Flash, non-thinking |

The hardest stage (density rewrite) gets the most reasoning power, because that's where structural and word-count drift happens most often.

## The three quality guardrails

After every density rewrite, the tool runs three validations locally — without calling DeepSeek again:

### 1. Topic ranges
Each term is re-counted in the output. If any term landed outside its range, it gets flagged red ✗ in the Topic Coverage report.

### 2. Word count budget (+10% hard ceiling)
Original article word count is captured before processing. The output is re-counted; if it exceeds +10%, the scorecard turns red. The density prompt also passes the budget (max words) to the model so it stays aware of the constraint.

### 3. Structure preservation
Before and after, the tool computes a structural fingerprint: count of H1/H2/H3 headings, bullet/numbered list items, code blocks, tables, table rows, images, blockquotes. Any deviation from the original (with small tolerance for legitimate paragraph splits) flags the article. Heading hierarchy and code blocks are strict — any change is an error.

The Output screen shows a **three-cell scorecard** for every article. Pass = green ✓, fail = red ✗ with details and a one-click "Retry full pipeline for this article" button.

## What the prompt actually tells DeepSeek

The density-optimization system prompt is now ~600 words of explicit rules covering:

- Word count ceiling expressed as a hard number ("Max allowed: ${maxWords} words")
- "NEVER add filler sentences whose sole purpose is to mention a topic"
- "Each new mention MUST be useful prose — adding information, transitioning between ideas, or naturally substituting for a pronoun"
- "Spread new mentions across at least 60% of the article's paragraphs"
- "Do NOT change the article's primary search intent"
- "Do NOT alter the argumentative thesis, the conclusion, or any factual claims"
- "Do NOT introduce new entities, products, statistics, names, or quotes that weren't in the original"
- "Heading hierarchy: UNCHANGED. Lists: UNCHANGED. Tables: UNCHANGED. Code blocks: byte-for-byte unchanged. Existing markdown links: UNCHANGED."

The detected theme context (niche, audience, intent, structural signature, key entities) is passed in as preservation requirements — the model is told to maintain them throughout the rewrite.

## Setup

### StackBlitz

1. New project → Vite + React (or import this folder).
2. Replace generated files with these.
3. Auto-installs and runs.

### Local

```bash
npm install
npm run dev
```

Open <http://localhost:5173>.

## DeepSeek API key

Get one from <https://platform.deepseek.com/api_keys>. Stored in your browser's localStorage; sent only to api.deepseek.com.

## MarketMuse paste format

Paste the entire MarketMuse export (50+ rows OK) into the Topics step:

```
Related Topics	Suggested Distribution
how to record a podcast	3-10
apple podcasts	1-2
recording	10+
podcast recording	3-10
podcast	10+
video podcast	1-2
google podcast	1-2
audio interface	1-2
```

Header row auto-skipped. Tab/comma/colon/multi-space separators all work. Range formats: `N-M`, `N+`, single `N`. Duplicates are merged.

## Charts: embed or separate

Each article has an "Embed charts in markdown" toggle:
- **ON** (default) — charts inline as base64 PNGs in the `.md`. Self-contained.
- **OFF** — `.md` exports plain. Charts available as separate `.png` downloads.

Per-chart download buttons available regardless.

## Clearing data

- **Setup** — "⚠ Reset Everything" wipes API key, articles, links, topics
- **Articles / Links / Topics** — "✕ Clear Article N" and "⚠ Clear All Articles"

Confirmation prompts on every destructive action.

## Architecture

```
src/
├── App.jsx                          # Stepper + state + retry handler
├── components/
│   ├── SettingsPanel.jsx            # API key, V4 preset selector, per-stage model badges
│   ├── ArticleInput.jsx             # 5-tab article editor + clear
│   ├── LinkEditor.jsx               # Per-article link database + clear
│   ├── TopicEditor.jsx              # Paste-first MarketMuse editor + filter + dedup
│   ├── ProcessingPanel.jsx          # Live pipeline progress + theme reveal
│   ├── OutputView.jsx               # Verification scorecard + theme + coverage + charts
│   └── ChartRenderer.jsx            # Recharts wrappers
└── lib/
    ├── deepseek.js                  # V4 API client with thinking-mode support
    ├── prompts.js                   # Hardened SEO/structure/word-count rules
    ├── pipeline.js                  # Orchestrator + 3-pass verification
    └── chartEmbed.js                # PNG conversion + markdown embedding
```

## Notes on accuracy

**No LLM hits 100% accuracy on creative rewriting under constraints.** This is a fundamental property of language models, not a DeepSeek limitation. Even with `deepseek-v4-pro` thinking-max, you'll occasionally see a topic count land at 9 instead of 10, or a paragraph that adds slightly more words than it needed to.

What this tool does that minimizes drift:

1. **V4 Pro Thinking mode** for the hardest stages
2. **Explicit rules** in the prompt covering every failure mode (stuffing, intent drift, structure mangling, word-count bloat)
3. **Detected theme context** passed to the rewriter so it knows what to preserve
4. **Three local verification passes** — counts, word budget, structure
5. **Per-article retry** — if the scorecard fails, one click re-runs just that article without re-processing the others

What it can't do is guarantee. If verification fails twice in a row on the same article, the safest move is to look at the input — sometimes the request is genuinely impossible (e.g., asking for 30 mentions of a 5-syllable phrase in a 600-word article without stuffing).
