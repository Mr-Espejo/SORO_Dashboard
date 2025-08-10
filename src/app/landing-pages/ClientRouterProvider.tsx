// src/app/landing-pages/ClientRouterProvider.tsx
"use client";

import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Home from '@/components/landing-pages/Home/Home';
import BookingPage from '../booking/page';
// import VSLPage from '@/components/landing-pages/One-VSL/VSLPage'; // Adjust the import path if needed

function App() {
  return (
    <Routes>
      {/* Add a route for the /landing-pages path */}
      <Route path="/landing-pages" element={<Home />} />
      <Route path="/booking" element={<BookingPage />} />
      {/* <Route path="/vsl" element={<VSLPage />} /> */}
      {/* You might also want a route for the root path if /landing-pages
          is not the only entry point for this router */}
      <Route path="/" element={<Home />} />
    </Routes>
  );
}

export default function ClientRouterProvider() {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  if (!isClient) {
    return null; // Don't render anything on the server
  }

  return (
    <Router>
      <App />
    </Router>
  );
}
