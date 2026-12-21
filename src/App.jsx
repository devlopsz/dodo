import { useCallback, useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import FlexCarousel from './FlexCarousel.jsx';
import DiceRoller from './DiceRoller.jsx';
import musicUrl from '../assets/music/music.mp3?url';

const musicPlayer = new Audio(musicUrl);
musicPlayer.preload = 'auto';
musicPlayer.loop = true;

const UI_FILES = import.meta.glob('/ui/*.png', { eager: true, query: '?url', import: 'default' });
const UI = (filename) => UI_FILES[`/ui/${filename}`];
const GALLERY_FILES = import.meta.glob('/assets/galeria/*', { eager: true, query: '?url', import: 'default' });
const PHOTOS = Object.entries(GALLERY_FILES)
  .sort(([a], [b]) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }))
  .map(([path, src]) => {
    const label = decodeURIComponent(path.split('/').pop().replace(/\.[^.]+$/, '')).replaceAll('-', ' ');
    return { src, alt: label, title: label };
  });

const OPTIONS = [
  { label: 'Algoritmo', angle: 0, rotation: 0, href: 'https://devlopsz.github.io/algoritmo/' },
  { label: 'Galeria', angle: 273.216, rotation: 86.784, href: '#/galeria' },
  { label: 'Dodo', angle: 193.772, rotation: 166.228, href: '#/intro' },
  { label: '?????', angle: 104.349, rotation: 255.651, href: '#/dado' },
];

const HINTS = {
  1: 'continue a seqüência.',
  2: 'teclado de telefones antigos.',
  3: 'coordenadas, bairro.',
  4: 'noiva cadáver.',
  '4.2': 'primeira letra do nome de cada.',
  5: 'olhe a galeria atentamente.',
  6: 'código morse, primeira letra das 5 respostas anteriores.',
};
const ANSWERS = { 0: 'danielsan', 1: 'claudinha', 2: 'agridoce', 3: 'sãocristóvão', 4: 'alvitrar', '4.2': 'alvitrar', 5: 'remorso', 6: 'casar' };
const PHASES = [0, 1, 2, 3, 4, '4.2', 5, 6];

