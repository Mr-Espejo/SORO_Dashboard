import Link from 'next/link';
import { Logo } from '@/components/shared/Logo';
import { Button } from '@/components/ui/button';
import { MessageSquare } from 'lucide-react';

export function PublicHeader() {
  return (
    <header className="py-4 px-4 md:px-6 bg-background/80 backdrop-blur-sm sticky top-0 z-50 border-b">
      <div className="container mx-auto flex items-center justify-between">
        <Link href="/" aria-label="Volver a la página principal">
          <Logo className="h-8 w-auto text-foreground" />
        </Link>
        <nav className="flex items-center space-x-4">
          <Button variant="ghost" asChild>
            <Link href="/#features">Características</Link>
          </Button>
          <Button variant="ghost" asChild>
            <Link href="/#contact">Contacto</Link>
          </Button>
          <Button asChild>
            <Link href="/login">
              <MessageSquare className="mr-2 h-4 w-4" />
              Acceso Clínica
            </Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}
