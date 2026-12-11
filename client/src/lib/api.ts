import axios from "axios";

export const API_ORIGIN = (
  import.meta.env.VITE_API_URL ||
  (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000')
).replace(/\/$/, '');

export const getMediaUrl = (url: string) => url.startsWith('http') ? url : `${API_ORIGIN}${url}`;

export const api=axios.create({
    baseURL: `${API_ORIGIN}/api`,
    headers: {
        'Content-Type':'application/json',
    },
});