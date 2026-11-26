import type { Character } from '../../shared/types.js';
import { pageLayoutFor, type ScriptChapter, type ScriptPanel, type ScriptPage, type ScriptCharacter, type StoryScript } from './script.js';
import { rng } from '../render/art.js';

interface Motif {
  id: string;
  keywords: string[];
  power: string;
  accent: string;
  effects: string;
  enemy: string;
  place: string;
  element: string;
}

const MOTIFS: Motif[] = [
  {
    id: 'fire',
    keywords: ['feu', 'flamme', 'incendie', 'braise', 'volcan', 'brûlure', 'chaleur'],
    power: 'maîtrise du feu',
    accent: '#ff6b35',
    effects: 'feu',
    enemy: 'les monstres de cendre',
    place: 'le village des braises',
    element: 'les flammes',
  },
  {
    id: 'ice',
    keywords: ['glace', 'neige', 'gel', 'hiver', 'froid', 'givre'],
    power: 'contrôle de la glace',
    accent: '#5ad1ff',
    effects: 'etincelles',
    enemy: 'les spectres du givre',
    place: 'la cité engloutie sous la neige',
    element: 'le givre',
  },
  {
    id: 'lightning',
    keywords: ['foudre', 'éclair', 'orage', 'tonnerre', 'électricité'],
    power: 'foudre intérieure',
    accent: '#ffd93d',
    effects: 'impact',
    enemy: 'les colosses d’orage',
    place: 'la plaine des orages',
    element: 'les éclairs',
  },
  {
    id: 'monster',
    keywords: ['monstre', 'créature', 'démon', 'ogre', 'bête', 'kaiju', 'titan'],
    power: 'force des anciens',
    accent: '#b06bff',
    effects: 'impact',
    enemy: 'le seigneur des monstres',
    place: 'un monde infesté de monstres',
    element: 'la force brute',
  },
  {
    id: 'sword',
    keywords: ['épée', 'sabre', 'lame', 'samouraï', 'guerrier', 'duel'],
    power: 'lame du vent',
    accent: '#8bd3ff',
    effects: 'vitesse',
    enemy: 'le maître des lames',
    place: 'les terres du vieux dojo',
    element: 'l’acier',
  },
  {
    id: 'magic',
    keywords: ['magie', 'sorcier', 'sort', 'mana', 'rune', 'mage', 'enchantement'],
    power: 'runes interdites',
    accent: '#c08bff',
    effects: 'magie',
    enemy: 'le culte des runes noires',
    place: 'la tour des arcanes',
    element: 'la magie',
  },
  {
    id: 'tech',
    keywords: ['robot', 'cyber', 'futur', 'néon', 'machine', 'ia', 'androïde', 'espace'],
    power: 'noyau d’énergie',
    accent: '#5cffd6',
    effects: 'etincelles',
    enemy: 'les sentinelles de la mégapole',
    place: 'la mégapole de néon',
    element: 'l’énergie',
  },
  {
    id: 'sea',
    keywords: ['mer', 'océan', 'vague', 'pirate', 'eau', 'île', 'navire'],
    power: 'souffle de l’océan',
    accent: '#3fb8ff',
    effects: 'vent',
    enemy: 'les pillards des abysses',
    place: 'les îles flottantes',
    element: 'les vagues',
  },
  {
    id: 'shadow',
    keywords: ['ombre', 'nuit', 'ténèbres', 'mort', 'démon', 'sombre', 'malédiction'],
    power: 'marche des ombres',
    accent: '#9d7bff',
    effects: 'etincelles',
    enemy: 'le voile des ténèbres',
    place: 'la cité sans soleil',
    element: 'l’ombre',
  },
  {
    id: 'nature',
    keywords: ['forêt', 'arbre', 'nature', 'plante', 'animal', 'esprit', 'terre'],
    power: 'lien avec les esprits',
    accent: '#6bff9e',
    effects: 'vent',
    enemy: 'les brûleurs de forêts',
    place: 'la forêt des mille esprits',
    element: 'la sève ancienne',
  },
];

