import { useState, useEffect, useContext, useCallback } from 'react';
import {
  collection,
  query,
  where,
  limit,
  getDocs,
  addDoc,
  serverTimestamp,
  type Timestamp,
} from 'firebase/firestore';
import toast from 'react-hot-toast';
import { AuthContext } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

interface Notification {
  id: string;
  title: string;
  message: string;
  createdAtMs: number;
}

export default function Notifications() {
  const { user } = useContext(AuthContext)!;
  const isAdmin = user?.role === 'ADMIN';

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadNotifications = useCallback(async (): Promise<Notification[]> => {
    const q = query(
      collection(db, 'notifications'),
      where('visibility', '==', 'community'),
      limit(50),
    );
    let snap;
    try {
      snap = await getDocs(q);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    }

    return snap.docs
      .map((d) => {
        const data = d.data();
        const ts = data.createdAt as Timestamp | undefined;
        return {
          id: d.id,
          title: String(data.title || ''),
          message: String(data.message || ''),
          createdAtMs: ts?.toMillis ? ts.toMillis() : 0,
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, []);

  useEffect(() => {
    let active = true;
    void loadNotifications()
      .then((items) => {
        if (!active) return;
        setNotifications(items);
        setErrorMessage('');
      })
      .catch((error: unknown) => {
        if (!active) return;
        setErrorMessage(error instanceof Error ? error.message : 'Failed to load notifications');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadNotifications]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const trimmedTitle = title.trim().slice(0, 120);
    const trimmedMessage = message.trim().slice(0, 2000);
    if (!trimmedTitle || !trimmedMessage) return;

    try {
      await addDoc(collection(db, 'notifications'), {
        title: trimmedTitle,
        message: trimmedMessage,
        createdBy: user.id,
        visibility: 'community',
        createdAt: serverTimestamp(),
      });
      setTitle('');
      setMessage('');
      toast.success('Notification sent!');
      setNotifications(await loadNotifications());
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'notifications');
    }
  };

  if (isLoading) return <div className="text-gray-500">Loading notifications...</div>;

  return (
    <div>
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Notifications</h1>

      {errorMessage && (
        <div className="bg-red-100 border border-red-300 text-red-700 px-4 py-3 rounded mb-6">
          {errorMessage}
        </div>
      )}

      {isAdmin && (
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 mb-8">
          <h2 className="text-lg font-bold mb-4">Send a New Notification</h2>
          <form onSubmit={handleSend} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Urgent Meeting Tomorrow"
                className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Type the details here..."
                className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500 h-24 resize-none"
                required
              />
            </div>
            <button
              type="submit"
              className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 transition"
            >
              Send Notification
            </button>
          </form>
        </div>
      )}

      <div className="space-y-4">
        {notifications.length === 0 ? (
          <p className="text-gray-500">No notifications yet.</p>
        ) : (
          notifications.map((notif) => (
            <div
              key={notif.id}
              className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 border-l-4 border-l-blue-500"
            >
              <div className="flex justify-between items-start mb-2">
                <h3 className="text-xl font-bold text-gray-800">{notif.title}</h3>
                <span className="text-sm text-gray-500">
                  {notif.createdAtMs ? new Date(notif.createdAtMs).toLocaleDateString() : 'Just now'}
                </span>
              </div>
              <p className="text-gray-700 whitespace-pre-wrap">{notif.message}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}