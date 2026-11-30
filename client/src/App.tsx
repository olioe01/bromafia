import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ConnectionBanner } from './components/ConnectionBanner';
import { ToastHost } from './components/ToastHost';
import { HomePage } from './pages/HomePage';
import { JoinPage } from './pages/JoinPage';
import { RoomPage } from './pages/RoomPage';

// Ritkábban használt oldalak külön csomagban – a telefonos kód kisebb marad.
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const DevPage = lazy(() => import('./pages/DevPage').then((m) => ({ default: m.DevPage })));
const DisplayPage = lazy(() => import('./pages/DisplayPage').then((m) => ({ default: m.DisplayPage })));

export function App() {
  return (
    <BrowserRouter>
      <ConnectionBanner />
      <ToastHost />
      <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/join/:code" element={<JoinPage />} />
        <Route path="/room/:code" element={<RoomPage />} />
        <Route path="/tv" element={<DisplayPage />} />
        <Route path="/tv/:code" element={<DisplayPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/dev" element={<DevPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
