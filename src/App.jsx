import React, { useState, useEffect, useMemo } from 'react';
import SettingsPanel, { PRESETS } from './components/SettingsPanel.jsx';
import WebsiteEditor from './components/WebsiteEditor.jsx';
import ArticleInput from './components/ArticleInput.jsx';
import LinkEditor from './components/LinkEditor.jsx';
import TopicEditor from './components/TopicEditor.jsx';
import ProcessingPanel from './components/ProcessingPanel.jsx';
import OutputView from './components/OutputView.jsx';
import { runPipeline } from './lib/pipeline.js';

const STEPS = [
  { key: 'setup', label: 'Setup' },
  { key: 'articles', label: 'Articles' },
  { key: 'links', label: 'Links' },
  { key: 'topics', label: 'Topics' },
  { key: 'output', label: 'Output' },
];

const STORAGE_KEY = 'article-optimizer-v3';
const LEGACY_STORAGE_KEY = 'article-optimizer-v2';

function loadFromStorage() {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveToStorage(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // quota exceeded, ignore
  }
}

const emptyArticle = () => ({ slug: '', content: '', websiteId: '' });
const initialArticles = () => Array.from({ length: 5 }, emptyArticle);
const initialLinks = () => Array.from({ length: 5 }, () => []);
const initialTopics = () => Array.from({ length: 5 }, () => []);
const initialWebsites = () => [];

