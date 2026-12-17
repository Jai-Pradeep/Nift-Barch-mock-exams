import { useEffect, useState } from 'react';
import Library from './pages/Library';
import CreateTest from './pages/CreateTest';
import ExamRunner from './pages/ExamRunner';
import Results from './pages/Results';
import Attempts from './pages/Attempts';
import Patterns from './pages/Patterns';

export { navigate } from './lib/nav';

function useHashPath() {
  const get = () => window.location.hash.replace(/^#/, '') || '/';
  const [path, setPath] = useState(get);
  useEffect(() => {
    const on = () => setPath(get());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return path;
}

export default function App() {
  const path = useHashPath();
  const [, route, id] = path.split('/');

  // The exam screen is full-page, with no portal chrome (like a real CBT).
  if (route === 'exam') return <ExamRunner key={id} attemptId={id} />;

  let page;
  if (route === 'create') page = <CreateTest />;
  else if (route === 'result') page = <Results key={id} attemptId={id} />;
  else if (route === 'attempts') page = <Attempts key={id} testId={id} />;
  else if (route === 'patterns') page = <Patterns />;
  else page = <Library />;

  return (
    <div className="app">
      <nav className="topnav">
        <a href="#/" className="brand">Exam Practice Portal</a>
        <a href="#/" className={!route ? 'active' : ''}>Test library</a>
        <a href="#/create" className={route === 'create' ? 'active' : ''}>Create test</a>
        <a href="#/patterns" className={route === 'patterns' ? 'active' : ''}>Exam patterns</a>
      </nav>
      <main className="page">{page}</main>
    </div>
  );
}
