
"use client";

import React, { useEffect } from 'react';

export function CalendlyWidget() {
  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://assets.calendly.com/assets/external/widget.js';
    script.async = true;
    
    // Evita duplicar el script si el componente se vuelve a renderizar
    if (!document.querySelector(`script[src="${script.src}"]`)) {
      document.body.appendChild(script);
    }

    return () => {
      // Opcional: limpiar el script si el componente se desmonta
      const existingScript = document.querySelector(`script[src="${script.src}"]`);
      if (existingScript) {
        // No lo removemos para que no parpadee si se navega de vuelta,
        // pero puedes activarlo si prefieres una limpieza estricta.
        // document.body.removeChild(existingScript);
      }
    };
  }, []);

  return (
    <div 
      className="calendly-inline-widget" 
      data-url="https://calendly.com/sistemaparaodontologos/30min?primary_color=2dd2b7" 
      style={{ minWidth: '320px', height: '700px' }}
    ></div>
  );
}
