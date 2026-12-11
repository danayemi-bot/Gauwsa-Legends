import { createContext, useState, useEffect, type ReactNode } from 'react';
import { doc, getDoc, setDoc, updateDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

export interface User {
  id: string;
  name: string;
  username: string;
  role: 'STUDENT' | 'ADMIN';
}

interface AuthContextType {
  user: User | null;
  enterPortal: (name: string, username: string) => Promise<User>;
  clearStudent: () => void;
  isLoading: boolean;
}

const STORAGE_KEY = 'gauwsa_student_profile';

function generateStudentId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `stu_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `stu_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

function saveStoredStudent(profile: User) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota issues and keep in memory
  }
}

function readStoredStudent(): User | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<User>;
    if (
      typeof parsed.id === 'string' &&
      /^[a-zA-Z0-9_-]{1,128}$/.test(parsed.id) &&
      typeof parsed.name === 'string' &&
      parsed.name.trim().length >= 1 &&
      typeof parsed.username === 'string' &&
      parsed.username.trim().length >= 1
    ) {
      return {
        id: parsed.id,
        name: parsed.name.trim().slice(0, 100),
        username: parsed.username.trim().slice(0, 50),
        role: parsed.role === 'ADMIN' ? 'ADMIN' : 'STUDENT',
      };
    }
  } catch {
    return null;
  }
  return null;
}

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => readStoredStudent());
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId) return;

    const userRef = doc(db, 'users', userId);
    const unsubscribe = onSnapshot(
      userRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        const remoteRole: 'STUDENT' | 'ADMIN' = data.role === 'ADMIN' ? 'ADMIN' : 'STUDENT';
        const remoteName = typeof data.name === 'string' && data.name.trim() ? data.name.trim() : null;
        const remoteUsername =
          typeof data.username === 'string' && data.username.trim() ? data.username.trim() : null;

        setUser((prev) => {
          if (!prev || prev.id !== userId) return prev;
          const nextName = remoteName ?? prev.name;
          const nextUsername = remoteUsername ?? prev.username;
          if (
            prev.role === remoteRole &&
            prev.name === nextName &&
            prev.username === nextUsername
          ) {
            return prev;
          }
          const updated: User = {
            ...prev,
            name: nextName,
            username: nextUsername,
            role: remoteRole,
          };
          saveStoredStudent(updated);
          return updated;
        });
      },
      (error) => {
        console.error('Failed to sync user role from Firestore:', error);
      },
    );

    return unsubscribe;
  }, [userId]);

  const enterPortal = async (name: string, username: string): Promise<User> => {
    const existing = readStoredStudent();
    const id = existing?.id || generateStudentId();
    const cleanName = name.trim().slice(0, 100);
    const cleanUsername = username.trim().replace(/^@+/, '').replace(/\s+/g, '_').slice(0, 50);

    const userPath = `users/${id}`;
    const userRef = doc(db, 'users', id);

    let snap;
    try {
      snap = await getDoc(userRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, userPath);
    }

    let role: 'STUDENT' | 'ADMIN' = 'STUDENT';

    if (!snap.exists()) {
      try {
        await setDoc(userRef, {
          uid: id,
          name: cleanName,
          username: cleanUsername,
          role: 'STUDENT',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, userPath);
      }
    } else {
      const data = snap.data();
      role = data.role === 'ADMIN' ? 'ADMIN' : 'STUDENT';
      try {
        await updateDoc(userRef, {
          name: cleanName,
          username: cleanUsername,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    }

    const profile: User = {
      id,
      name: cleanName,
      username: cleanUsername,
      role,
    };

    saveStoredStudent(profile);
    setUser(profile);
    return profile;
  };

  const clearStudent = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        enterPortal,
        clearStudent,
        isLoading: false,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