const TITLES: Record<string, string[]> = {
  fire: ['La flamme du village', 'Cendres et promesses', 'Le souffle des braises'],
  ice: ['Le serment du givre', 'Sous la neige éternelle'],
  lightning: ['L’orage intérieur', 'Le tonnerre des plaines'],
  monster: ['Le monde des monstres', 'La dernière chasse'],
  sword: ['La lame du vent', 'Le duel des anciens'],
  magic: ['Les runes interdites', 'La tour des arcanes'],
  tech: ['Néon et circuits', 'Les sentinelles'],
  sea: ['Le souffle de l’océan', 'Les îles flottantes'],
  shadow: ['La cité sans soleil', 'Marche des ombres'],
  nature: ['La forêt des esprits', 'La sève ancienne'],
};

const FIRST_NAMES = ['Akira', 'Ren', 'Sora', 'Hikari', 'Yuna', 'Kaito', 'Mei', 'Haru', 'Rin', 'Takeshi', 'Nao', 'Kira'];
const LAST_NAMES = ['Tanaka', 'Sato', 'Kurosawa', 'Mori', 'Hoshino', 'Ishida', 'Fujimoto', 'Nakamura', 'Okada', 'Sakura'];
const HAIR = ['noirs courts', 'argentés longs', 'rouges en piques', 'bruns en queue de cheval', 'blancs en bol', 'bleus en bataille'];
const OUTFITS = ['une veste de cuir noire', 'un kimono indigo', 'une tenue d’entraînement rouge', 'un manteau long élimé', 'une armure légère de cuir'];

function cap(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function detectMotifs(prompt: string): Motif[] {
  const text = prompt.toLowerCase();
  const scored = MOTIFS.map((m) => ({
    motif: m,
    score: m.keywords.reduce((acc, k) => (text.includes(k) ? acc + 1 : acc), 0),
  }))
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);
  if (scored.length === 0) return [MOTIFS[3], MOTIFS[8]];
  return scored.slice(0, 2).map((s) => s.motif);
}

function heroFromLibrary(c: Character): ScriptCharacter {
  return {
    firstName: c.firstName,
    lastName: c.lastName,
    role: c.role,
    appearance: c.appearance,
    hairstyle: c.hairstyle,
    outfit: c.outfit,
    personality: c.personality,
    powers: c.powers,
    palette: c.palette,
  };
}

function buildCast(motifs: Motif[], library: Character[], rand: () => number): ScriptCharacter[] {
  if (library.length > 0) return library.slice(0, 3).map(heroFromLibrary);
  const main = motifs[0];
  const second = motifs[1] || motifs[0];
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
  return [
    {
      firstName: pick(FIRST_NAMES),
      lastName: pick(LAST_NAMES),
      role: 'Héros',
      appearance: `Grand, déterminé, une cicatrice fine sur la joue gauche.`,
      hairstyle: pick(HAIR),
      outfit: pick(OUTFITS),
      personality: 'Courageux, têtu, incapable d’abandonner un ami.',
      powers: main.power,
      palette: { hair: '#20202c', outfit: '#3b2f6b', skin: '#f0c9a8', accent: main.accent },
    },
    {
      firstName: pick(FIRST_NAMES.filter((n) => n !== '')),
      lastName: pick(LAST_NAMES),
      role: 'Allié',
      appearance: 'Plus petit, regard vif, toujours un carnet à la main.',
      hairstyle: 'bruns en bol',
      outfit: 'une veste claire et une écharpe verte',
      personality: 'Loyal, bavard, stratège du groupe.',
      powers: 'analyse instantanée des combats',
      palette: { hair: '#5a3b28', outfit: '#2f7d63', skin: '#f3d2b4', accent: '#6bff9e' },
    },
    {
      firstName: pick(FIRST_NAMES),
      lastName: pick(LAST_NAMES),
      role: 'Antagoniste',
      appearance: 'Silhouette immense, yeux pâles, sourire calme et glacé.',
      hairstyle: 'blancs en bataille',
      outfit: 'une cape sombre à liseré violet',
      personality: 'Patient, calculateur, persuadé d’avoir raison.',
      powers: second.power,
      palette: { hair: '#e8e6f5', outfit: '#231a33', skin: '#cbb6d8', accent: second.accent },
    },
  ];
}

interface BlueprintPanel {
  scene: string;
  who: number[];
  shot: string;
  emotion: string;
  effects: string;
  bg: string;
  lines: { who: number; text: string; type?: 'speech' | 'thought' | 'shout' | 'narration' }[];
}

interface Blueprint {
  layout: string;
  title: string;
  panels: BlueprintPanel[];
}

