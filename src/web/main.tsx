// The web UI's entry point: puts the React app into index.html's <div id="root">.

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import './styles.css';

const root = document.getElementById('root');
if (root === null) {
  throw new Error('index.html has no <div id="root">');
}

// StrictMode runs extra checks while developing (it renders twice to catch
// side effects). It costs nothing in the built pages.
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