function normalize(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}
function readRoute() {
  const part = window.location.hash.replace(/^#\/?/, '').split('/')[0];
  if (!part || part === 'menu') return { page: 'menu' };
  if (part === 'galeria' || part === 'intro' || part === 'jumpscare' || part === 'final' || part === 'dado') return { page: part };
  if (part === 'fase-4-2') return { page: 'password' };
  const m = part.match(/^fase-(0|1|2|3|4|5|6)$/);
  return m ? { page: 'phase', phase: Number(m[1]) } : { page: 'menu' };
}
function go(path) { window.location.hash = path ? `#/${path}` : '#/menu'; }

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [angle, setAngle] = useState(0);
  const [hintOpen, setHintOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [answer, setAnswer] = useState('');
  const [musicOn, setMusicOn] = useState(true);
  const [introChoice, setIntroChoice] = useState('sim');
  const [coordCopied, setCoordCopied] = useState(false);
  const rotation = useRef(null);

  useEffect(() => {
    const update = () => {
      const next = readRoute();
      setRoute(next);
      if (next.page === 'phase' && next.phase === 2) setMusicOn(true);
    setHintOpen(false); setAnswer(''); setPassword('');
    if (next.page === 'intro') setIntroChoice('sim');
    };
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  useEffect(() => {
    if (route.page === 'phase' && route.phase === 2 && musicOn) musicPlayer.play().catch(() => {});
    else musicPlayer.pause();
  }, [route, musicOn]);

  useEffect(() => {
    if (route.page === 'phase' && route.phase === 3) {
      setCoordCopied(false);
      setHintOpen(false);
    }
  }, [route]);

  const chooseMenuOption = useCallback((nextAngle) => {
    const norm = ((nextAngle % 360) + 360) % 360;
    return OPTIONS.reduce((best, option) => {
      const distance = Math.abs(((norm - option.rotation + 540) % 360) - 180);
      const bestDistance = Math.abs(((norm - best.rotation + 540) % 360) - 180);
      return distance < bestDistance ? option : best;
    }, OPTIONS[0]);
  }, []);
  const selected = chooseMenuOption(angle);
  const onSpinStart = (event) => {
    if (event.target.closest('.menu-link')) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    const pointerAngle = Math.atan2(event.clientY - cy, event.clientX - cx) * 180 / Math.PI;
    rotation.current = { pointerAngle, startAngle: angle, cx, cy };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onSpinMove = (event) => {
    if (!rotation.current) return;
    const current = Math.atan2(event.clientY - rotation.current.cy, event.clientX - rotation.current.cx) * 180 / Math.PI;
    let delta = current - rotation.current.pointerAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    setAngle(rotation.current.startAngle + delta);
  };
  const onSpinEnd = () => {
    if (!rotation.current) return;
    const snap = chooseMenuOption(angle);
    setAngle(snap.rotation);
    rotation.current = null;
  };

  const submitAnswer = (event) => {
    event.preventDefault();
    const key = route.phase;
    const correct = normalize(answer) === normalize(ANSWERS[key]);
    if (!correct) return;
    if (key === 1) {
      musicPlayer.play().catch(() => {});
    }
    if (key === '4.2') return go('fase-5');
    const index = PHASES.findIndex((phase) => phase === key);
    if (index < 0) return;
    const next = PHASES[index + 1];
    if (next === '4.2') return go('fase-4-2');
    if (next === 5 || next === 6 || next === 4) return go(`fase-${next}`);
    if (next === undefined) return go('final');
    go(`fase-${next}`);
  };
  const submitPassword = (event) => {
    event.preventDefault();
    if (normalize(password) === 'votos') {
      sessionStorage.setItem('dodo-secret-unlocked', 'true');
      setRoute({ page: 'phase', phase: '4.2' });
    }
  };
  const toggleMusic = (playing) => {
    setMusicOn(playing);
    if (playing) musicPlayer.play().catch(() => {});
    else musicPlayer.pause();
  };
  const copyCoordinates = async () => {
    try {
      await navigator.clipboard.writeText('22°54′21"S 43°13′28"W');
      setCoordCopied(true);
      window.setTimeout(() => setCoordCopied(false), 1500);
    } catch { setCoordCopied(false); }
  };

  if (route.page === 'menu') return <main className="screen menu-screen">
    <button className="menu-link" onClick={() => selected.href && (selected.href.startsWith('http') ? window.location.assign(selected.href) : go(selected.href.slice(2)))}>{selected.label}</button>
    <img className="menu-arrow" src={UI('seta-menu.png')} alt="" />
    <div className="spiral-touch" onPointerDown={onSpinStart} onPointerMove={onSpinMove} onPointerUp={onSpinEnd} onPointerCancel={onSpinEnd}>
      <img className="spiral-art" src={UI('espiral-menu.png')} style={{ transform: `rotate(${angle}deg)` }} alt="Espiral de navegação" draggable="false" />
    </div>
  </main>;

  if (route.page === 'galeria') return <main className="screen gallery-screen">
    <button className="back" aria-label="Voltar ao menu" onClick={() => go('menu')}>×</button>
    <div className="gallery-carousel"><FlexCarousel items={PHOTOS} preset="liquid" intro="rise" cardHeight={0.5} gap={12} squeeze={0.2} focusOnClick captions fit="natural" radius={0} lensWidth={0.74} lensHeight={1.18} tilt={62} roundness={1} bend={0.34} reach={0.38} curl="twist" dispersion={0.45} liquid={0} followCursor={false} autoplay={false} interval={4} captureWheel /></div>
  </main>;

  if (route.page === 'dado') return <DiceRoller onBack={() => go('menu')} />;

  if (route.page === 'intro') return <main className="screen intro-screen">
    <div className="intro-copy">oioi, esse aqui, é um jogo<br />dedicado somente a você<br />quero ver o que consegue<br />resolver... se conseguir<br />concluir até o fim, receberá<br />uma surpresa!<br /><br />aliás.........<br />você é a dom, certo?</div>
    <button className={`intro-choice yes-choice ${introChoice === 'sim' ? 'selected' : ''}`} onMouseEnter={() => setIntroChoice('sim')} onFocus={() => setIntroChoice('sim')} onClick={() => go('fase-0')}>
      <span>sim.</span>{introChoice === 'sim' && <img src={UI('rabisco-de-seleçao.png')} alt="" />}
    </button>
    <button className={`intro-choice dom-choice ${introChoice === 'dom' ? 'selected' : ''}`} onMouseEnter={() => setIntroChoice('dom')} onFocus={() => setIntroChoice('dom')} onClick={() => go('jumpscare')}>
      <span>dom?</span>{introChoice === 'dom' && <img src={UI('rabisco-de-seleçao.png')} alt="" />}
    </button>
  </main>;

  if (route.page === 'jumpscare') return <main className="screen scare-screen" onClick={() => go('menu')}>
    <div>saia.</div><img src={UI('jumpscare-saia.png')} alt="" />
  </main>;

  if (route.page === 'password') return <main className="screen puzzle-screen secret-screen">
    <form className="password-form" onSubmit={submitPassword}>
      <input aria-label="Senha da fase" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button type="submit">responder</button>
    </form>
  </main>;

  if (route.page === 'phase') return <PuzzleScreen phase={route.phase} hintOpen={hintOpen} setHintOpen={setHintOpen} answer={answer} setAnswer={setAnswer} onSubmit={submitAnswer} onMusicToggle={toggleMusic} musicOn={musicOn} onCopy={copyCoordinates} coordCopied={coordCopied} />;

  if (route.page === 'final') return <main className="screen final-screen">
    <div className="final-copy"><span>obrigado por jogar</span><span>agora...</span><span>olhe pra mim!</span></div>
    <img className="final-face" src={UI('me.png')} alt="" />
    <button className="final-return" aria-label="Voltar ao menu" onClick={() => go('menu')} />
  </main>;

  return <main className="screen" />;
}

function PuzzleScreen({ phase, hintOpen, setHintOpen, answer, setAnswer, onSubmit, onMusicToggle, musicOn, onCopy, coordCopied }) {
  const isSecret = phase === '4.2';
  return <main className={`screen puzzle-screen phase-${String(phase).replace('.', '-')}`} onClick={hintOpen ? () => setHintOpen(false) : undefined}>
    <div className="phase-number">{phase}.</div>
    {phase === 0 && <><img className="phase-art bandana" src={UI('bandana-1.png')} alt="" /><div className="clue tutorial-clue">suffixum honorificum<br />laponicum</div></>}
    {phase === 1 && <div className="clue sequence-clue">1. 3 12 12 21 49 14 8 1<br />a = 1, b = 2, c = 3...</div>}
    {phase === 2 && <><button className="music-button" onClick={(e) => { e.stopPropagation(); onMusicToggle(!musicOn); }}><img src={UI(`music-${musicOn ? 'on' : 'off'}.png`)} alt={musicOn ? 'Pausar música' : 'Retomar música'} /></button><div className="clue phone-clue">247774443666622233</div></>}
    {phase === 3 && <div className="phase-three-copy"><div>Praça João Altair de Barros,<br /><u>Lomba do Pinheiro</u></div><div>Praça Antônio Carlos Geronasso,<br /><u>Boa Vista</u></div><div>Praça Dag Hammarskjöld,<br /><u>Jardim Botânico</u></div><button className="coordinates" onClick={(e) => { e.stopPropagation(); onCopy(); }}>22°54′21"S 43°13′28"W,<br /><u>???</u>{coordCopied && <span>copiado!</span>}</button></div>}
    {phase === 4 && <><div className="qr-box"><QRCodeSVG value="https://devlopsz.github.io/dodo/#/fase-4-2" size="100%" bgColor="#000000" fgColor="#ffffff" level="H" includeMargin={false} /><button className="qr-hitarea" aria-label="Abrir fase 4.2" onClick={() => go('fase-4-2')} /></div><div className="clue qr-clue">manus, vitrum, vinum,<br />candela, anus nuptialis</div></>}
    {isSecret && <><img className="phase-art group-art" src={UI('nos-4.png')} alt="" /><div className="clue group-clue">capitular os nomes.</div></>}
    {phase === 5 && <div className="quotes-clue"><div>"E se for preciso eu desenho;<br />que eu amo você, que eu quero você."<br /><br /><span>~ Jorge e Mateus</span></div><div>"O amor tem o poder de nos<br />fazer observar detalhes."<br /><br /><span>~ Padre Fabio de Melo</span></div></div>}
    {phase === 6 && <div className="morse-clue">-.-. .- ... .- .-.<br />? ───── ?<br /><br />-.-. .- ... .- .-.</div>}
    <form className="answer-form" onClick={(e) => e.stopPropagation()} onSubmit={onSubmit}>
      <input value={answer} onChange={(e) => setAnswer(e.target.value)} aria-label="Resposta do enigma" autoComplete="off" />
      <button type="submit">responder</button>
    </form>
    {phase !== 0 && (hintOpen
      ? <div className="hint-backdrop" onClick={() => setHintOpen(false)}><div className="hint-row" onClick={(e) => e.stopPropagation()}><button className="hint-button" onClick={() => setHintOpen(false)}><img src={UI('dica-on.png')} alt="Fechar dica" /></button><div className="hint-copy">{HINTS[phase]}</div></div></div>
      : <button className="hint-button hint-closed" onClick={(e) => { e.stopPropagation(); setHintOpen(true); }}><img src={UI('dica-off.png')} alt="Mostrar dica" /></button>)}
  </main>;
}