function beatLibrary(m: Motif, enemy: string, place: string): Blueprint[] {
  return [
    {
      layout: 'cinematic',
      title: 'Le monde d’avant',
      panels: [
        {
          scene: `Plan large sur ${place}.`,
          who: [],
          shot: 'wide',
          emotion: 'neutral',
          effects: '',
          bg: 'village',
          lines: [{ who: -1, text: `${cap(place)} — un lieu paisible… du moins, c’est ce qu’on racontait.`, type: 'narration' }],
        },
        {
          scene: 'Le héros contemple l’horizon, poings serrés.',
          who: [0],
          shot: 'medium',
          emotion: 'determined',
          effects: '',
          bg: 'sky',
          lines: [{ who: 0, text: `Un jour, je protégerai cet endroit. Coûte que coûte.`, type: 'speech' }],
        },
        {
          scene: 'L’allié arrive en courant, essoufflé.',
          who: [1, 0],
          shot: 'medium',
          emotion: 'surprised',
          effects: 'vitesse',
          bg: 'village',
          lines: [
            { who: 1, text: `Regarde ! ${cap(enemy)} ! Ils arrivent !`, type: 'shout' },
            { who: 0, text: `Alors on ne les laissera pas passer.`, type: 'speech' },
          ],
        },
      ],
    },
    {
      layout: 'grid-4',
      title: 'Le premier signe',
      panels: [
        {
          scene: 'Une fissure lumineuse apparaît dans le sol.',
          who: [],
          shot: 'close',
          emotion: 'neutral',
          effects: 'etincelles',
          bg: 'village',
          lines: [{ who: -1, text: `La terre se fendit, et ${m.element} s’éveilla.`, type: 'narration' }],
        },
        {
          scene: 'Le héros tend la main vers la lumière.',
          who: [0],
          shot: 'close',
          emotion: 'surprised',
          effects: 'etincelles',
          bg: 'village',
          lines: [{ who: 0, text: `Cette chaleur… elle vient de moi ?`, type: 'thought' }],
        },
        {
          scene: 'L’allié recule d’un pas.',
          who: [1],
          shot: 'medium',
          emotion: 'fear',
          effects: '',
          bg: 'village',
          lines: [{ who: 1, text: `Tes mains… elles brillent !`, type: 'shout' }],
        },
        {
          scene: 'Le héros serre le poing, une aura l’entoure.',
          who: [0],
          shot: 'medium',
          emotion: 'determined',
          effects: m.effects,
          bg: 'village',
          lines: [{ who: 0, text: `${cap(m.power)}. Je vais apprendre à m’en servir.`, type: 'speech' }],
        },
      ],
    },
    {
      layout: 'grid-5',
      title: 'L’entraînement',
      panels: [
        {
          scene: 'Le héros s’entraîne seul au lever du jour.',
          who: [0],
          shot: 'wide',
          emotion: 'determined',
          effects: m.effects,
          bg: 'sky',
          lines: [{ who: -1, text: `Trois jours. Trois nuits. Pas une seule pause.`, type: 'narration' }],
        },
        {
          scene: 'Il tombe à genoux, épuisé.',
          who: [0],
          shot: 'medium',
          emotion: 'sad',
          effects: '',
          bg: 'sky',
          lines: [{ who: 0, text: `Je n’y arrive pas… je suis trop faible.`, type: 'thought' }],
        },
        {
          scene: 'L’allié lui tend la main.',
          who: [1, 0],
          shot: 'medium',
          emotion: 'happy',
          effects: '',
          bg: 'sky',
          lines: [{ who: 1, text: `Tu n’es pas seul, idiot. On recommence ensemble.`, type: 'speech' }],
        },
        {
          scene: 'Une lueur nouvelle naît entre leurs mains.',
          who: [0, 1],
          shot: 'close',
          emotion: 'surprised',
          effects: 'etincelles',
          bg: 'sky',
          lines: [{ who: 0, text: `…Ça marche. Ça marche vraiment !`, type: 'shout' }],
        },
        {
          scene: 'Silhouette de l’antagoniste à l’horizon.',
          who: [2],
          shot: 'wide',
          emotion: 'angry',
          effects: '',
          bg: 'city-night',
          lines: [{ who: 2, text: `Amuse-toi bien, petit. Ce sera ta dernière leçon.`, type: 'speech' }],
        },
      ],
    },
    {
      layout: 'grid-6',
      title: 'La menace',
      panels: [
        {
          scene: 'L’antagoniste avance dans les ruines.',
          who: [2],
          shot: 'medium',
          emotion: 'angry',
          effects: '',
          bg: 'city-night',
          lines: [{ who: 2, text: `Ce monde est malade. Je suis le remède.`, type: 'speech' }],
        },
        {
          scene: 'Des créatures sortent de l’ombre.',
          who: [],
          shot: 'wide',
          emotion: 'neutral',
          effects: 'impact',
          bg: 'city-night',
          lines: [{ who: -1, text: `Les créatures se déployèrent comme une marée noire.`, type: 'narration' }],
        },
        {
          scene: 'Le héros se dresse devant elles.',
          who: [0],
          shot: 'medium',
          emotion: 'determined',
          effects: m.effects,
          bg: 'city-night',
          lines: [{ who: 0, text: `Vous ne toucherez pas au village.`, type: 'speech' }],
        },
        {
          scene: 'Premier échange de coups.',
          who: [0, 2],
          shot: 'wide',
          emotion: 'angry',
          effects: 'impact',
          bg: 'arena',
          lines: [{ who: 2, text: `Montre-moi ce que valent tes convictions.`, type: 'speech' }],
        },
        {
          scene: 'Le héros est projeté au sol.',
          who: [0],
          shot: 'close',
          emotion: 'fear',
          effects: 'vitesse',
          bg: 'arena',
          lines: [{ who: 0, text: `Trop fort… mais je me relèverai.`, type: 'thought' }],
        },
        {
          scene: 'L’allié intervient pour le protéger.',
          who: [1, 0],
          shot: 'medium',
          emotion: 'determined',
          effects: 'impact',
          bg: 'arena',
          lines: [{ who: 1, text: `Debout ! On t’a appris à abandonner ?`, type: 'shout' }],
        },
      ],
    },
    {
      layout: 'grid-4',
      title: 'La révélation',
      panels: [
        {
          scene: 'Souvenir : le passé du héros.',
          who: [0],
          shot: 'close',
          emotion: 'sad',
          effects: '',
          bg: 'interior',
          lines: [{ who: -1, text: `Il se souvint de la promesse faite, enfant, devant une tombe.`, type: 'narration' }],
        },
        {
          scene: 'Le héros se relève, regard transformé.',
          who: [0],
          shot: 'medium',
          emotion: 'determined',
          effects: m.effects,
          bg: 'arena',
          lines: [{ who: 0, text: `Je ne me bats pas pour gagner. Je me bats pour eux.`, type: 'speech' }],
        },
        {
          scene: 'L’aura explose autour de lui.',
          who: [0],
          shot: 'close',
          emotion: 'angry',
          effects: 'impact',
          bg: 'arena',
          lines: [{ who: 1, text: `Son énergie… elle a doublé !`, type: 'shout' }],
        },
        {
          scene: 'L’antagoniste recule pour la première fois.',
          who: [2],
          shot: 'medium',
          emotion: 'surprised',
          effects: '',
          bg: 'arena',
          lines: [{ who: 2, text: `Impossible… un gamin comme toi ?`, type: 'thought' }],
        },
      ],
    },
    {
      layout: 'cinematic',
      title: 'Le duel',
      panels: [
        {
          scene: 'Les deux adversaires se font face.',
          who: [0, 2],
          shot: 'wide',
          emotion: 'determined',
          effects: 'vent',
          bg: 'arena',
          lines: [{ who: -1, text: `Le ciel retint son souffle.`, type: 'narration' }],
        },
        {
          scene: 'Attaque finale, tout est en jeu.',
          who: [0, 2],
          shot: 'close',
          emotion: 'angry',
          effects: 'impact',
          bg: 'arena',
          lines: [{ who: 0, text: `${cap(m.power)} — maintenant !`, type: 'shout' }],
        },
        {
          scene: 'La poussière retombe.',
          who: [0],
          shot: 'wide',
          emotion: 'neutral',
          effects: '',
          bg: 'arena',
          lines: [{ who: 2, text: `…Tu as gagné. Cette fois.`, type: 'speech' }],
        },
      ],
    },
    {
      layout: 'grid-3',
      title: 'Après la tempête',
      panels: [
        {
          scene: 'Le village se reconstruit au soleil levant.',
          who: [],
          shot: 'wide',
          emotion: 'happy',
          effects: '',
          bg: 'village',
          lines: [{ who: -1, text: `Le calme revint, fragile mais réel.`, type: 'narration' }],
        },
        {
          scene: 'Le héros et l’allié regardent l’horizon.',
          who: [0, 1],
          shot: 'medium',
          emotion: 'happy',
          effects: '',
          bg: 'sky',
          lines: [
            { who: 1, text: `Et maintenant ?`, type: 'speech' },
            { who: 0, text: `Maintenant, on écrit la suite.`, type: 'speech' },
          ],
        },
        {
          scene: 'Une ombre nouvelle se dessine au loin.',
          who: [],
          shot: 'close',
          emotion: 'neutral',
          effects: 'etincelles',
          bg: 'void',
          lines: [{ who: -1, text: `Quelque part, une autre menace s’éveillait déjà…`, type: 'narration' }],
        },
      ],
    },
  ];
}

