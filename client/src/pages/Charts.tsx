import { useState, useEffect, useRef, useContext } from 'react';
import {
  collection,
  query,
  where,
  limit,
  onSnapshot,
  addDoc,
  serverTimestamp,
  type Timestamp,
} from 'firebase/firestore';
import { AuthContext } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

interface Message {
  id: string;
  content: string;
  createdAtMs: number;
  user: { username: string; name: string };
}

export default function Chat() {
  const { user } = useContext(AuthContext)!;
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'messages'),
      where('visibility', '==', 'community'),
      limit(100),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs
          .map((d) => {
            const data = d.data();
            const ts = data.createdAt as Timestamp | undefined;
            return {
              id: d.id,
              content: String(data.content || ''),
              createdAtMs: ts?.toMillis ? ts.toMillis() : Date.now(),
              user: {
                username: String(data.username || 'member'),
                name: String(data.authorName || 'Member'),
              },
            };
          })
          .sort((a, b) => a.createdAtMs - b.createdAtMs);
        setMessages(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'messages');
      },
    );

    return unsubscribe;
  }, [user]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newMessage.trim().slice(0, 2000);
    if (!trimmed || !user) return;

    setNewMessage('');
    try {
      await addDoc(collection(db, 'messages'), {
        content: trimmed,
        userId: user.id,
        username: user.username.slice(0, 50),
        authorName: user.name.slice(0, 100),
        visibility: 'community',
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'messages');
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Association Chat</h1>

      <div className="flex-1 bg-white rounded-t-lg shadow-sm border border-gray-200 overflow-y-auto p-4 flex flex-col gap-4">
        {messages.length === 0 ? (
          <p className="text-gray-500 text-center mt-10">No messages yet. Be the first to say hello!</p>
        ) : (
          messages.map((msg) => {
            const isMe = msg.user.username === user?.username;
            return (
              <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                <span className="text-xs text-gray-500 mb-1">
                  {isMe ? 'You' : `@${msg.user.username}`}
                </span>
                <div
                  className={`px-4 py-2 rounded-lg max-w-[70%] ${
                    isMe
                      ? 'bg-blue-600 text-white rounded-br-none'
                      : 'bg-gray-100 text-gray-800 rounded-bl-none'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      <form
        onSubmit={sendMessage}
        className="bg-white p-4 rounded-b-lg shadow-sm border border-t-0 border-gray-200 flex gap-4"
      >
        <input
          type="text"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          placeholder="Type your message..."
          className="flex-1 px-4 py-2 border rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="submit"
          className="bg-blue-600 text-white px-6 py-2 rounded-full hover:bg-blue-700 transition"
        >
          Send
        </button>
      </form>
    </div>
  );
}