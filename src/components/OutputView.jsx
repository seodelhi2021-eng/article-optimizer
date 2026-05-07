import React, { useState, useRef, useEffect, useMemo } from 'react';
import { marked } from 'marked';
import ChartRenderer from './ChartRenderer.jsx';
import { nodeToPngDataUrl, embedChartsIntoArticle } from '../lib/chartEmbed.js';

marked.setOptions({ gfm: true, breaks: false });

function slugify(s) {
  return (s || 'article')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'article';
}

function downloadDataUrl(dataUrl, filename) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a);
}

const STRUCT_LABEL = {
  h1: 'H1 headings', h2: 'H2 headings', h3: 'H3 headings', h4: 'H4 headings', h5: 'H5 headings', h6: 'H6 headings',
  bulletItems: 'Bullet items', numberedItems: 'Numbered items',
  codeBlocks: 'Code blocks', tables: 'Tables', tableRows: 'Table rows',
  images: 'Images', links: 'Links', blockquotes: 'Blockquotes',
};

export default function OutputView({ results, onReset, onRetry }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [chartImages, setChartImages] = useState({});
  const [chartEnabled, setChartEnabled] = useState({});
  const [embedMode, setEmbedMode] = useState({});
  const chartRefs = useRef({});

  const current = results[activeIdx];

  useEffect(() => {
    const next = { ...chartEnabled };
    const embedNext = { ...embedMode };
    results.forEach((r, i) => {
      r.chartSelections?.forEach((c) => {
        if (next[c.id] === undefined) next[c.id] = c.enabled !== false;
      });
      if (embedNext[i] === undefined) embedNext[i] = true;
    });
    setChartEnabled(next);
    setEmbedMode(embedNext);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results]);

  useEffect(() => {
    if (!current) return;
    const enabledCharts = current.chartSelections.filter((c) => chartEnabled[c.id]);
    enabledCharts.forEach(async (c) => {
      if (chartImages[c.id]) return;
      const node = chartRefs.current[c.id];
      if (!node) return;
      try {
        await new Promise((r) => setTimeout(r, 250));
        const dataUrl = await nodeToPngDataUrl(node);
        setChartImages((prev) => ({ ...prev, [c.id]: dataUrl }));
      } catch (err) {
        console.error('Chart render failed', err);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, chartEnabled]);

  const finalMarkdown = useMemo(() => {
    if (!current) return '';
    const shouldEmbed = embedMode[activeIdx] !== false;
    if (!shouldEmbed) return current.optimizedArticle || '';
    const enabledCharts = current.chartSelections
      .filter((c) => chartEnabled[c.id])
      .map((c) => ({ ...c, dataUrl: chartImages[c.id] }))
      .filter((c) => c.dataUrl);
    return embedChartsIntoArticle(current.optimizedArticle, enabledCharts);
  }, [current, chartEnabled, chartImages, embedMode, activeIdx]);

  const previewHtml = useMemo(() => marked.parse(finalMarkdown || ''), [finalMarkdown]);

  const downloadOne = (idx) => {
    const r = results[idx];
    const shouldEmbed = embedMode[idx] !== false;
    let md;
    if (shouldEmbed) {
      const enabledCharts = r.chartSelections
        .filter((c) => chartEnabled[c.id])
        .map((c) => ({ ...c, dataUrl: chartImages[c.id] }))
        .filter((c) => c.dataUrl);
      md = embedChartsIntoArticle(r.optimizedArticle, enabledCharts);
    } else {
      md = r.optimizedArticle || '';
    }
    const filename = slugify(r.title || 'article') + '.md';
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const downloadChart = (chart) => {
    const dataUrl = chartImages[chart.id];
    if (!dataUrl) {
      alert('Chart still rendering — try again in a moment.');
      return;
    }
    downloadDataUrl(dataUrl, slugify(chart.title) + '.png');
  };

  const downloadAllCharts = () => {
    if (!current) return;
    current.chartSelections.forEach((c, i) => {
      const dataUrl = chartImages[c.id];
      if (!dataUrl) return;
      setTimeout(() => downloadDataUrl(dataUrl, slugify(c.title) + '.png'), i * 200);
    });
  };

  const downloadAllArticles = () => {
    results.forEach((_, i) => setTimeout(() => downloadOne(i), i * 250));
  };

  if (!current) return <div className="empty">No results yet.</div>;

  const toggleChart = (id) => setChartEnabled((p) => ({ ...p, [id]: !p[id] }));
  const toggleEmbed = () => setEmbedMode((p) => ({ ...p, [activeIdx]: !(p[activeIdx] !== false) }));

  const isEmbedding = embedMode[activeIdx] !== false;
  const enabledCount = current.chartSelections.filter((c) => chartEnabled[c.id]).length;
  const wcDelta = current.wordCountDelta || 0;
  const wcOver = wcDelta > 10;
  const structErrors = (current.structureDeltas || []).filter((d) => d.severity === 'error');

  return (
    <>
      <div className="panel-header">
        <div className="panel-title">✦ <em>Final Output</em> — Client Ready</div>
        <div className="btn-row">
          <button className="btn btn-ghost" onClick={onReset}>↺ Start Over</button>
          <button className="btn btn-primary" onClick={downloadAllArticles}>⤓ Download All Articles</button>
        </div>
      </div>

      <div className="output-grid">
        <div className="output-side">
          <div className="output-side-title">Articles</div>
          {results.map((r, i) => (
            <div
              key={i}
              className={`output-item ${activeIdx === i ? 'active' : ''}`}
              onClick={() => setActiveIdx(i)}
            >
              <div className="output-item-title">{r.title || `Article ${i + 1}`}</div>
              <div className="output-item-meta">
                {r.chartSelections.length} chart{r.chartSelections.length === 1 ? '' : 's'} · {r.optimizedArticle?.split(/\s+/).length || 0} w
                {r.verificationStatus === 'some_failed' && <span style={{ color: 'var(--danger)', marginLeft: 6 }}>⚠</span>}
              </div>
            </div>
          ))}
        </div>

        <div>
          {/* THEME + INTENT BADGE */}
          {current.themeContext && (
            <div className="theme-badge">
              <div className="theme-badge-label">
                {current.themeSource === 'website-profile' ? (
                  <>● Used for chart selection · {current.themeContext._website_name || 'Website profile'}</>
                ) : current.themeSource === 'auto-detected' ? (
                  <>◌ Auto-detected for chart selection</>
                ) : (
                  <>Detected for chart selection</>
                )}
              </div>
              <div className="theme-badge-niche">{current.themeContext.niche}</div>
              <div className="theme-badge-meta">
                {current.themeContext.audience} · {current.themeContext.tone} · intent: <strong>{current.themeContext.primary_intent || 'informational'}</strong>
                {current.themeContext.visual_preference && (
                  <><br/><em style={{ color: 'var(--paper-mute)' }}>Visual: {current.themeContext.visual_preference}</em></>
                )}
              </div>
            </div>
          )}

          {/* QUALITY SCORECARD — three checks */}
          <div className="panel" style={{ padding: 16, marginBottom: 16 }}>
            <div className="output-side-title" style={{ marginBottom: 10 }}>Verification Scorecard</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
              {/* Topic ranges */}
              <div className="scorecard-cell" style={{
                borderColor: current.verificationStatus === 'all_passed' ? 'var(--moss)' :
                  current.topicReport?.every((t) => t.inRange) ? 'var(--moss)' : 'var(--danger)'
              }}>
                <div className="scorecard-label">Topic ranges</div>
                <div className="scorecard-value">
                  {current.topicReport?.length === 0 ? (
                    <span style={{ color: 'var(--paper-mute)' }}>—</span>
                  ) : current.topicReport.every((t) => t.inRange) ? (
                    <span style={{ color: 'var(--moss)' }}>✓ all in range</span>
                  ) : (
                    <span style={{ color: 'var(--danger)' }}>
                      ✗ {current.topicReport.filter((t) => !t.inRange).length} off
                    </span>
                  )}
                </div>
              </div>
              {/* Word count */}
              <div className="scorecard-cell" style={{ borderColor: wcOver ? 'var(--danger)' : 'var(--moss)' }}>
                <div className="scorecard-label">Word count</div>
                <div className="scorecard-value">
                  {wcOver ? (
                    <span style={{ color: 'var(--danger)' }}>✗ +{wcDelta.toFixed(1)}%</span>
                  ) : (
                    <span style={{ color: 'var(--moss)' }}>
                      ✓ {wcDelta >= 0 ? '+' : ''}{wcDelta.toFixed(1)}%
                    </span>
                  )}
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--paper-mute)', marginTop: 2 }}>
                  {current.originalWordCount} → {current.finalWordCount}
                </div>
              </div>
              {/* Structure */}
              <div className="scorecard-cell" style={{ borderColor: structErrors.length > 0 ? 'var(--danger)' : 'var(--moss)' }}>
                <div className="scorecard-label">Structure</div>
                <div className="scorecard-value">
                  {structErrors.length === 0 ? (
                    <span style={{ color: 'var(--moss)' }}>✓ preserved</span>
                  ) : (
                    <span style={{ color: 'var(--danger)' }}>✗ {structErrors.length} change{structErrors.length === 1 ? '' : 's'}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Detailed deltas if any failed */}
            {(structErrors.length > 0 || wcOver || current.topicReport?.some((t) => !t.inRange)) && (
              <div style={{ marginTop: 12, padding: 10, background: 'var(--ink)', border: '1px solid var(--danger)', borderRadius: 2 }}>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--rose)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>
                  Issues found
                </div>
                {wcOver && (
                  <div style={{ fontSize: 12, color: 'var(--paper)', marginBottom: 4 }}>
                    • Article exceeded the +10% word count budget ({current.originalWordCount} → {current.finalWordCount}, +{wcDelta.toFixed(1)}%).
                  </div>
                )}
                {structErrors.map((d, i) => (
                  <div key={i} style={{ fontSize: 12, color: 'var(--paper)', marginBottom: 4 }}>
                    • {STRUCT_LABEL[d.key] || d.key}: {d.before} → {d.after}
                  </div>
                ))}
                {current.topicReport?.some((t) => !t.inRange) && (
                  <div style={{ fontSize: 12, color: 'var(--paper)' }}>
                    • {current.topicReport.filter((t) => !t.inRange).length} topic{current.topicReport.filter((t) => !t.inRange).length === 1 ? '' : 's'} outside target range (see Topic Coverage below).
                  </div>
                )}
                {onRetry && (
                  <button
                    className="btn btn-ghost"
                    style={{ marginTop: 10, padding: '6px 12px', fontSize: 10 }}
                    onClick={() => onRetry(activeIdx)}
                  >
                    ↻ Retry full pipeline for this article
                  </button>
                )}
              </div>
            )}
          </div>

          {/* TOPIC COVERAGE REPORT */}
          {current.topicReport && current.topicReport.length > 0 && (
            <div className="panel" style={{ marginBottom: 20, padding: 18 }}>
              <div className="output-side-title" style={{ marginBottom: 10 }}>Topic Coverage</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 80px 60px 60px', gap: 8, fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                <div style={{ color: 'var(--paper-mute)', textTransform: 'uppercase', letterSpacing: '0.1em', fontSize: 9 }}>Term</div>
                <div style={{ color: 'var(--paper-mute)', textTransform: 'uppercase', letterSpacing: '0.1em', fontSize: 9, textAlign: 'center' }}>Range</div>
                <div style={{ color: 'var(--paper-mute)', textTransform: 'uppercase', letterSpacing: '0.1em', fontSize: 9, textAlign: 'center' }}>Before</div>
                <div style={{ color: 'var(--paper-mute)', textTransform: 'uppercase', letterSpacing: '0.1em', fontSize: 9, textAlign: 'center' }}>After</div>
                {current.topicReport.map((t, i) => (
                  <React.Fragment key={i}>
                    <div style={{ paddingTop: 4 }}>{t.term}</div>
                    <div style={{ textAlign: 'center', paddingTop: 4 }}>{t.range}</div>
                    <div style={{ textAlign: 'center', paddingTop: 4, color: 'var(--paper-mute)' }}>{t.before}</div>
                    <div style={{ textAlign: 'center', paddingTop: 4, color: t.inRange ? 'var(--moss)' : 'var(--rose)', fontWeight: 700 }}>
                      {t.after} {t.inRange ? '✓' : '✗'}
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}

          {/* EMBED TOGGLE */}
          {current.chartSelections.length > 0 && (
            <div style={{
              padding: 14,
              background: isEmbedding ? 'rgba(201, 162, 83, 0.06)' : 'var(--ink-3)',
              border: `1px solid ${isEmbedding ? 'var(--gold)' : 'var(--rule)'}`,
              borderRadius: 2,
              marginBottom: 16,
              display: 'flex',
              alignItems: 'center',
              gap: 14,
            }}>
              <input
                type="checkbox"
                id="embed-toggle"
                checked={isEmbedding}
                onChange={toggleEmbed}
                style={{ width: 16, height: 16 }}
              />
              <label htmlFor="embed-toggle" style={{ cursor: 'pointer', flex: 1 }}>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 600 }}>
                  Embed charts in this article's markdown
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--paper-mute)', marginTop: 2 }}>
                  {isEmbedding
                    ? `${enabledCount} chart${enabledCount === 1 ? '' : 's'} will be inlined as base64 PNGs`
                    : 'Article downloads as plain markdown — charts available as separate PNGs below'}
                </div>
              </label>
            </div>
          )}

          {/* CHART CARDS */}
          {current.chartSelections.length > 0 && (
            <div className="panel" style={{ marginBottom: 20 }}>
              <div className="panel-header" style={{ paddingBottom: 12, marginBottom: 16 }}>
                <div className="panel-title" style={{ fontSize: 22 }}>Charts <em>for this article</em></div>
                <div className="btn-row">
                  <button className="btn btn-ghost" onClick={downloadAllCharts} style={{ fontSize: 10, padding: '6px 10px' }}>
                    ⤓ Download All as PNG
                  </button>
                </div>
              </div>
              <div className="chart-grid">
                {current.chartSelections.map((c) => (
                  <div key={c.id} className="chart-card">
                    <div className="chart-card-title">{c.title}</div>
                    <div className="chart-card-meta">{c.chart_type.replace('_', ' ')} · {c.data?.length || 0} pts</div>
                    <div
                      className="chart-render-host"
                      ref={(el) => (chartRefs.current[c.id] = el)}
                    >
                      <div className="chart-title-internal">{c.title}</div>
                      <ChartRenderer spec={c} width={300} height={220} />
                    </div>
                    <div className="btn-row" style={{ justifyContent: 'space-between', marginTop: 8 }}>
                      <label className="checkbox-row" style={{ opacity: isEmbedding ? 1 : 0.4 }}>
                        <input
                          type="checkbox"
                          checked={!!chartEnabled[c.id]}
                          onChange={() => toggleChart(c.id)}
                          disabled={!isEmbedding}
                        />
                        Embed
                      </label>
                      <button
                        className="btn btn-ghost"
                        style={{ fontSize: 9, padding: '5px 9px' }}
                        onClick={() => downloadChart(c)}
                      >
                        ⤓ PNG
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="panel-header" style={{ marginTop: 8 }}>
            <div className="panel-sub">Preview · {isEmbedding ? 'with charts inlined' : 'plain markdown'}</div>
            <button className="btn btn-ghost" onClick={() => downloadOne(activeIdx)}>
              ⤓ Download this .md
            </button>
          </div>

          <div className="preview" dangerouslySetInnerHTML={{ __html: previewHtml }} />
        </div>
      </div>
    </>
  );
}