export default function App() {
  const [step, setStep] = useState('setup');
  const [settings, setSettings] = useState({
    apiKey: '',
    preset: 'balanced',
  });
  const [articles, setArticles] = useState(initialArticles);
  const [links, setLinks] = useState(initialLinks);
  const [topics, setTopics] = useState(initialTopics);
  const [websites, setWebsites] = useState(initialWebsites);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState({});
  const [results, setResults] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    const saved = loadFromStorage();
    if (saved) {
      if (saved.settings) {
        const migrated = { apiKey: saved.settings.apiKey || '', preset: saved.settings.preset || 'balanced' };
        setSettings(migrated);
      }
      if (saved.articles?.length === 5) {
        // Migrate v2 articles (no websiteId) to v3
        const migrated = saved.articles.map((a) => ({
          slug: a.slug || '',
          content: a.content || '',
          websiteId: a.websiteId || '',
        }));
        setArticles(migrated);
      }
      if (saved.links?.length === 5) setLinks(saved.links);
      if (saved.topics?.length === 5) {
        const migrated = saved.topics.map((arr) =>
          (arr || []).map((t) => {
            if (t.range) return t;
            if (t.density) return { term: t.term || '', range: '3-10' };
            return t;
          })
        );
        setTopics(migrated);
      }
      if (Array.isArray(saved.websites)) setWebsites(saved.websites);
    }
  }, []);

  useEffect(() => {
    saveToStorage({ settings, articles, links, topics, websites });
  }, [settings, articles, links, topics, websites]);

  const filledArticleIndices = useMemo(
    () => articles
      .map((a, i) => ({ a, i }))
      .filter(({ a }) => a.content.trim().length > 50),
    [articles]
  );
  const filledArticles = filledArticleIndices.map(({ a }) => a);

  const canProcess = settings.apiKey && filledArticles.length > 0;

  const getModels = () => PRESETS[settings.preset]?.models || PRESETS.balanced.models;

  const runForArticle = async (a, i) => {
    const models = getModels();
    // Resolve website profile: skip if user picked __auto__, look up by name otherwise
    let websiteProfile = null;
    if (a.websiteId && a.websiteId !== '__auto__') {
      websiteProfile = websites.find((w) => w.name === a.websiteId) || null;
    }
    return runPipeline({
      article: a.content,
      links: links[i] || [],
      topics: topics[i] || [],
      apiKey: settings.apiKey,
      models,
      websiteProfile,
      onProgress: (stage, status, payload) => {
        setProgress((prev) => ({
          ...prev,
          [i]: { ...(prev[i] || {}), [stage]: status, [`${stage}_payload`]: payload },
        }));
      },
    });
  };

  const handleProcess = async () => {
    if (!canProcess) return;
    setError(null);
    setProcessing(true);
    setStep('output');
    setProgress({});
    setResults([]);

    const collected = [];
    for (const { a, i } of filledArticleIndices) {
      try {
        const res = await runForArticle(a, i);
        if (a.slug) res.title = a.slug;
        res._articleIdx = i;
        collected.push(res);
      } catch (err) {
        setProgress((prev) => ({
          ...prev,
          [i]: { ...(prev[i] || {}), error: err.message },
        }));
        collected.push({
          originalArticle: a.content,
          optimizedArticle: a.content,
          chartSelections: [],
          title: a.slug || `Article ${i + 1} (failed)`,
          error: err.message,
          verificationStatus: 'unknown',
          _articleIdx: i,
        });
      }
    }

    setResults(collected);
    setProcessing(false);
  };

  const handleRetry = async (resultIdx) => {
    const result = results[resultIdx];
    if (!result || !result._articleIdx == null) return;
    const i = result._articleIdx;
    const a = articles[i];

    setProcessing(true);
    try {
      const res = await runForArticle(a, i);
      if (a.slug) res.title = a.slug;
      res._articleIdx = i;
      const next = [...results];
      next[resultIdx] = res;
      setResults(next);
    } catch (err) {
      setError(`Retry failed: ${err.message}`);
    }
    setProcessing(false);
  };

  const handleReset = () => {
    setStep('setup');
    setProcessing(false);
    setProgress({});
    setResults([]);
    setError(null);
  };

  const handleResetAll = () => {
    if (!confirm('This will erase your API key, all articles, all links, all topics, and all website profiles. Continue?')) return;
    setSettings({ apiKey: '', preset: 'balanced' });
    setArticles(initialArticles());
    setLinks(initialLinks());
    setTopics(initialTopics());
    setWebsites(initialWebsites());
    setResults([]);
    setProgress({});
    setError(null);
    setStep('setup');
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {}
  };

  const goNext = () => {
    const idx = STEPS.findIndex((s) => s.key === step);
    if (idx < STEPS.length - 1) setStep(STEPS[idx + 1].key);
  };
  const goPrev = () => {
    const idx = STEPS.findIndex((s) => s.key === step);
    if (idx > 0) setStep(STEPS[idx - 1].key);
  };

  const stepIdx = STEPS.findIndex((s) => s.key === step);

  return (
    <div className="shell">
      <header className="masthead">
        <div>
          <h1 className="masthead-title">
            The <em>Article</em> Optimizer
          </h1>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--paper-mute)', marginTop: 8, textTransform: 'uppercase', letterSpacing: '0.15em' }}>
            Theme · Links · Ranges · Charts · DeepSeek
          </div>
        </div>
        <div className="masthead-meta">
          <div><span className="live-dot"></span>Vol. 1 · No. 3</div>
          <div>Five articles · one pipeline</div>
        </div>
      </header>

      <div className="stepper">
        {STEPS.map((s, i) => (
          <div
            key={s.key}
            className={`step ${step === s.key ? 'active' : ''} ${i < stepIdx ? 'done' : ''}`}
            onClick={() => !processing && setStep(s.key)}
            style={{ cursor: processing ? 'default' : 'pointer' }}
          >
            <div className="step-num">Step {String(i + 1).padStart(2, '0')}</div>
            <div className="step-name">{s.label}</div>
          </div>
        ))}
      </div>

      {error && <div className="status error">{error}</div>}

      {step === 'setup' && (
        <>
          <SettingsPanel settings={settings} onChange={setSettings} onResetAll={handleResetAll} />
          <WebsiteEditor websites={websites} onChange={setWebsites} />
          <div className="panel">
            <div className="panel-header">
              <div className="panel-title">⌗ <em>How it works</em></div>
              <div className="panel-sub">Pipeline overview</div>
            </div>
            <ol style={{ paddingLeft: 20, lineHeight: 1.9, color: 'var(--paper-dim)' }}>
              <li><strong style={{ color: 'var(--paper)' }}>Websites</strong> — Define each site you write for once (niche, audience, visual style). Then assign articles to sites in Step 02.</li>
              <li><strong style={{ color: 'var(--paper)' }}>Articles</strong> — Paste up to 5 articles in markdown. Tables, headings, and lists are preserved.</li>
              <li><strong style={{ color: 'var(--paper)' }}>Links</strong> — Define internal & authority links per article. The model places them naturally and never inside headings or code.</li>
              <li><strong style={{ color: 'var(--paper)' }}>Topics</strong> — Paste your MarketMuse output as a single block (term + range, e.g. <code>3-10</code>, <code>10+</code>, <code>1-2</code>).</li>
              <li><strong style={{ color: 'var(--paper)' }}>Charts</strong> — DeepSeek selects 1–2 most-visualizable tables per article using the website's niche profile. You choose to embed them in the .md or download separately as PNGs.</li>
              <li><strong style={{ color: 'var(--paper)' }}>Verification</strong> — After density rewrite, the tool re-counts each term locally. Out-of-range topics get flagged red, with a one-click retry.</li>
            </ol>
          </div>
          <div className="btn-row spread">
            <div></div>
            <button className="btn btn-primary" onClick={goNext} disabled={!settings.apiKey}>
              Continue → Articles
            </button>
          </div>
        </>
      )}

      {step === 'articles' && (
        <>
          <div className="panel">
            <div className="panel-header">
              <div className="panel-title">✎ <em>Five Articles</em></div>
              <div className="panel-sub">{filledArticles.length} of 5 ready · {websites.length} site{websites.length === 1 ? '' : 's'} available</div>
            </div>
            <ArticleInput articles={articles} onChange={setArticles} websites={websites} />
          </div>
          <div className="btn-row spread">
            <button className="btn btn-ghost" onClick={goPrev}>← Setup</button>
            <button className="btn btn-primary" onClick={goNext} disabled={filledArticles.length === 0}>
              Continue → Links
            </button>
          </div>
        </>
      )}

      {step === 'links' && (
        <>
          <div className="panel">
            <div className="panel-header">
              <div className="panel-title">⟶ <em>Internal & Authority Links</em></div>
              <div className="panel-sub">Per article · optional</div>
            </div>
            <LinkEditor articles={articles} links={links} onChange={setLinks} />
          </div>
          <div className="btn-row spread">
            <button className="btn btn-ghost" onClick={goPrev}>← Articles</button>
            <button className="btn btn-primary" onClick={goNext}>Continue → Topics</button>
          </div>
        </>
      )}

      {step === 'topics' && (
        <>
          <div className="panel">
            <div className="panel-header">
              <div className="panel-title">≡ <em>MarketMuse Topics</em></div>
              <div className="panel-sub">Paste the whole table in one go</div>
            </div>
            <TopicEditor articles={articles} topics={topics} onChange={setTopics} />
          </div>
          <div className="btn-row spread">
            <button className="btn btn-ghost" onClick={goPrev}>← Links</button>
            <button className="btn btn-primary" onClick={handleProcess} disabled={!canProcess}>
              {canProcess ? `▶ Run Pipeline · ${filledArticles.length} article${filledArticles.length === 1 ? '' : 's'}` : 'Add API key + at least 1 article'}
            </button>
          </div>
        </>
      )}

      {step === 'output' && (
        <>
          {processing ? (
            <ProcessingPanel articles={filledArticles} progress={progress} />
          ) : results.length > 0 ? (
            <div className="panel">
              <OutputView results={results} onReset={handleReset} onRetry={handleRetry} />
            </div>
          ) : (
            <div className="empty">No output yet. Go back and run the pipeline.</div>
          )}
        </>
      )}
    </div>
  );
}
