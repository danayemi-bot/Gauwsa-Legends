import { useEffect, useContext, useRef } from 'react';
import { collection, query, where, limit, onSnapshot } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { AuthContext } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

export default function NotificationListener() {
  const { user } = useContext(AuthContext)!;
  const initializedRef = useRef(false);
  const seenIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!user) {
      initializedRef.current = false;
      seenIdsRef.current.clear();
      return;
    }

    const q = query(
      collection(db, 'notifications'),
      where('visibility', '==', 'community'),
      limit(20),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (!initializedRef.current) {
          snapshot.docs.forEach((d) => seenIdsRef.current.add(d.id));
          initializedRef.current = true;
          return;
        }

        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added' && !seenIdsRef.current.has(change.doc.id)) {
            seenIdsRef.current.add(change.doc.id);
            const data = change.doc.data();
            const title = String(data.title || 'New Announcement');
            const message = String(data.message || '');

            toast.custom(
              (t) => (
                <div
                  className={`${t.visible ? 'animate-enter' : 'animate-leave'} max-w-md w-full bg-white shadow-lg rounded-lg pointer-events-auto flex ring-1 ring-black ring-opacity-5`}
                >
                  <div className="flex-1 w-0 p-4">
                    <div className="flex items-start">
                      <div className="ml-3 flex-1">
                        <p className="text-sm font-medium text-gray-900">🔔 {title}</p>
                        <p className="mt-1 text-sm text-gray-500">{message}</p>
                      </div>
                    </div>
                  </div>
                </div>
              ),
              { duration: 5000 },
            );
          }
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'notifications');
      },
    );

    return unsubscribe;
  }, [user]);

  return null;
}