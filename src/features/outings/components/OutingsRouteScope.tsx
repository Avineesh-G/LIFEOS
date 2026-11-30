import React from 'react';
import { OutingsProvider } from '../context/OutingsContext';

/** Route-scoped provider wrapper so Outings Firestore & IndexedDB listeners only run on /outings and /trips. */
export default function OutingsRouteScope({ children }: { children: React.ReactNode }) {
  return <OutingsProvider>{children}</OutingsProvider>;
}

