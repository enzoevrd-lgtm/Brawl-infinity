import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Bubble, BubbleType, Manga, PageLayout, Panel } from '../../shared/types';
import { MANGA_STYLES } from '../../shared/types';
import { panelRectsPercent } from '../../shared/layout';
import { api } from '../lib/api';
import { downloadPage, downloadPdf, downloadZip } from '../lib/export';

const BACKGROUNDS = ['sky', 'city', 'city-night', 'forest', 'village', 'school', 'interior', 'arena', 'void'];
const EFFECTS = ['', 'feu', 'vitesse', 'impact', 'pluie', 'vent', 'etincelles', 'magie'];
const EMOTIONS = ['neutral', 'determined', 'angry', 'surprised', 'sad', 'happy', 'fear'];
const SHOTS = ['wide', 'medium', 'close'];
const LAYOUTS: PageLayout[] = ['cinematic', 'grid-3', 'grid-4', 'grid-5', 'grid-6', 'splash'];
const BUBBLE_TYPES: BubbleType[] = ['speech', 'thought', 'shout', 'narration'];

function newId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Math.random().toString(36).slice(2)}`;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export default function Editor() {
  const { id } = useParams<{ id: string }>();
  const [manga, setManga] = useState<Manga | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [panelId, setPanelId] = useState<string | null>(null);
  const [bubbleId, setBubbleId] = useState<string | null>(null);
  const [version, setVersion] = useState(1);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [exportStatus, setExportStatus] = useState('');
  const canvasRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    const load = async () => {
      try {
        const fresh = await api.mangas.get(id);
        if (!cancelled) setManga(fresh);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Manga introuvable');
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!manga || manga.status !== 'generating' || !id) return;
    const timer = window.setInterval(async () => {
      try {
        const fresh = await api.mangas.get(id);
        setManga(fresh);
        setVersion((v) => v + 1);
      } catch {
        /* nouvel essai au tick suivant */
      }
    }, 2500);
    return () => window.clearInterval(timer);
  }, [manga?.status, id]);

  const page = manga?.pages[pageIndex];
  const selectedPanel = page?.panels.find((p) => p.id === panelId) || null;
  const rects = useMemo(() => (page ? panelRectsPercent(page.panels.length, page.layout) : []), [page]);
  const selectedRect = selectedPanel ? rects[selectedPanel.index] : undefined;

  function mutate(change: (draft: Manga) => void) {
    setManga((current) => {
      if (!current) return current;
      const next = structuredClone(current);
      change(next);
      return next;
    });
    setDirty(true);
  }

  function updatePage(patch: Partial<NonNullable<typeof page>>) {
    mutate((draft) => {
      Object.assign(draft.pages[pageIndex], patch);
    });
  }

  function updatePanel(patch: Partial<Panel>) {
    if (!selectedPanel) return;
    mutate((draft) => {
      const target = draft.pages[pageIndex].panels.find((p) => p.id === selectedPanel.id);
      if (target) Object.assign(target, patch);
    });
  }

  function updateBubble(targetId: string, patch: Partial<Bubble>) {
    if (!selectedPanel) return;
    mutate((draft) => {
      const target = draft.pages[pageIndex].panels
        .find((p) => p.id === selectedPanel.id)
        ?.dialogue.find((b) => b.id === targetId);
      if (target) Object.assign(target, patch);
    });
  }

  async function save(rerender = true) {
    if (!manga) return;
    setBusy('save');
    setError('');
    try {
      const updated = await api.mangas.update(manga.id, {
        title: manga.title,
        synopsis: manga.synopsis,
        pages: manga.pages,
        chapters: manga.chapters,
        rerenderPageIds: rerender && page ? [page.id] : [],
      });
      setManga(updated);
      setDirty(false);
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible');
    } finally {
      setBusy(null);
    }
  }

  async function regeneratePanel() {
    if (!manga || !page || !selectedPanel) return;
    setBusy('panel');
    setError('');
    try {
      await api.mangas.update(manga.id, { pages: manga.pages });
      const updated = await api.mangas.regeneratePanel(manga.id, page.id, selectedPanel.id);
      setManga(updated);
      setDirty(false);
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Régénération impossible');
    } finally {
      setBusy(null);
    }
  }

  function addPanel() {
    if (!page) return;
    const panel: Panel = {
      id: newId(),
      index: page.panels.length,
      scene: 'Nouvelle case',
      characters: manga?.characters.slice(0, 1).map((c) => `${c.firstName} ${c.lastName}`) ?? [],
      dialogue: [],
      art: { background: 'sky', effects: '', emotion: 'neutral', shot: 'medium' },
      prompt: 'Nouvelle case',
      seed: Math.floor(Math.random() * 1_000_000),
    };
    mutate((draft) => {
      const target = draft.pages[pageIndex];
      target.panels.push(panel);
      target.panels.forEach((p, index) => {
        p.index = index;
      });
    });
    setPanelId(panel.id);
  }

  function deletePanel() {
    if (!page || !selectedPanel) return;
    mutate((draft) => {
      const target = draft.pages[pageIndex];
      target.panels = target.panels.filter((p) => p.id !== selectedPanel.id);
      target.panels.forEach((p, index) => {
        p.index = index;
      });
    });
    setPanelId(null);
  }

  function movePage(direction: -1 | 1) {
    if (!manga) return;
    const target = pageIndex + direction;
    if (target < 0 || target >= manga.pages.length) return;
    mutate((draft) => {
      const [moved] = draft.pages.splice(pageIndex, 1);
      draft.pages.splice(target, 0, moved);
      draft.pages.forEach((p, index) => {
        p.number = index + 1;
      });
    });
    setPageIndex(target);
    setPanelId(null);
  }

  function addDialogue() {
    if (!selectedPanel) return;
    const bubble: Bubble = {
      id: newId(),
      speaker: manga?.characters[0] ? `${manga.characters[0].firstName} ${manga.characters[0].lastName}` : 'Narration',
      text: 'Nouvelle réplique',
      type: 'speech',
      x: 6,
      y: 6,
      w: 44,
      h: 18,
    };
    updatePanel({ dialogue: [...selectedPanel.dialogue, bubble] });
    setBubbleId(bubble.id);
  }

  function startDrag(event: React.PointerEvent, bubble: Bubble) {
    if (!selectedRect || !canvasRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    setBubbleId(bubble.id);
    const canvas = canvasRef.current.getBoundingClientRect();
    const panelW = (selectedRect.w / 100) * canvas.width;
    const panelH = (selectedRect.h / 100) * canvas.height;
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = { x: bubble.x, y: bubble.y };

    const move = (moveEvent: PointerEvent) => {
      const dx = ((moveEvent.clientX - startX) / panelW) * 100;
      const dy = ((moveEvent.clientY - startY) / panelH) * 100;
      updateBubble(bubble.id, {
        x: clamp(origin.x + dx, 0, 100 - bubble.w),
        y: clamp(origin.y + dy, 0, 100 - bubble.h),
      });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  async function runExport(label: string, action: (manga: Manga) => Promise<void>) {
    if (!manga) return;
    setBusy(label);
    setExportStatus('');
    try {
      await action(manga);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export impossible');
    } finally {
      setBusy(null);
    }
  }

  if (!manga) {
    return (
      <div className="editor-loading">
        {error ? <div className="error-banner">{error}</div> : 'Chargement du manga…'}
      </div>
    );
  }

  if (manga.status === 'generating') {
    return (
      <div style={{ maxWidth: 640 }}>
        <div className="page-head">
          <h1>Dessin en cours…</h1>
          <p>{manga.message}</p>
        </div>
        <div className="card">
          <div className="progress progress-lg">
            <div style={{ width: `${manga.progress}%` }} />
          </div>
          <p className="hint" style={{ marginTop: 12 }}>
            {manga.pages.length} / {manga.pageCount} planches
          </p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="toolbar">
        <Link to="/mangas" className="btn btn-sm btn-ghost">
          ← Mes mangas
        </Link>
        <input
          type="text"
          value={manga.title}
          onChange={(event) =>
            mutate((draft) => {
              draft.title = event.target.value;
            })
          }
          style={{ maxWidth: 340 }}
          aria-label="Titre du manga"
        />
        <span className="badge">{MANGA_STYLES.find((s) => s.id === manga.style)?.label || manga.style}</span>
        <span className="badge">{manga.pages.length} pages</span>
        <div className="toolbar-spacer" />
        {dirty && <span className="badge badge-warn">Modifications non enregistrées</span>}
        <button className="btn btn-sm" onClick={() => save(false)} disabled={busy !== null}>
          Enregistrer
        </button>
        <button className="btn btn-sm btn-primary" onClick={() => save(true)} disabled={busy !== null}>
          {busy === 'save' ? 'Redessin…' : 'Enregistrer et redessiner'}
        </button>
      </div>

      {error && (
        <div className="error-banner">
          <span>{error}</span>
          <button className="btn btn-sm" onClick={() => setError('')}>
            Fermer
          </button>
        </div>
      )}

      {manga.engineImage && (
        <p className="hint" style={{ marginBottom: 12 }}>
          Scénario : {manga.engineText} · Images : {manga.engineImage}
        </p>
      )}

      <div className="editor">
        <div className="editor-pages">
          {manga.pages.map((item, index) => (
            <button
              type="button"
              key={item.id}
              className={`page-thumb${index === pageIndex ? ' is-active' : ''}`}
              onClick={() => {
                setPageIndex(index);
                setPanelId(null);
                setBubbleId(null);
              }}
            >
              {item.image && <img src={api.mangas.fileUrl(manga.id, item.image, version)} alt={`Page ${item.number}`} />}
              <span>
                Page {item.number} · {item.panels.length} cases
              </span>
            </button>
          ))}
        </div>

        <div className="editor-stage">
          {page && (
            <div className="page-canvas" ref={canvasRef}>
              {page.image && (
                <img src={api.mangas.fileUrl(manga.id, page.image, version)} alt={`Page ${page.number}`} draggable={false} />
              )}
              {page.panels.map((panel, index) => {
                const rect = rects[index];
                if (!rect) return null;
                return (
                  <button
                    type="button"
                    key={panel.id}
                    className={`panel-hotspot${panel.id === panelId ? ' is-active' : ''}`}
                    style={{ left: `${rect.x}%`, top: `${rect.y}%`, width: `${rect.w}%`, height: `${rect.h}%` }}
                    onClick={() => {
                      setPanelId(panel.id);
                      setBubbleId(null);
                    }}
                    aria-label={`Sélectionner la case ${index + 1}`}
                  />
                );
              })}
              {selectedPanel &&
                selectedRect &&
                selectedPanel.dialogue.map((bubble) => (
                  <div
                    key={bubble.id}
                    className={`bubble-handle${bubble.id === bubbleId ? ' is-active' : ''}`}
                    style={{
                      left: `${selectedRect.x + (selectedRect.w * bubble.x) / 100}%`,
                      top: `${selectedRect.y + (selectedRect.h * bubble.y) / 100}%`,
                      width: `${(selectedRect.w * bubble.w) / 100}%`,
                      height: `${(selectedRect.h * bubble.h) / 100}%`,
                    }}
                    onPointerDown={(event) => startDrag(event, bubble)}
                    title="Glisser pour déplacer la bulle"
                  >
                    <span className="bubble-tag">Bulle {selectedPanel.dialogue.indexOf(bubble) + 1}</span>
                  </div>
                ))}
            </div>
          )}
        </div>

        <aside className="inspector">
          {page && (
            <section className="inspector-block">
              <h3>Page {page.number}</h3>
              <p className="hint" style={{ marginBottom: 10 }}>
                {manga.chapters[page.chapterIndex]
                  ? `Chapitre ${page.chapterIndex + 1} — ${manga.chapters[page.chapterIndex].title}`
                  : 'Hors chapitre'}
              </p>
              <label className="field">
                <span>Titre de la page</span>
                <input type="text" value={page.title} onChange={(event) => updatePage({ title: event.target.value })} />
              </label>
              <label className="field">
                <span>Découpage</span>
                <select value={page.layout} onChange={(event) => updatePage({ layout: event.target.value as PageLayout })}>
                  {LAYOUTS.map((layout) => (
                    <option key={layout} value={layout}>
                      {layout}
                    </option>
                  ))}
                </select>
              </label>
              <div className="inspector-actions">
                <button className="btn btn-sm" onClick={() => movePage(-1)} disabled={pageIndex === 0}>
                  ↑ Remonter
                </button>
                <button className="btn btn-sm" onClick={() => movePage(1)} disabled={pageIndex === manga.pages.length - 1}>
                  ↓ Descendre
                </button>
                <button className="btn btn-sm" onClick={addPanel}>
                  + Case
                </button>
                <button className="btn btn-sm btn-danger" onClick={deletePanel} disabled={!selectedPanel}>
                  − Case
                </button>
              </div>
            </section>
          )}

          {selectedPanel ? (
            <section className="inspector-block">
              <h3>Case {selectedPanel.index + 1}</h3>
              <label className="field">
                <span>Description de l’image</span>
                <textarea rows={3} value={selectedPanel.scene} onChange={(event) => updatePanel({ scene: event.target.value })} />
              </label>
              <div className="form-row">
                <label className="field">
                  <span>Décor</span>
                  <select
                    value={selectedPanel.art.background}
                    onChange={(event) => updatePanel({ art: { ...selectedPanel.art, background: event.target.value } })}
                  >
                    {BACKGROUNDS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Effet</span>
                  <select
                    value={selectedPanel.art.effects}
                    onChange={(event) => updatePanel({ art: { ...selectedPanel.art, effects: event.target.value } })}
                  >
                    {EFFECTS.map((fx) => (
                      <option key={fx || 'none'} value={fx}>
                        {fx || 'aucun'}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="form-row">
                <label className="field">
                  <span>Émotion</span>
                  <select
                    value={selectedPanel.art.emotion}
                    onChange={(event) => updatePanel({ art: { ...selectedPanel.art, emotion: event.target.value } })}
                  >
                    {EMOTIONS.map((emotion) => (
                      <option key={emotion} value={emotion}>
                        {emotion}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Cadrage</span>
                  <select
                    value={selectedPanel.art.shot}
                    onChange={(event) => updatePanel({ art: { ...selectedPanel.art, shot: event.target.value } })}
                  >
                    {SHOTS.map((shot) => (
                      <option key={shot} value={shot}>
                        {shot}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="field">
                <span>Personnages présents</span>
                <div className="check-list">
                  {manga.characters.map((character) => {
                    const name = `${character.firstName} ${character.lastName}`;
                    const checked = selectedPanel.characters.includes(name);
                    return (
                      <label key={character.id} className="check-item">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(event) =>
                            updatePanel({
                              characters: event.target.checked
                                ? [...selectedPanel.characters, name]
                                : selectedPanel.characters.filter((item) => item !== name),
                            })
                          }
                        />
                        {name}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="field">
                <span>Bulles</span>
                {selectedPanel.dialogue.map((bubble) => (
                  <div key={bubble.id} className={`dialogue-row${bubble.id === bubbleId ? ' is-active' : ''}`}>
                    <div className="row">
                      <select
                        className="mini-input"
                        value={bubble.type}
                        onChange={(event) => updateBubble(bubble.id, { type: event.target.value as BubbleType })}
                      >
                        {BUBBLE_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                      <select
                        className="mini-input"
                        value={bubble.speaker}
                        onChange={(event) => updateBubble(bubble.id, { speaker: event.target.value })}
                      >
                        {[...manga.characters.map((c) => `${c.firstName} ${c.lastName}`), 'Narration']
                          .filter((name, index, all) => all.indexOf(name) === index)
                          .map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                      </select>
                    </div>
                    <textarea
                      className="mini-input"
                      rows={2}
                      value={bubble.text}
                      onChange={(event) => updateBubble(bubble.id, { text: event.target.value })}
                    />
                    <div className="row">
                      {(['x', 'y', 'w', 'h'] as const).map((key) => (
                        <input
                          key={key}
                          className="mini-input"
                          type="number"
                          min={0}
                          max={100}
                          value={Math.round(bubble[key])}
                          onChange={(event) => updateBubble(bubble.id, { [key]: Number(event.target.value) } as Partial<Bubble>)}
                          aria-label={`${key} de la bulle`}
                        />
                      ))}
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => {
                          updatePanel({ dialogue: selectedPanel.dialogue.filter((b) => b.id !== bubble.id) });
                          setBubbleId(null);
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
                <button className="btn btn-sm btn-block" onClick={addDialogue}>
                  + Ajouter une bulle
                </button>
                <p className="hint" style={{ marginTop: 8 }}>
                  Astuce : faites glisser une bulle sur la planche pour la déplacer.
                </p>
              </div>

              <button className="btn btn-sm btn-primary btn-block" onClick={regeneratePanel} disabled={busy !== null}>
                {busy === 'panel' ? 'Régénération…' : 'Régénérer cette case'}
              </button>
            </section>
          ) : (
            <section className="inspector-block">
              <h3>Case</h3>
              <p className="hint">Cliquez sur une case de la planche pour modifier son décor, ses personnages et ses bulles.</p>
            </section>
          )}

          <section className="inspector-block">
            <h3>Export</h3>
            <div className="inspector-actions">
              <button
                className="btn btn-sm"
                onClick={() => page && runExport('png', (m) => downloadPage(m, page.number, 'png'))}
                disabled={busy !== null}
              >
                Page PNG
              </button>
              <button
                className="btn btn-sm"
                onClick={() => page && runExport('jpg', (m) => downloadPage(m, page.number, 'jpeg'))}
                disabled={busy !== null}
              >
                Page JPG
              </button>
              <button
                className="btn btn-sm"
                onClick={() =>
                  runExport('pdf', (m) => downloadPdf(m, (done, total) => setExportStatus(`PDF ${done}/${total}`)))
                }
                disabled={busy !== null}
              >
                Manga PDF
              </button>
              <button
                className="btn btn-sm"
                onClick={() =>
                  runExport('zip', (m) => downloadZip(m, (done, total) => setExportStatus(`ZIP ${done}/${total}`)))
                }
                disabled={busy !== null}
              >
                Archive ZIP
              </button>
            </div>
            {exportStatus && <p className="hint" style={{ marginTop: 8 }}>{exportStatus}</p>}
          </section>

          <section className="inspector-block">
            <h3>Synopsis</h3>
            <textarea
              rows={5}
              value={manga.synopsis}
              onChange={(event) =>
                mutate((draft) => {
                  draft.synopsis = event.target.value;
                })
              }
            />
          </section>
        </aside>
      </div>
    </div>
  );
}
