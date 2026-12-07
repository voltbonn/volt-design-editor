/* The Design Academy: a React app with one page per chapter (content/academy/*.mdx). */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router';
import { Layout } from './Layout.jsx';
import { ChapterPage } from './ChapterPage.jsx';
import '@fontsource/ubuntu-mono/latin-400.css';
import './academy.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter basename="/academy">
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Navigate to="/welcome/" replace />} />
          <Route path=":slug/*" element={<ChapterPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
