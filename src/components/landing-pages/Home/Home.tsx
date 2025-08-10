import React from 'react';
import { Header } from './sections/Header';
import { Hero } from './sections/Hero';
import { Benefits } from './sections/Benefits';
import { Timeline } from './sections/Timeline';
import { Features } from './sections/Features';
import { Pricing } from './sections/Pricing';
import { Testimonials } from './sections/Testimonials';
import { FAQ } from './sections/FAQ';
//Footer Verdadero import { Footer } from './sections/Footer';
import { PublicFooter } from '../../layout/PublicFooter';

const Home = () => {
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <Header />
      <main>
        <Hero />
        <section id="beneficios">
          <Benefits />
        </section>
        <section id="características">
          <Features />
        </section>
        <section id="implementación">
          <Timeline />
        </section>
        <section id="precios">
          <Pricing />
        </section>
        <section id="testimonios">
          <Testimonials />
        </section>
        <FAQ />
      {/* </main>
      <Footer /> */}
      </main> 
      <PublicFooter />
    </div>
  );
};

export default Home;