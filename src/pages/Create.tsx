import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Character, EngineStatus, ImageEngineId, Manga, MangaStyle, TextEngineId } from '../../shared/types';
import { MANGA_STYLES, PAGE_COUNTS } from '../../shared/types';
import { api } from '../lib/api';

const EXAMPLE =
  "Crée un manga japonais de 30 pages avec un héros qui possède des pouvoirs de feu. Il vit dans un monde rempli de monstres et doit sauver son village.";

export default function Create() {
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState(EXAMPLE);
  const [pageCount, setPageCount] = useState<number>(10);
  const [style, setStyle] = useState<MangaStyle>('shonen');
  const [characters, setCharacters] = useState<Character[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [textEngine, setTextEngine] = useState<TextEngineId>('auto');
  const [imageEngine, setImageEngine] = useState<ImageEngineId>('procedural');
  const [engines, setEngines] = useState<EngineStatus | null>(null);
  const [manga, setManga] = useState<Manga | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pollRef = useRef<number | null>(null);

  useEffect(() => {
    api.characters.list().then(setCharacters).catch(() => setCharacters([]));
    api.engines.status().then(setEngines).catch(() => setEngines(null));
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current);
    };
  }, []);

  useEffect(() => {
    if (!manga || (manga.status !== 'generating' && manga.status !== 'draft')) return;
    const timer = window.setInterval(async () => {
      try {
        const fresh = await api.mangas.get(manga.id);
        setManga(fresh);
        if (fresh.status === 'ready') {
          window.clearInterval(timer);
          navigate(`/editeur/${fresh.id}`);
        }
        if (fresh.status === 'error') window.clearInterval(timer);
      } catch {
        /* on réessaie au prochain tick */
      }
    }, 1500);
    pollRef.current = timer;
    return () => window.clearInterval(timer);
  }, [manga?.id, manga?.status, navigate]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const created = await api.mangas.create({ prompt, pageCount, style, characterIds: selected, textEngine, imageEngine });
      setManga(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Création impossible');
    } finally {
      setBusy(false);
    }
  }

  if (manga) {
    const done = manga.status === 'ready';
    const failed = manga.status === 'error';
    return (
      <div style={{ maxWidth: 720 }}>
        <div className="page-head">
          <h1>{done ? 'Manga terminé' : failed ? 'Génération interrompue' : 'Génération en cours'}</h1>
          <p>{manga.message}</p>
        </div>
        <div className="card">
          <div className="progress progress-lg" style={{ marginBottom: 16 }}>
            <div style={{ width: `${manga.progress}%` }} />
          </div>
          <div className="manga-meta" style={{ marginBottom: 18 }}>
            <span>{manga.progress}%</span>
            <span>{manga.pageCount} pages</span>
            <span>{manga.pages.length} planches dessinées</span>
          </div>
          {manga.engineText && <p className="hint">Scénario : {manga.engineText}</p>}
          {manga.engineImage && <p className="hint">Images : {manga.engineImage}</p>}
          {failed && (
            <div className="error-banner" style={{ marginTop: 16 }}>
              <span>{manga.error}</span>
              <button className="btn btn-sm" onClick={() => setManga(null)}>
                Reconfigurer
              </button>
            </div>
          )}
          {done && (
            <div className="inspector-actions" style={{ marginTop: 20 }}>
              <Link className="btn btn-primary" to={`/editeur/${manga.id}`}>
                Ouvrir l’éditeur
              </Link>
              <Link className="btn" to="/mangas">
                Mes mangas
              </Link>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-head">
        <h1>Créer un manga</h1>
        <p>Décrivez votre histoire, choisissez la longueur et le style. Le studio s’occupe du scénario et des planches.</p>
      </div>

      {error && (
        <div className="error-banner">
          <span>{error}</span>
          <button className="btn btn-sm" onClick={() => setError('')}>
            Fermer
          </button>
        </div>
      )}

      <form onSubmit={submit} className="split">
        <div className="card">
          <label className="field">
            <span>Votre histoire</span>
            <textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              rows={7}
              placeholder="Ex. : Un jeune samouraï sans pouvoirs doit protéger une ville de la brume…"
              required
              minLength={10}
            />
            <small>Plus vous êtes précis (lieu, héros, enjeu), plus le scénario sera fidèle.</small>
          </label>

          <div className="field">
            <span>Nombre de pages</span>
            <div className="chips">
              {PAGE_COUNTS.map((count) => (
                <button
                  type="button"
                  key={count}
                  className={`chip${pageCount === count ? ' is-active' : ''}`}
                  onClick={() => setPageCount(count)}
                >
                  {count} pages
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span>Style graphique</span>
            <div className="style-grid">
              {MANGA_STYLES.map((option) => (
                <button
                  type="button"
                  key={option.id}
                  className={`style-card${style === option.id ? ' is-active' : ''}`}
                  onClick={() => setStyle(option.id)}
                >
                  <strong>{option.label}</strong>
                  <span>{option.hint}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <div className="card" style={{ marginBottom: 18 }}>
            <div className="section-title">
              <h2>Personnages</h2>
              <Link to="/personnages" className="btn btn-sm btn-ghost">
                Bibliothèque
              </Link>
            </div>
            {characters.length === 0 ? (
              <p className="hint">Aucun personnage enregistré : le studio en créera automatiquement.</p>
            ) : (
              <div className="check-list">
                {characters.map((character) => (
                  <label key={character.id} className="check-item">
                    <input
                      type="checkbox"
                      checked={selected.includes(character.id)}
                      onChange={(event) =>
                        setSelected((current) =>
                          event.target.checked ? [...current, character.id] : current.filter((id) => id !== character.id),
                        )
                      }
                    />
                    {character.firstName} {character.lastName}
                  </label>
                ))}
              </div>
            )}
            <p className="hint" style={{ marginTop: 10 }}>
              Laissez vide pour laisser l’IA inventer les personnages.
            </p>
          </div>

          <div className="card" style={{ marginBottom: 18 }}>
            <div className="section-title">
              <h2>Moteurs</h2>
              <Link to="/parametres" className="btn btn-sm btn-ghost">
                Configurer
              </Link>
            </div>
            <label className="field">
              <span>Écriture du scénario</span>
              <select value={textEngine} onChange={(event) => setTextEngine(event.target.value as TextEngineId)}>
                <option value="auto">Automatique — LLM local si disponible, sinon moteur hors-ligne</option>
                <option value="offline">Moteur hors-ligne intégré (aucun téléchargement)</option>
              </select>
              <small>
                {engines
                  ? `${engines.text.label} — ${engines.text.detail}`
                  : 'Vérification des moteurs locaux en cours…'}
              </small>
            </label>
            <label className="field">
              <span>Dessin des cases</span>
              <select value={imageEngine} onChange={(event) => setImageEngine(event.target.value as ImageEngineId)}>
                <option value="procedural">Rendu procédural local (instantané, gratuit)</option>
                <option value="sdwebui">Stable Diffusion local (A1111 / Forge)</option>
              </select>
              <small>
                {engines
                  ? `${engines.image.label} — ${engines.image.detail}`
                  : 'Aucun serveur d’images détecté pour le moment.'}
              </small>
            </label>
          </div>

          <button className="btn btn-primary btn-block" type="submit" disabled={busy || prompt.trim().length < 10}>
            {busy ? 'Préparation…' : `Générer ${pageCount} pages`}
          </button>
        </div>
      </form>
    </div>
  );
}