function bubblePosition(index: number) {
  const slots = [
    { x: 4, y: 3, w: 42, h: 17 },
    { x: 54, y: 3, w: 42, h: 17 },
    { x: 4, y: 78, w: 42, h: 19 },
    { x: 54, y: 78, w: 42, h: 19 },
  ];
  return slots[Math.min(index, slots.length - 1)] ?? { x: 4 + index * 3, y: 40, w: 40, h: 16 };
}

function buildPage(blueprint: Blueprint, cast: ScriptCharacter[]): ScriptPage {
  const names = cast.map((c) => `${c.firstName} ${c.lastName}`);
  const panels: ScriptPanel[] = blueprint.panels.map((p) => {
    const dialogue = p.lines.slice(0, 4).map((line, li) => ({
      speaker: line.who >= 0 ? names[line.who] : 'Narration',
      text: line.text,
      type: line.type || ('speech' as const),
      ...bubblePosition(li),
    }));
    return {
      scene: p.scene,
      characters: p.who.filter((w) => w >= 0).map((w) => names[w]),
      art: { background: p.bg, effects: p.effects, emotion: p.emotion, shot: p.shot },
      dialogue,
    };
  });
  return {
    title: blueprint.title,
    layout: pageLayoutFor(panels.length) as ScriptPage['layout'],
    panels,
  };
}

