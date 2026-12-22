import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { SettingsProvider } from './context/SettingsContext';
import { Dashboard } from './pages/Dashboard';
import { GrammarHub } from './pages/GrammarHub';
import { LessonView } from './pages/LessonView';
import { ModuleView } from './pages/ModuleView';
import { ReviewQueue } from './pages/ReviewQueue';
import { Vokabelheft } from './pages/Vokabelheft';
import { Wortbaukasten } from './pages/Wortbaukasten';

export const App: React.FC = () => {
  return (
    <SettingsProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/modules/:id" element={<ModuleView />} />
            <Route path="/lessons/:id" element={<LessonView />} />
            <Route path="/review" element={<ReviewQueue />} />
            <Route path="/vokabelheft" element={<Vokabelheft />} />
            <Route path="/grammatik" element={<GrammarHub />} />
            <Route path="/wortbaukasten" element={<Wortbaukasten />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </SettingsProvider>
  );
};

export default App;
