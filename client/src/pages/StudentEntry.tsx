import { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AuthContext } from '../context/AuthContext';
import ThemeToggle from '../components/ThemeToggle';
import gauwsaLogo from '../assets/gauwsaLogo.png';

export default function StudentEntry() {
  const auth = useContext(AuthContext);
  if (!auth) {
    throw new Error('StudentEntry must be used within AuthProvider');
  }
  const { enterPortal } = auth;

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    const cleanedUsername = username.trim().replace(/^@+/, '').replace(/\s+/g, '_');

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }

    if (!/^[a-zA-Z0-9_.-]{2,50}$/.test(cleanedUsername)) {
      setError('Username must be 2-50 characters using letters, numbers, ".", "_", or "-".');
      return;
    }

    setLoading(true);
    try {
      await enterPortal(trimmedName, cleanedUsername);
      toast.success(`Welcome, ${trimmedName}!`);
      navigate('/dashboard', { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to enter dashboard. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-gray-100 p-4">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <form
        onSubmit={handleSubmit}
        autoComplete="off"
        className="bg-white p-8 rounded-2xl shadow-md w-full max-w-md border border-blue-100"
      >
        <div className="flex flex-col items-center mb-6">
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white p-1 shadow-sm ring-1 ring-blue-100 mb-3">
            <img
              src={gauwsaLogo}
              alt="GAUWSA logo"
              className="h-full w-full rounded-full object-contain"
            />
          </span>
          <h2 className="text-2xl font-bold text-center text-gray-800">Welcome to GAUWSA</h2>
          <p className="text-sm text-gray-500 text-center mt-1">
            Enter your full name and username to continue to the dashboard.
          </p>
        </div>

        {error && (
          <div className="bg-red-100 text-red-700 p-2.5 rounded-lg mb-4 text-sm">{error}</div>
        )}

        <div className="mb-4">
          <label htmlFor="student-full-name" className="block text-gray-700 text-sm font-bold mb-2">
            Full Name
          </label>
          <input
            id="student-full-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Amina Hassan"
            className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            maxLength={100}
            required
          />
        </div>

        <div className="mb-6">
          <label htmlFor="student-username" className="block text-gray-700 text-sm font-bold mb-2">
            Username
          </label>
          <input
            id="student-username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="e.g. amina_h"
            className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            maxLength={50}
            required
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 text-white font-bold py-2.5 px-4 rounded-lg hover:bg-blue-700 transition disabled:opacity-60"
        >
          {loading ? 'Entering...' : 'Go to Dashboard'}
        </button>
      </form>
    </div>
  );
}