const CHAPTER_TITLES = ['Le premier souffle', 'Ce qui dort sous la cendre', 'La promesse', 'Le prix du pouvoir', 'Ceux qui restent', 'La dernière flamme'];

export function generateOfflineScript(opts: { prompt: string; pageCount: number; characters: Character[] }): StoryScript {
  const motifs = detectMotifs(opts.prompt);
  const seed = Array.from(opts.prompt).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const rand = rng(seed);
  const cast = buildCast(motifs, opts.characters, rand);
  const main = motifs[0];
  const beats = beatLibrary(main, main.enemy, main.place);

  const pageCount = Math.max(5, Math.min(100, opts.pageCount));
  const chapterCount = Math.max(1, Math.round(pageCount / 10));
  const chapters: ScriptChapter[] = [];
  const hero = `${cast[0].firstName} ${cast[0].lastName}`;

  let pageNumber = 1;
  for (let c = 0; c < chapterCount; c += 1) {
    const pagesInChapter = Math.floor(pageCount / chapterCount) + (c < pageCount % chapterCount ? 1 : 0);
    const pages: ScriptPage[] = [];
    for (let p = 0; p < pagesInChapter; p += 1) {
      const progress = (pageNumber - 1) / Math.max(1, pageCount - 1);
      const beatIndex = Math.min(beats.length - 1, Math.floor(progress * (beats.length - 1) + (rand() > 0.82 ? 1 : 0)));
      const blueprint = beats[Math.max(0, beatIndex)];
      pages.push(buildPage(blueprint, cast));
      pageNumber += 1;
    }
    chapters.push({
      title: CHAPTER_TITLES[c % CHAPTER_TITLES.length],
      summary: `Chapitre ${c + 1} — ${hero} affronte ${main.enemy} et découvre l’étendue de ${main.power}.`,
      pages,
    });
  }

  const pool = TITLES[main.id] || ['Un nouveau départ', 'Le serment du héros'];
  const title = pool[Math.floor(rand() * pool.length)];
  return {
    title,
    synopsis: `${hero} découvre ${main.power} alors que ${main.enemy} menacent ${main.place}. Entre entraînement, doutes et duels, il devra choisir ce qu’il est prêt à sacrifier pour protéger les siens.`,
    characters: cast,
    chapters,
  };
}
