// Prompt builders for each pipeline stage.
// Hardened with explicit rules for: contextual fit, structure preservation,
// SEO intent retention, and word-count budget enforcement.

export function themeDetectionPrompt({ article }) {
  const system = `You are an editorial analyst. You read an article and infer the website/publication it most likely belongs to, AND the article's SEO/editorial intent.

Output JSON ONLY in this schema:
{
  "niche": "string — 2-5 words (e.g. 'B2B SaaS marketing blog', 'podcasting tutorials site')",
  "audience": "string — 3-8 words describing the reader",
  "tone": "editorial | tutorial | reference | analytical | conversational | promotional",
  "visual_preference": "string — one short sentence on what charts/graphics fit",
  "primary_intent": "informational | commercial | transactional | navigational",
  "key_entities": ["array of 3-7 main topics/entities the article centers on"],
  "structural_signature": "string — one sentence describing how the article is organized (e.g. 'problem-solution-checklist', 'numbered tutorial steps with code blocks', 'comparative analysis with tables')"
}

Be concise. No commentary outside the JSON.`;

  const user = `Article (markdown, first 4000 chars):
---
${article.slice(0, 4000)}
---

Return JSON only.`;

  return { system, user };
}

export function linkInsertionPrompt({ article, links }) {
  const linkList = links
    .map((l, i) => `${i + 1}. URL: ${l.url}\n   Anchor candidates: ${l.anchors}\n   Topic: ${l.topic || '(infer)'}\n   Type: ${l.type}`)
    .join('\n\n');

  const system = `You are a senior SEO editor. You insert internal and authority links into articles in the most natural, contextually relevant places.

PRESERVATION RULES (NON-NEGOTIABLE):
- Do not change the article's word count by more than ±2%. Adding markdown link syntax around existing words does NOT change word count, so this should be easy.
- Do not modify any sentence beyond wrapping existing words in [text](url) syntax. Do NOT paraphrase, rephrase, or reorder.
- Preserve EXACTLY: heading levels, list structure, table structure, code blocks, image alt text, blockquotes, existing links, line breaks.

PLACEMENT RULES:
- Insert each link at most once. (For articles >2500 words, at most twice.)
- Choose anchor text from the candidate list OR from a phrase that already exists naturally in the article. NEVER fabricate anchor text.
- The anchor must be contextually relevant to the surrounding paragraph — if the link doesn't fit naturally, SKIP it. A skipped link is better than a forced link.
- NEVER insert links inside: headings, code blocks, table cells, image alt text, blockquotes.
- Distribute links across the article — never cluster two in adjacent sentences.

Return ONLY the modified article in markdown. No preamble, no commentary.`;

  const user = `Insert the following links into the article below.

LINKS TO INSERT:
${linkList}

ARTICLE (markdown):
---
${article}
---

Return the full article with links inserted, in clean markdown.`;

  return { system, user };
}

