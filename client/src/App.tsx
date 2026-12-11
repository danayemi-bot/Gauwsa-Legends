import { useContext } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import StudentEntry from './pages/StudentEntry';
import Dashboard from './pages/Dashboard';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthContext } from './context/AuthContext';
import Layout from './components/layout/Layout';
import Gallery from './pages/Gallery';
import Chat from './pages/Charts';
import Members from './pages/Members';
import Notifications from './pages/Notifications';
import NotificationListener from './components/NotificationListener';
import { Toaster } from 'react-hot-toast';
import AssociationProfile from './pages/AssociationProfile';
import ErrorBoundary from './components/ErrorBoundary';

function EntryGate() {
  const auth = useContext(AuthContext);
  if (!auth) {
    throw new Error('EntryGate must be used within AuthProvider');
  }

  if (auth.user) {
    return <Navigate to="/dashboard" replace />;
  }

  return <StudentEntry />;
}

function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Toaster position="top-right" />
        <NotificationListener />
        <Routes>
          <Route path="/" element={<EntryGate />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/members" element={<Members />} />
              <Route path="/profile" element={<AssociationProfile />} />
              <Route path="/gallery" element={<Gallery />} />
              <Route path="/chat" element={<Chat />} />
              <Route path="/notifications" element={<Notifications />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
