import { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  collection,
  query,
  where,
  limit,
  getDocs,
  getCountFromServer,
  type Timestamp,
} from 'firebase/firestore';
import { AuthContext } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import gauphoto from '../assets/gauphoto.png';

interface MediaPreview {
  id: string;
  url: string;
  title: string | null;
  createdAtMs: number;
}

export default function Dashboard() {
  const { user } = useContext(AuthContext)!;
  const [memberCount, setMemberCount] = useState<number | null>(null);
  const [photos, setPhotos] = useState<MediaPreview[]>([]);

  useEffect(() => {
    if (!user) return;
    let active = true;

    async function loadDashboard() {
      try {
        const membersQuery = query(
          collection(db, 'members'),
          where('visibility', '==', 'community'),
        );
        const mediaQuery = query(
          collection(db, 'media'),
          where('visibility', '==', 'community'),
          limit(20),
        );

        const [countSnap, mediaSnap] = await Promise.all([
          getCountFromServer(membersQuery),
          getDocs(mediaQuery),
        ]);

        if (!active) return;
        setMemberCount(countSnap.data().count);

        const items = mediaSnap.docs
          .map((d) => {
            const data = d.data();
            const ts = data.createdAt as Timestamp | undefined;
            return {
              id: d.id,
              url: String(data.url || ''),
              title: typeof data.title === 'string' ? data.title : null,
              createdAtMs: ts?.toMillis ? ts.toMillis() : 0,
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs)
          .slice(0, 3);

        setPhotos(items);
      } catch (error) {
        if (active) {
          handleFirestoreError(error, OperationType.LIST, 'members / media');
        }
      }
    }

    void loadDashboard();
    return () => {
      active = false;
    };
  }, [user]);

  const actions = [
    { title: 'Members Directory', text: 'Meet fellow GAUWSA members and view their information.', path: '/members', icon: '♟', color: 'from-blue-600 to-cyan-500' },
    { title: 'Association Chat', text: 'Chat and connect with your fellow GAUWSA members.', path: '/chat', icon: '💬', color: 'from-violet-600 to-fuchsia-500' },
    { title: 'Photo Gallery', text: 'Explore memories and moments shared by the association.', path: '/gallery', icon: '▧', color: 'from-emerald-500 to-teal-500' },
    { title: 'Our Profile (Fun Moments)', text: 'Learn about GAUWSA identity, fun moments, meet GAUWSA Chinese Speakers', path: '/profile', icon: '◆', color: 'from-amber-500 to-orange-500' },
  ];

  return (
    <div className="space-y-8 pb-8">
      <section className="relative min-h-[420px] overflow-hidden rounded-3xl border border-white/70 shadow-[0_20px_50px_rgba(30,64,175,0.18)]">
        <img src={gauphoto} alt="Garissa University campus welcome" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-blue-950/55 to-transparent" />
        <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full border border-white/20 bg-cyan-300/10" />
        <div className="absolute right-16 top-12 h-20 w-20 rounded-full border border-white/20 bg-white/5" />

        <div className="relative z-10 flex min-h-[420px] max-w-3xl items-center px-6 py-12 sm:px-10 lg:px-14">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-4 py-2 text-sm font-semibold text-white backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_12px_3px_rgba(52,211,153,0.8)]" />
              GAUWSA Community Portal
            </div>
            <h1 className="text-4xl font-extrabold leading-tight text-white sm:text-5xl lg:text-6xl">
              Welcome back,
              <span className="mt-1 block text-cyan-300">{user?.name || 'Member'}</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-blue-50 sm:text-lg">
              A home for connection, achievement, and shared memories. Discover your association, stay informed, and grow together.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/chat" className="rounded-xl bg-white px-5 py-3 font-bold text-blue-800 shadow-lg transition hover:-translate-y-1 hover:bg-cyan-50">Start a Conversation</Link>
              <Link to="/gallery" className="rounded-xl border border-white/40 bg-white/10 px-5 py-3 font-bold text-white backdrop-blur-md transition hover:-translate-y-1 hover:bg-white/20">View Gallery</Link>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-5">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-blue-600">Explore GAUWSA</p>
          <h2 className="mt-1 text-2xl font-bold text-slate-800 sm:text-3xl">Everything you need in one place</h2>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
          {actions.map((action) => (
            <Link key={action.path} to={action.path} className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-2 hover:border-blue-200 hover:shadow-xl">
              <div className={`absolute right-0 top-0 h-24 w-24 -translate-y-8 translate-x-8 rounded-full bg-gradient-to-br ${action.color} opacity-10 transition group-hover:scale-150`} />
              <span className={`grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br ${action.color} text-2xl text-white shadow-lg`}>{action.icon}</span>
              <h3 className="mt-5 text-xl font-bold text-slate-800">{action.title}</h3>
              <p className="mt-2 min-h-[48px] text-sm leading-6 text-slate-500">{action.text}</p>
              <span className="mt-4 inline-flex items-center font-bold text-blue-600">Open <span className="ml-2 transition-transform group-hover:translate-x-2">→</span></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
        <div className="rounded-3xl border border-blue-100 bg-gradient-to-br from-white to-blue-50 p-6 sm:p-8">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-blue-600">Our Community</p>
          <h2 className="mt-2 text-2xl font-bold text-slate-800">United by purpose. Connected by friendship.</h2>
          <p className="mt-4 max-w-3xl leading-7 text-slate-600">
            The Garissa University Wailwana Students Association brings members together to share ideas, celebrate achievements, preserve our memories, and support every member&apos;s journey. This platform keeps our community informed and connected wherever we are.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-white bg-white/80 p-4 shadow-sm">
              <p className="text-3xl font-extrabold text-blue-700">{memberCount ?? '—'}</p>
              <p className="mt-1 text-sm font-semibold text-slate-500">Registered Members</p>
            </div>
            <div className="rounded-2xl border border-white bg-white/80 p-4 shadow-sm">
              <p className="text-3xl font-extrabold text-emerald-600">{photos.length}</p>
              <p className="mt-1 text-sm font-semibold text-slate-500">Recent Photos</p>
            </div>
            <div className="col-span-2 rounded-2xl border border-white bg-white/80 p-4 shadow-sm sm:col-span-1">
              <p className="text-3xl font-extrabold text-violet-600">24/7</p>
              <p className="mt-1 text-sm font-semibold text-slate-500">Community Access</p>
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-6 py-5"><h2 className="text-xl font-bold text-slate-800">Latest Memories</h2></div>
          {photos.length > 0 ? (
            <Link to="/gallery" className="grid grid-cols-3 gap-2 p-3">
              {photos.map((photo) => (
                <img key={photo.id} src={photo.url} alt={photo.title || 'GAUWSA memory'} className="h-28 w-full rounded-xl object-cover shadow-sm" />
              ))}
            </Link>
          ) : (
            <div className="m-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
              <p className="text-3xl">📷</p>
              <p className="mt-2 text-sm text-slate-500">Memories will appear here.</p>
              <Link to="/gallery" className="mt-3 inline-block font-bold text-blue-600">Visit gallery →</Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}