import { Link, useLocation } from 'react-router-dom';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const location = useLocation();

  const links = [
    { name: 'Dashboard', path: '/dashboard', icon: '▦' },
    { name: 'Members', path: '/members', icon: '♟' },
    { name: 'GAUSWA Profile', path: '/profile', icon: '◆' },
    { name: 'Gallery', path: '/gallery', icon: '▧' },
    { name: 'Chat', path: '/chat', icon: '◉' },
    { name: 'Notifications', path: '/notifications', icon: '●' },
  ];

  return (
    <aside
      className={`fixed left-0 top-[calc(4.75rem+1px)] bottom-0 z-[45] w-72 overflow-y-auto border-r border-blue-100 bg-white/95 p-4 shadow-2xl backdrop-blur-xl transition-transform duration-300 ease-out ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
      aria-hidden={!isOpen}
    >
      <div className="mb-4 flex items-center justify-between rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-3 text-white shadow-lg">
        <span className="font-extrabold tracking-widest">NAVIGATION</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="grid h-8 w-8 place-items-center rounded-full bg-white/20 text-xl hover:bg-white/30"
        >
          ×
        </button>
      </div>

      <nav>
        <ul className="space-y-2">
          {links.map((link) => {
            const active = location.pathname === link.path;
            return (
              <li key={link.path}>
                <Link
                  to={link.path}
                  onClick={onClose}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 font-semibold transition-all duration-200 ${
                    active
                      ? 'border border-blue-200 bg-gradient-to-r from-blue-50 to-cyan-50 text-blue-700 shadow-sm'
                      : 'text-gray-600 hover:translate-x-1 hover:bg-blue-50 hover:text-blue-700'
                  }`}
                >
                  <span className={`grid h-9 w-9 place-items-center rounded-lg ${active ? 'bg-blue-600 text-white' : 'bg-gray-100 text-blue-500'}`}>
                    {link.icon}
                  </span>
                  {link.name}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}