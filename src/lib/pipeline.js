import { callDeepSeek, safeJsonParse } from './deepseek.js';
import {
  themeDetectionPrompt,
  linkInsertionPrompt,
  densityOptimizationPrompt,
  chartSelectionPrompt,
  titleExtractionPrompt,
} from './prompts.js';

export function wordCount(text) {
  return (text.match(/\b[\w'-]+\b/g) || []).length;
}

export function countOccurrences(text, term) {
  if (!term || !term.trim()) return 0;
  const safe = term.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`\\b${safe}(s|es|ing|ed|'s)?\\b`, 'gi');
  return (text.match(re) || []).length;
}

export function parseRange(rangeStr) {
  if (!rangeStr) return { min: 0, max: Infinity };
  const s = String(rangeStr).trim();
  const plus = s.match(/^(\d+)\s*\+$/);
  if (plus) return { min: parseInt(plus[1], 10), max: Infinity };
  const span = s.match(/^(\d+)\s*[-–]\s*(\d+)$/);
  if (span) return { min: parseInt(span[1], 10), max: parseInt(span[2], 10) };
  const single = s.match(/^(\d+)$/);
  if (single) return { min: parseInt(single[1], 10), max: parseInt(single[1], 10) };
  return { min: 0, max: Infinity };
}

export function annotateTopicsWithCounts(article, topics) {
  return topics.map((t) => {
    const currentCount = countOccurrences(article, t.term);
    const { min, max } = parseRange(t.range);
    let direction = 'ok';
    if (currentCount < min) direction = 'increase';
    else if (currentCount > max) direction = 'decrease';
    return { ...t, currentCount, min, max, direction };
  });
}

// Structural fingerprint: count of headings (per level), lists, tables, code blocks, links.
// Lets us detect when a rewrite mangled the structure.
export function structureFingerprint(md) {
  const lines = md.split('\n');
  const fp = {
    h1: 0, h2: 0, h3: 0, h4: 0, h5: 0, h6: 0,
    bulletItems: 0,
    numberedItems: 0,
    codeBlocks: 0,
    tables: 0,
    tableRows: 0,
    images: 0,
    links: 0,
    blockquotes: 0,
  };

  let inCodeBlock = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^```/.test(line)) {
      if (!inCodeBlock) fp.codeBlocks++;
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;

    const h = line.match(/^(#{1,6})\s+/);
    if (h) {
      const lvl = h[1].length;
      fp[`h${lvl}`]++;
      continue;
    }
    if (/^\s*[-*+]\s+/.test(line)) fp.bulletItems++;
    if (/^\s*\d+\.\s+/.test(line)) fp.numberedItems++;
    if (/^\s*>\s+/.test(line)) fp.blockquotes++;

    // Tables: header row followed by separator row
    if (/^\s*\|.*\|\s*$/.test(line) && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)+\|?\s*$/.test(lines[i + 1] || '')) {
      fp.tables++;
    }
    if (/^\s*\|.*\|\s*$/.test(line)) fp.tableRows++;
  }
  // Strip code-block content from link/image counts so they're not skewed
  const noCode = md.replace(/```[\s\S]*?```/g, '');
  fp.images = (noCode.match(/!\[[^\]]*\]\([^)]+\)/g) || []).length;
  fp.links = (noCode.match(/(?<!!)\[[^\]]+\]\([^)]+\)/g) || []).length;

  return fp;
}

// Compare two fingerprints and return a list of structural deltas.
// Tolerates ±1 on bullet/numbered items (model may legitimately split a long item)
// and ±1 on links (link insertion stage adds new links). Strict on everything else.
export function compareStructure(before, after, opts = {}) {
  const { allowLinkDelta = 0 } = opts;
  const deltas = [];
  const strict = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'codeBlocks', 'tables', 'tableRows', 'images', 'blockquotes'];
  const lenient = { bulletItems: 1, numberedItems: 1 };

  for (const k of strict) {
    if (before[k] !== after[k]) {
      deltas.push({ key: k, before: before[k], after: after[k], severity: 'error' });
    }
  }
  for (const [k, tol] of Object.entries(lenient)) {
    if (Math.abs(before[k] - after[k]) > tol) {
      deltas.push({ key: k, before: before[k], after: after[k], severity: 'warn' });
    }
  }
  if (Math.abs(before.links - after.links) > allowLinkDelta) {
    deltas.push({ key: 'links', before: before.links, after: after.links, severity: 'warn' });
  }
  return deltas;
}

export async function runPipeline({
  article,
  links,
  topics,
  apiKey,
  models, // { theme, links, density, charts, title } each with { model, thinkingMode }
  websiteProfile, // optional: { name, niche, audience, tone, visual_preference, primary_intent }
  onProgress,
}) {
  const originalWordCount = wordCount(article);
  const originalFp = structureFingerprint(article);

  const result = {
    originalArticle: article,
    originalWordCount,
    originalFingerprint: originalFp,
    themeContext: null,
    themeSource: null, // 'website-profile' | 'auto-detected' | 'failed'
    linkedArticle: null,
    optimizedArticle: null,
    chartSelections: [],
    finalArticle: null,
    title: null,
    topicReport: [],
    verificationStatus: 'unknown',
    finalWordCount: null,
    wordCountDelta: null,
    structureDeltas: [],
  };

  // Stage 0: Theme — use website profile if provided, else auto-detect
  if (websiteProfile && websiteProfile.niche) {
    onProgress?.('theme', 'active');
    // Convert website profile to the same shape the rest of the pipeline expects
    result.themeContext = {
      niche: websiteProfile.niche,
      audience: websiteProfile.audience || '(not specified)',
      tone: websiteProfile.tone || 'editorial',
      visual_preference: websiteProfile.visual_preference || 'clean charts that fit the publication',
      primary_intent: websiteProfile.primary_intent || 'informational',
      key_entities: [], // we don't have this from the profile, leave empty
      structural_signature: '(determined per article)',
      _website_name: websiteProfile.name,
    };
    result.themeSource = 'website-profile';
    onProgress?.('theme', 'done', result.themeContext);
  } else {
    onProgress?.('theme', 'active');
    try {
      const { system, user } = themeDetectionPrompt({ article });
      const themeJson = await callDeepSeek({
        apiKey,
        model: models.theme.model,
        thinkingMode: models.theme.thinkingMode,
        systemPrompt: system,
        userPrompt: user,
        temperature: 0.2,
        responseFormat: 'json_object',
      });
      result.themeContext = safeJsonParse(themeJson);
      result.themeSource = 'auto-detected';
      onProgress?.('theme', 'done', result.themeContext);
    } catch (err) {
      onProgress?.('theme', 'error', err.message);
      result.themeContext = null;
      result.themeSource = 'failed';
    }
  }

  // Stage 1: Link insertion
  if (links && links.length > 0) {
    onProgress?.('links', 'active');
    const { system, user } = linkInsertionPrompt({ article, links });
    result.linkedArticle = await callDeepSeek({
      apiKey,
      model: models.links.model,
      thinkingMode: models.links.thinkingMode,
      systemPrompt: system,
      userPrompt: user,
      temperature: 0.2,
    });
    onProgress?.('links', 'done');
  } else {
    result.linkedArticle = article;
    onProgress?.('links', 'skipped');
  }

  // Stage 2: Density optimization with word-count budget + structure check
  if (topics && topics.length > 0) {
    onProgress?.('density', 'active');
    const annotated = annotateTopicsWithCounts(result.linkedArticle, topics);
    const { system, user } = densityOptimizationPrompt({
      article: result.linkedArticle,
      topics: annotated,
      originalWordCount,
    });
    result.optimizedArticle = await callDeepSeek({
      apiKey,
      model: models.density.model,
      thinkingMode: models.density.thinkingMode,
      systemPrompt: system,
      userPrompt: user,
      temperature: 0.3,
    });

    // === VERIFICATION PASS ===
    // 1. Topic counts in range?
    let topicsPassed = true;
    result.topicReport = annotated.map((t) => {
      const after = countOccurrences(result.optimizedArticle, t.term);
      const inRange = after >= t.min && after <= t.max;
      if (!inRange) topicsPassed = false;
      return {
        term: t.term, range: t.range,
        before: t.currentCount, after,
        min: t.min, max: t.max, inRange,
      };
    });

    // 2. Word count within budget?
    const finalWc = wordCount(result.optimizedArticle);
    const delta = ((finalWc - originalWordCount) / originalWordCount) * 100;
    result.finalWordCount = finalWc;
    result.wordCountDelta = delta;
    const wordCountPassed = delta <= 10;

    // 3. Structure preserved?
    const newFp = structureFingerprint(result.optimizedArticle);
    // Allow link delta up to total inserted links count
    const allowedLinkDelta = (links && links.length) ? links.length + 2 : 2;
    const structDeltas = compareStructure(originalFp, newFp, { allowLinkDelta: allowedLinkDelta });
    result.structureDeltas = structDeltas;
    const structurePassed = structDeltas.filter((d) => d.severity === 'error').length === 0;

    if (topicsPassed && wordCountPassed && structurePassed) {
      result.verificationStatus = 'all_passed';
    } else {
      result.verificationStatus = 'some_failed';
    }
    onProgress?.('density', 'done', {
      report: result.topicReport,
      wordCountDelta: delta,
      structureDeltas: structDeltas,
      status: result.verificationStatus,
    });
  } else {
    result.optimizedArticle = result.linkedArticle;
    result.finalWordCount = wordCount(result.optimizedArticle);
    result.wordCountDelta = 0;
    result.verificationStatus = 'all_passed';
    onProgress?.('density', 'skipped');
  }

  // Stage 3: Chart selection
  onProgress?.('charts', 'active');
  try {
    const { system, user } = chartSelectionPrompt({
      article: result.optimizedArticle,
      themeContext: result.themeContext,
    });
    const chartJson = await callDeepSeek({
      apiKey,
      model: models.charts.model,
      thinkingMode: models.charts.thinkingMode,
      systemPrompt: system,
      userPrompt: user,
      temperature: 0.2,
      responseFormat: 'json_object',
    });
    const parsed = safeJsonParse(chartJson);
    result.chartSelections = (parsed.selections || []).map((s, i) => ({
      ...s,
      id: `chart_${Date.now()}_${i}`,
      enabled: true,
    }));
    onProgress?.('charts', 'done', result.chartSelections);
  } catch (err) {
    onProgress?.('charts', 'error', err.message);
    result.chartSelections = [];
  }

  // Title extraction
  try {
    const { system, user } = titleExtractionPrompt({ article: result.optimizedArticle });
    result.title = (await callDeepSeek({
      apiKey,
      model: models.title.model,
      thinkingMode: models.title.thinkingMode,
      systemPrompt: system,
      userPrompt: user,
      temperature: 0.1,
    })).trim().replace(/^["'#\s]+|["'\s]+$/g, '');
  } catch {
    result.title = 'Untitled Article';
  }

  result.finalArticle = result.optimizedArticle;
  return result;
}