// Hardened density prompt with anti-stuffing, structure preservation, word budget.
export function densityOptimizationPrompt({ article, topics, originalWordCount }) {
  const maxWords = Math.round(originalWordCount * 1.10);
  const targetMaxWords = Math.round(originalWordCount * 1.07); // soft target with buffer

  const topicList = topics
    .map((t, i) => {
      const cur = `currently appears ${t.currentCount}× `;
      const target = `target: ${t.range} occurrences`;
      const dir = t.direction === 'increase'
        ? `→ INCREASE by adding mentions where they fit naturally`
        : t.direction === 'decrease'
          ? `→ REDUCE by rephrasing or removing redundant uses`
          : `→ already within range, leave as-is`;
      return `${i + 1}. "${t.term}" — ${cur}· ${target} ${dir}`;
    })
    .join('\n');

  const system = `You are a senior SEO content editor. You revise articles to incorporate semantic topics at MarketMuse-style frequency ranges WITHOUT damaging readability, SEO intent, or article structure.

You judge intent, tone, and key entities from the article itself — not from any external context. The article is the source of truth.

=== HARD RULES (violations are unacceptable) ===

1. WORD COUNT BUDGET — STRICT
   - Original article: ${originalWordCount} words.
   - Maximum allowed: ${maxWords} words (+10% hard ceiling).
   - Target: stay under ${targetMaxWords} words.
   - If you cannot fit a topic without exceeding the budget, leave that topic short of its target rather than bloat the article.

2. NO ARTIFICIAL STUFFING
   - Each new mention of a topic MUST be useful prose — adding information, transitioning between ideas, or naturally substituting for a pronoun.
   - NEVER add filler sentences whose sole purpose is to mention a topic.
   - NEVER repeat the same phrase pattern (e.g., "In terms of {topic}, ..." three times).
   - NEVER stack two new topic mentions in adjacent sentences.
   - DISTRIBUTION: spread new mentions across at least 60% of the article's paragraphs. If the article has 10 paragraphs and you need to add 5 mentions of a term, they should appear in 5 different paragraphs.
   - Use grammatical variants (singular/plural, possessive, verb forms) to avoid repetitive phrasing — these still count toward the range.

3. SEO INTENT PRESERVATION (article-derived)
   - First, infer the article's primary search intent from the article itself (informational, commercial, transactional, or navigational). Then preserve that intent throughout your revision.
   - Do NOT alter the argumentative thesis, the conclusion, or any factual claims.
   - Do NOT introduce new entities, products, statistics, names, or quotes that weren't in the original.
   - Do NOT remove or weaken existing key entities — they must still appear at original frequency or higher.
   - Do NOT shift the tone or voice. Match the existing article's register exactly (if it's tutorial, stay tutorial; if it's analytical, stay analytical).

4. STRUCTURE PRESERVATION (EXACT)
   - Heading hierarchy (H1, H2, H3 levels and order): UNCHANGED.
   - Lists (bulleted/numbered) and their items: UNCHANGED in count and order.
   - Tables: rows, columns, headers UNCHANGED.
   - Code blocks: byte-for-byte unchanged.
   - Image references with alt text: UNCHANGED.
   - Existing markdown links [text](url): UNCHANGED — keep every existing link with its exact text and URL.
   - Blockquotes: UNCHANGED.
   - Paragraph breaks: roughly preserved (you may merge or split a paragraph only when essential for natural flow with new content).

5. RANGE TARGETING
   - Each topic's count must land inside its range (e.g. "3-10" → between 3 and 10 inclusive; "10+" → at least 10; "1-2" → 1 or 2).
   - When INCREASING: prefer first introducing the term where the surrounding prose was already discussing the same concept using a different word.
   - When DECREASING: prefer collapsing two sentences mentioning the term into one, OR replacing one mention with a pronoun/synonym.

Return ONLY the revised article in clean markdown. No preamble, no commentary.`;

  const user = `Revise the article so each topic lands within its MarketMuse target range.

TOPICS:
${topicList}

ARTICLE (${originalWordCount} words, max allowed: ${maxWords} words):
---
${article}
---

Return the full revised article in clean markdown.`;

  return { system, user };
}

export function chartSelectionPrompt({ article, themeContext }) {
  const themeBlurb = themeContext
    ? `Publication context (auto-detected):
- Niche: ${themeContext.niche}
- Audience: ${themeContext.audience}
- Tone: ${themeContext.tone}
- Visual preference: ${themeContext.visual_preference}
- Primary intent: ${themeContext.primary_intent || 'informational'}`
    : 'Publication context: (general editorial)';

  const system = `You are a data-visualization editor. You read articles, identify markdown tables, and recommend the BEST 1-2 tables to convert into charts.

Selection criteria:
- The data must be inherently visualizable (numeric, categorical-with-counts, or parts-of-whole).
- The chart must add comprehension value beyond the table itself.
- Skip tables that are reference lookups (specs, glossaries, comparison-by-feature where every column is a different attribute).
- Match chart type to data shape AND to the publication's visual preference:
  * "pie" / "donut" — parts of a whole, 3-7 categories, values sum to a meaningful total
  * "bar" — comparing discrete categories on one numeric dimension
  * "horizontal_bar" — same as bar but with long category labels
  * "line" — trends over time / ordered sequence
  * "stacked_bar" — categories with sub-breakdowns

Output JSON ONLY:
{
  "selections": [
    {
      "table_index": 0,
      "reason": "string — why this table",
      "chart_type": "pie | donut | bar | horizontal_bar | line | stacked_bar",
      "title": "string — chart title",
      "x_label": "string",
      "y_label": "string",
      "data": [ { "name": "string", "value": number } ],
      "insertion_marker": "string — exact opening line of the table in the article"
    }
  ]
}

If no table is suitable, return { "selections": [] }.`;

  const user = `${themeBlurb}

Article (markdown):
---
${article}
---

Identify markdown tables (0-based index in order of appearance). Pick at most 2. Return JSON only.`;

  return { system, user };
}

export function titleExtractionPrompt({ article }) {
  const system = `Extract the title from a markdown article. Return ONLY the title text, no quotes, no prefix, no markdown.`;
  const user = `Article:\n---\n${article.slice(0, 2000)}\n---\n\nTitle:`;
  return { system, user };
}
