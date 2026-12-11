import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';
import Sidebar from './Sidebar';

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar onMenuToggle={() => setMenuOpen((open) => !open)} menuOpen={menuOpen} />

      {menuOpen && (
        <button
          type="button"
          aria-label="Close menu"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-[40] bg-slate-900/30 backdrop-blur-[2px]"
        />
      )}

      <Sidebar isOpen={menuOpen} onClose={() => setMenuOpen(false)} />

      <main className="flex-1 p-4 sm:p-8">
        <Outlet /> {/* The current page (Dashboard, Gallery, etc.) renders here */}
      </main>
    </div>
  );
}