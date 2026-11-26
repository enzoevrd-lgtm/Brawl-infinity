import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import Create from './pages/Create';
import MyMangas from './pages/MyMangas';
import Characters from './pages/Characters';
import Editor from './pages/Editor';
import Settings from './pages/Settings';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/creer" element={<Create />} />
        <Route path="/mangas" element={<MyMangas />} />
        <Route path="/personnages" element={<Characters />} />
        <Route path="/editeur/:id" element={<Editor />} />
        <Route path="/parametres" element={<Settings />} />
        <Route
          path="*"
          element={
            <div className="empty-state">
              <h2>Page introuvable</h2>
              <p>Cette page n’existe pas dans MANGA AI STUDIO.</p>
            </div>
          }
        />
      </Route>
    </Routes>
  );
}
