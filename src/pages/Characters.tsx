import { useEffect, useState } from 'react';
import type { Character, CharacterPalette } from '../../shared/types';
import { api } from '../lib/api';

const EMPTY: {
  firstName: string;
  lastName: string;
  role: string;
  appearance: string;
  hairstyle: string;
  outfit: string;
  personality: string;
  powers: string;
  palette: CharacterPalette;
} = {
  firstName: '',
  lastName: '',
  role: 'Héros',
  appearance: '',
  hairstyle: 'noirs en piques',
  outfit: 'une veste sombre',
  personality: '',
  powers: '',
  palette: { hair: '#20202c', outfit: '#3b2f6b', skin: '#f0c9a8', accent: '#ff6b35' },
};

type FormState = typeof EMPTY;

export default function Characters() {
  const [characters, setCharacters] = useState<Character[]>([]);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function refresh() {
    try {
      setCharacters(await api.characters.list());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chargement impossible');
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  function startEdit(character: Character) {
    setEditingId(character.id);
    setForm({
      firstName: character.firstName,
      lastName: character.lastName,
      role: character.role,
      appearance: character.appearance,
      hairstyle: character.hairstyle,
      outfit: character.outfit,
      personality: character.personality,
      powers: character.powers,
      palette: character.palette,
    });
  }

  function reset() {
    setEditingId(null);
    setForm(EMPTY);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.characters.save({ ...form, id: editingId ?? undefined });
      reset();
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm('Supprimer ce personnage de la bibliothèque ?')) return;
    try {
      await api.characters.remove(id);
      if (editingId === id) reset();
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Suppression impossible');
    }
  }

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  return (
    <div>
      <div className="page-head">
        <h1>Bibliothèque de personnages</h1>
        <p>
          Chaque personnage possède une référence visuelle fixe (coiffure, tenue, palette, graine de rendu) : il garde le
          même visage et les mêmes vêtements sur toutes les pages.
        </p>
      </div>

      {error && (
        <div className="error-banner">
          <span>{error}</span>
          <button className="btn btn-sm" onClick={() => setError('')}>
            Fermer
          </button>
        </div>
      )}

      <div className="split">
        <div>
          {characters.length === 0 ? (
            <div className="empty-state">
              <h2>Bibliothèque vide</h2>
              <p>Créez votre premier personnage avec le formulaire à droite.</p>
            </div>
          ) : (
            <div className="character-grid">
              {characters.map((character) => (
                <article key={character.id} className="character-card">
                  <img src={`${api.characters.imageUrl(character.id)}?v=${character.seed}`} alt={`${character.firstName} ${character.lastName}`} />
                  <div className="body">
                    <h3>
                      {character.firstName} {character.lastName}
                    </h3>
                    <p className="badge">{character.role}</p>
                    <p>{character.powers || character.appearance || '—'}</p>
                    <div className="palette-row">
                      {[character.palette.hair, character.palette.outfit, character.palette.skin, character.palette.accent].map(
                        (color, index) => (
                          <span key={index} className="palette-dot" style={{ background: color }} />
                        ),
                      )}
                    </div>
                    <div className="manga-actions">
                      <button className="btn btn-sm" onClick={() => startEdit(character)}>
                        Modifier
                      </button>
                      <button className="btn btn-sm btn-danger" onClick={() => remove(character.id)}>
                        Supprimer
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <form className="card" onSubmit={submit}>
          <div className="section-title">
            <h2>{editingId ? 'Modifier le personnage' : 'Nouveau personnage'}</h2>
            {editingId && (
              <button type="button" className="btn btn-sm btn-ghost" onClick={reset}>
                Annuler
              </button>
            )}
          </div>

          <div className="form-row">
            <label className="field">
              <span>Prénom</span>
              <input type="text" value={form.firstName} onChange={(e) => set('firstName', e.target.value)} required />
            </label>
            <label className="field">
              <span>Nom</span>
              <input type="text" value={form.lastName} onChange={(e) => set('lastName', e.target.value)} />
            </label>
          </div>

          <label className="field">
            <span>Rôle</span>
            <select value={form.role} onChange={(e) => set('role', e.target.value)}>
              <option>Héros</option>
              <option>Allié</option>
              <option>Alliée</option>
              <option>Antagoniste</option>
              <option>Mentor</option>
              <option>Personnage</option>
            </select>
          </label>

          <label className="field">
            <span>Apparence</span>
            <textarea rows={2} value={form.appearance} onChange={(e) => set('appearance', e.target.value)} />
          </label>

          <div className="form-row">
            <label className="field">
              <span>Coiffure</span>
              <input type="text" value={form.hairstyle} onChange={(e) => set('hairstyle', e.target.value)} />
            </label>
            <label className="field">
              <span>Vêtements</span>
              <input type="text" value={form.outfit} onChange={(e) => set('outfit', e.target.value)} />
            </label>
          </div>

          <div className="form-row">
            <label className="field">
              <span>Personnalité</span>
              <input type="text" value={form.personality} onChange={(e) => set('personality', e.target.value)} />
            </label>
            <label className="field">
              <span>Pouvoirs</span>
              <input type="text" value={form.powers} onChange={(e) => set('powers', e.target.value)} />
            </label>
          </div>

          <div className="field">
            <span>Palette de référence</span>
            <div className="form-row">
              {(
                [
                  ['hair', 'Cheveux'],
                  ['outfit', 'Tenue'],
                  ['skin', 'Peau'],
                  ['accent', 'Pouvoir'],
                ] as [keyof CharacterPalette, string][]
              ).map(([key, label]) => (
                <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input
                    type="color"
                    value={form.palette[key]}
                    onChange={(e) => set('palette', { ...form.palette, [key]: e.target.value })}
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>

          <button className="btn btn-primary btn-block" type="submit" disabled={busy || !form.firstName.trim()}>
            {busy ? 'Enregistrement…' : editingId ? 'Enregistrer les modifications' : 'Ajouter à la bibliothèque'}
          </button>
          <p className="hint" style={{ marginTop: 10 }}>
            Une planche de référence est redessinée à chaque enregistrement.
          </p>
        </form>
      </div>
    </div>
  );
}
