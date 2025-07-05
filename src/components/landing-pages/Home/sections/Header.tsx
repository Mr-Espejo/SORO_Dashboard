"use client";

import React, { useState, useEffect } from 'react';
import { Menu, X, MessageSquare } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const Header: React.FC = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleLogoClick = () => {
    navigate('/');
    setIsMenuOpen(false);
  };

  const handleContactClick = () => {
    navigate('/vsl');
    setIsMenuOpen(false);
  };

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
    setIsMenuOpen(false);
  };

  return (
    <header 
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled ? 'bg-white shadow-md py-2' : 'bg-transparent py-4'
      }`}
    >
      <div className="container mx-auto px-4 flex justify-between items-center">
        <button onClick={handleLogoClick} className="flex items-center">
          <MessageSquare className="h-8 w-8 text-teal-500 mr-2" />
          <span className="text-2xl font-bold bg-gradient-to-r from-teal-500 to-cyan-600 bg-clip-text text-transparent">
            SORO<span className="text-xs align-top">™</span>
          </span>
        </button>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex space-x-8">
          {[
            { name: 'Beneficios', id: 'beneficios' },
            { name: 'Características', id: 'características' },
            { name: 'Implementación', id: 'implementación' },
            { name: 'Precios', id: 'precios' },
            { name: 'Testimonios', id: 'testimonios' }
          ].map((item) => (
            <button 
              key={item.name} 
              onClick={() => scrollToSection(item.id)}
              className={`transition-colors font-medium ${
                isScrolled ? 'text-gray-700 hover:text-teal-500' : 'text-gray-700 hover:text-teal-500'
              }`}
            >
              {item.name}
            </button>
          ))}
          <button 
            onClick={handleContactClick}
            className="bg-teal-500 hover:bg-teal-600 text-white px-4 py-2 rounded-md transition-colors"
          >
            Ver Demo
          </button>
        </nav>

        {/* Mobile Navigation Toggle */}
        <button 
          className={`md:hidden ${isScrolled ? 'text-gray-700' : 'text-gray-700'}`}
          onClick={() => setIsMenuOpen(!isMenuOpen)}
        >
          {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Mobile Navigation Menu */}
      {isMenuOpen && (
        <div className="md:hidden bg-white shadow-lg absolute top-full left-0 right-0 py-4 px-4">
          <nav className="flex flex-col space-y-4">
            {[
              { name: 'Beneficios', id: 'beneficios' },
              { name: 'Características', id: 'características' },
              { name: 'Implementación', id: 'implementación' },
              { name: 'Precios', id: 'precios' },
              { name: 'Testimonios', id: 'testimonios' }
            ].map((item) => (
              <button 
                key={item.name} 
                onClick={() => scrollToSection(item.id)}
                className="text-gray-700 hover:text-teal-500 transition-colors font-medium py-2 text-left"
              >
                {item.name}
              </button>
            ))}
            <button 
              onClick={handleContactClick}
              className="bg-teal-500 hover:bg-teal-600 text-white px-4 py-2 rounded-md transition-colors"
            >
              Ver Demo
            </button>
          </nav>
        </div>
      )}
    </header>
  );
};