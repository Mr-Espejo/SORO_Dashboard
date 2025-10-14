
"use client";

import Link from 'next/link';
import * as React from 'react';
import { Logo } from '@/components/shared/Logo';
import { Button } from '@/components/ui/button';
import { MessageSquare, Menu, X } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetClose
} from "@/components/ui/sheet";
import { cn } from '@/lib/utils';

const navItems = [
  { href: "/#features", label: "Características" },
  { href: "/#contact", label: "Contacto" },
];

export function PublicHeader() {
  const [isOpen, setIsOpen] = React.useState(false);

  return (
    <header className="py-4 px-4 md:px-6 bg-background/80 backdrop-blur-sm sticky top-0 z-50 border-b">
      <div className="container mx-auto flex items-center justify-between">
        <Link href="/" aria-label="Volver a la página principal">
          <Logo className="h-8 w-auto text-foreground" />
        </Link>
        
        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center space-x-2">
          {navItems.map((item) => (
            <Button key={item.href} variant="ghost" asChild>
              <Link href={item.href}>{item.label}</Link>
            </Button>
          ))}
          <Button asChild>
            <Link href="/login">
              <MessageSquare className="mr-2 h-4 w-4" />
              Acceso Clínica
            </Link>
          </Button>
        </nav>

        {/* Mobile Navigation */}
        <div className="md:hidden">
          <Sheet open={isOpen} onOpenChange={setIsOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="h-6 w-6" />
                <span className="sr-only">Abrir menú</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[280px]">
              <SheetHeader className="border-b pb-4 text-left">
                 <Link href="/" onClick={() => setIsOpen(false)}>
                  <Logo className="h-8 w-auto text-foreground" />
                </Link>
                <SheetTitle className="sr-only">Menú Principal</SheetTitle>
                <SheetDescription className="sr-only">
                  Navegación principal del sitio para acceder a las diferentes secciones y al login de la clínica.
                </SheetDescription>
              </SheetHeader>
              <nav className="flex flex-col space-y-4 py-6">
                {navItems.map((item) => (
                  <SheetClose key={item.href} asChild>
                     <Link href={item.href} className="text-lg font-medium text-foreground/80 hover:text-primary transition-colors">
                      {item.label}
                    </Link>
                  </SheetClose>
                ))}
                 <Separator />
                 <SheetClose asChild>
                    <Button asChild className="w-full">
                      <Link href="/login">
                        <MessageSquare className="mr-2 h-4 w-4" />
                        Acceso Clínica
                      </Link>
                    </Button>
                 </SheetClose>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}

function Separator() {
    return <div className="h-px w-full bg-border my-2" />;
}
