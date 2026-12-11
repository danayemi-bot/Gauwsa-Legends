import { useState, useEffect, useContext, useCallback } from 'react';
import {
  collection,
  query,
  where,
  limit,
  getDocs,
  addDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  type Timestamp,
} from 'firebase/firestore';
import toast from 'react-hot-toast';
import { AuthContext } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

interface Media {
  id: string;
  url: string;
  title: string | null;
  type: string;
  createdAtMs: number;
  user: { username: string; name: string };
}

export default function Gallery() {
  const { user } = useContext(AuthContext)!;
  const isAdmin = user?.role === 'ADMIN';
  const [media, setMedia] = useState<Media[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [imageUrl, setImageUrl] = useState('');
  const [title, setTitle] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadMedia = useCallback(async (): Promise<Media[]> => {
    const q = query(
      collection(db, 'media'),
      where('visibility', '==', 'community'),
      limit(50),
    );
    let snap;
    try {
      snap = await getDocs(q);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'media');
    }

    return snap.docs
      .map((d) => {
        const data = d.data();
        const ts = data.createdAt as Timestamp | undefined;
        return {
          id: d.id,
          url: String(data.url || ''),
          title: typeof data.title === 'string' ? data.title : null,
          type: String(data.type || 'IMAGE'),
          createdAtMs: ts?.toMillis ? ts.toMillis() : 0,
          user: {
            username: String(data.username || 'admin'),
            name: String(data.authorName || 'Admin'),
          },
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, []);

  useEffect(() => {
    let active = true;
    void loadMedia().then((items) => {
      if (!active) return;
      setMedia(items);
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [loadMedia]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const trimmedUrl = imageUrl.trim();
    if (trimmedUrl.length < 5 || !/^https?:\/\//i.test(trimmedUrl)) {
      toast.error('Please enter a valid http/https image URL.');
      return;
    }

    setIsUploading(true);
    try {
      const trimmedTitle = title.trim().slice(0, 120);
      await addDoc(collection(db, 'media'), {
        url: trimmedUrl.slice(0, 1000),
        ...(trimmedTitle ? { title: trimmedTitle } : {}),
        type: 'IMAGE',
        userId: user.id,
        username: user.username.slice(0, 50),
        authorName: user.name.slice(0, 100),
        visibility: 'community',
        createdAt: serverTimestamp(),
      });

      setImageUrl('');
      setTitle('');
      toast.success('Photo added to gallery!');
      setMedia(await loadMedia());
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'media');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteDoc(doc(db, 'media', id));
      setMedia((currentMedia) => currentMedia.filter((item) => item.id !== id));
      toast.success('Photo deleted.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `media/${id}`);
    } finally {
      setDeletingId(null);
    }
  };

  if (isLoading) {
    return <div className="text-gray-500">Loading gallery...</div>;
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Association Gallery</h1>
      </div>

      {isAdmin && (
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 mb-8">
          <h2 className="text-lg font-bold mb-4">Add a photo (Free Image URL)</h2>
          <form onSubmit={handleUpload} className="flex flex-col md:flex-row gap-4 items-end">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">Photo Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Annual Meetup 2026"
                className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">Image URL</label>
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            <button
              type="submit"
              disabled={isUploading}
              className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 transition disabled:opacity-50"
            >
              {isUploading ? 'Adding...' : 'Add Photo'}
            </button>
          </form>
        </div>
      )}

      {media.length === 0 ? (
        <p className="text-gray-500">No photos have been uploaded yet.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {media.map((item) => (
            <div key={item.id} className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
              <div className="w-full h-64 bg-gray-100 flex items-center justify-center">
                <img
                  src={item.url}
                  alt={item.title || 'Gallery image'}
                  loading="lazy"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="p-4">
                <h3 className="font-bold text-gray-800">{item.title || 'Untitled'}</h3>
                <p className="text-sm text-gray-500">Uploaded by @{item.user.username}</p>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(item.id)}
                    disabled={deletingId === item.id}
                    className="mt-3 bg-red-50 text-red-700 px-3 py-1.5 rounded border border-red-200 text-sm font-medium hover:bg-red-100 transition disabled:opacity-50"
                  >
                    {deletingId === item.id ? 'Deleting...' : 'Delete Photo'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}