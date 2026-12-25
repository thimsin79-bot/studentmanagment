'use client';

import { useEffect } from 'react';
import { initSchoolApp } from '@/lib/schoolApp';

// The app renders its own markup into #nav and #app after the page mounts,
// so this page only provides the two containers.
export default function Page() {
  useEffect(() => {
    initSchoolApp();
  }, []);

  return (
    <>
      <nav id="nav" />
      <main id="app" />
    </>
  );
}
