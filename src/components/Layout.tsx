import { NavLink, Outlet, useLocation } from 'react-router-dom';

const NAV = [
  { to: '/', label: 'Accueil' },
  { to: '/creer', label: 'Créer un manga' },
  { to: '/mangas', label: 'Mes mangas' },
  { to: '/personnages', label: 'Personnages' },
  { to: '/parametres', label: 'Paramètres' },
];

export default function Layout() {
  const { pathname } = useLocation();
  const isEditor = pathname.startsWith('/editeur/');

  return (
    <div className="app-shell">
      <header className="topbar">
        <NavLink to="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" width="30" height="30">
              <defs>
                <linearGradient id="brandGradient" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#a78bfa" />
                  <stop offset="100%" stopColor="#3b82f6" />
                </linearGradient>
              </defs>
              <rect x="3" y="3" width="26" height="26" rx="8" fill="none" stroke="url(#brandGradient)" strokeWidth="2" />
              <path d="M10 21V11l6 6 6-6v10" fill="none" stroke="url(#brandGradient)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="brand-text">
            MANGA <em>AI</em> STUDIO
          </span>
        </NavLink>
        <nav className="nav">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className={isEditor ? 'content content-wide' : 'content'}>
        <Outlet />
      </main>

      {!isEditor && (
        <footer className="footer">
          <span>MANGA AI STUDIO — studio de mangas open source, moteurs IA locaux et gratuits.</span>
          <span className="footer-note">Vos histoires et vos images restent sur votre machine.</span>
        </footer>
      )}
    </div>
  );
}
