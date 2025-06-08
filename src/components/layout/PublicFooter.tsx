import { Logo } from '@/components/shared/Logo';

export function PublicFooter() {
  return (
    <footer className="py-8 px-4 md:px-6 border-t mt-auto">
      <div className="container mx-auto text-center text-muted-foreground">
        <div className="flex justify-center mb-4">
          <Logo className="h-6 w-auto" />
        </div>
        <p className="text-sm">
          &copy; {new Date().getFullYear()} SORO™. Todos los derechos reservados.
        </p>
        <p className="text-xs mt-2">
          Revolucionando la Gestión de Clínicas Dentales.
        </p>
      </div>
    </footer>
  );
}
