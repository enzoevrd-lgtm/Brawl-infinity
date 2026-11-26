import { Link } from 'react-router-dom';
import { MANGA_STYLES, PAGE_COUNTS } from '../../shared/types';

const FEATURES = [
  { icon: '📖', title: 'Histoires complètes', text: 'Un scénario cohérent du début à la fin, découpé en chapitres et en pages.' },
  { icon: '🗨️', title: 'Dialogues & bulles', text: 'Chaque case reçoit ses répliques, pensées et narrations, éditables une à une.' },
  { icon: '🧑‍🎨', title: 'Personnages constants', text: 'Prénom, coiffure, tenue, palette : la même référence visuelle sur toutes les pages.' },
  { icon: '⚔️', title: 'Combats suggérés', text: 'Des scènes d’action dynamiques, sans contenu graphique excessif.' },
  { icon: '🎚️', title: 'Éditeur de planches', text: 'Régénérez une case, déplacez une bulle, ajoutez ou supprimez des cases.' },
  { icon: '📤', title: 'Export PNG · JPG · PDF · ZIP', text: 'Téléchargez chaque page ou le manga complet, prêt à partager.' },
];

const STEPS = [
  { title: 'Décrivez votre histoire', text: '« Un héros qui maîtrise le feu doit sauver son village des monstres. »' },
  { title: 'Choisissez la forme', text: '5 à 100 pages, un style graphique et vos personnages.' },
  { title: 'Laissez le studio dessiner', text: 'Scénario, cases, bulles et planches sont produits localement.' },
  { title: 'Éditez et exportez', text: 'Ajustez ce qui vous plaît, puis téléchargez en PDF ou ZIP.' },
];

export default function Home() {
  return (
    <div>
      <section className="hero">
        <div className="hero-inner">
          <span className="eyebrow">Studio de manga · 100 % local</span>
          <h1>
            Votre manga, <span>écrit et dessiné</span> à partir d’une phrase.
          </h1>
          <p>
            MANGA AI STUDIO transforme une simple description en manga complet : scénario, personnages, décors, cases,
            bulles et couverture. Gratuit, open source, et sans clé API obligatoire.
          </p>
          <div className="hero-actions">
            <Link to="/creer" className="btn btn-primary">
              Créer mon premier manga
            </Link>
            <Link to="/mangas" className="btn btn-ghost">
              Voir mes mangas
            </Link>
          </div>
          <div className="hero-stats">
            <div className="hero-stat">
              <strong>{PAGE_COUNTS[PAGE_COUNTS.length - 1]} pages</strong>
              <span>par manga</span>
            </div>
            <div className="hero-stat">
              <strong>{MANGA_STYLES.length} styles</strong>
              <span>shonen, shojo, seinen…</span>
            </div>
            <div className="hero-stat">
              <strong>0 €</strong>
              <span>moteurs locaux</span>
            </div>
            <div className="hero-stat">
              <strong>4 formats</strong>
              <span>PNG · JPG · PDF · ZIP</span>
            </div>
          </div>
        </div>
      </section>

      <div className="section-title">
        <h2>Tout ce que fait le studio</h2>
        <p>De la première phrase à la dernière bulle.</p>
      </div>
      <div className="grid grid-3">
        {FEATURES.map((feature) => (
          <article key={feature.title} className="feature">
            <div className="feature-icon" aria-hidden="true">
              {feature.icon}
            </div>
            <h3>{feature.title}</h3>
            <p>{feature.text}</p>
          </article>
        ))}
      </div>

      <div className="section-title" style={{ marginTop: 48 }}>
        <h2>Comment ça marche</h2>
        <p>Quatre étapes, aucune inscription.</p>
      </div>
      <div className="steps">
        {STEPS.map((step) => (
          <article key={step.title} className="step">
            <h3>{step.title}</h3>
            <p>{step.text}</p>
          </article>
        ))}
      </div>

      <div className="section-title" style={{ marginTop: 48 }}>
        <h2>Styles graphiques</h2>
        <p>Le rendu s’adapte au genre de votre récit.</p>
      </div>
      <div className="style-strip">
        {MANGA_STYLES.map((style) => (
          <span key={style.id} className="style-pill">
            {style.label}
          </span>
        ))}
      </div>

      <div className="notice">
        <div>
          <strong>Transparence sur les moteurs.</strong> Le studio fonctionne sans abonnement : le scénario peut être
          écrit par un LLM local (Ollama, LM Studio…) ou par le moteur hors-ligne intégré, et les planches sont dessinées
          par le moteur de rendu procédural — aucune image n’est simulée. Si vous installez Stable Diffusion en local,
          les cases sont alors illustrées par le modèle de diffusion, et l’interface indique clairement quel moteur a
          produit chaque manga.
        </div>
      </div>
    </div>
  );
}
