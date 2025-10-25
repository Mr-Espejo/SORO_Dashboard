
"use client";

import type { ReactNode } from 'react';
import * as React from 'react';
import Link from 'next/link';
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarTrigger,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarFooter,
  SidebarInset,
} from '@/components/ui/sidebar';
import { Logo } from '@/components/shared/Logo';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  MessageSquare,
  HeartPulse,
  Settings,
  LogOut,
  Bot,
  Loader2,
  FileText,
  Sparkles,
  ClipboardList,
} from 'lucide-react';
import { DashboardNavLink } from './DashboardNavLink';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';

interface DashboardLayoutProps {
  children: ReactNode;
}

const navItems = [
  { href: "/dashboard", label: "Panel Principal", icon: <LayoutDashboard />, tooltip: "Panel Principal" },
  { href: "/dashboard/appointments", label: "Citas", icon: <CalendarDays />, tooltip: "Citas" },
  { href: "/dashboard/patients", label: "Pacientes", icon: <Users />, tooltip: "Pacientes" },
  { href: "/dashboard/tracking", label: "Seguimiento", icon: <ClipboardList />, tooltip: "Seguimiento de Pacientes" },
  { href: "/dashboard/pending", label: "Pendientes", icon: <MessageSquare />, tooltip: "Conversaciones Pendientes" },
  { href: "/dashboard/chatbot", label: "Whatsapp IA", icon: <Bot />, tooltip: "Whatsapp IA" },
  { href: "/dashboard/faq", label: "Plantillas", icon: <FileText />, tooltip: "Plantillas de Mensajes" },
];

const settingsNavItems = [
   { href: "/dashboard/settings/automations", label: "Automatizaciones", icon: <Sparkles />, tooltip: "Automatizaciones" },
   { href: "/dashboard/settings", label: "Configuración", icon: <Settings />, tooltip: "Configuración" },
];

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const pathname = usePathname();
  const { user, loading, logout } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <Loader2 className="h-16 w-16 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return null; // o una pantalla de carga específica mientras redirige
  }
  
  const currentTopLevelNav = navItems.find(item => 
    item.href === '/dashboard' ? pathname === item.href : pathname.startsWith(item.href)
  );
  const currentSettingsNav = settingsNavItems.find(item => pathname.startsWith(item.href));
  const pageTitle = currentSettingsNav?.label || currentTopLevelNav?.label || 'Panel Principal';


  return (
    <SidebarProvider defaultOpen>
      <div className="flex min-h-screen">
        <Sidebar variant="sidebar" collapsible="icon" className="border-r">
          <SidebarHeader className="p-4 flex items-center justify-between">
            <Link href="/dashboard" className="block group-data-[collapsible=icon]:hidden">
              <Logo className="h-8 w-auto text-primary" />
            </Link>
            <Link href="/dashboard" className="hidden group-data-[collapsible=icon]:block">
               <MessageSquare className="h-7 w-7 text-primary" />
            </Link>
          </SidebarHeader>

          <SidebarContent className="flex-grow p-2">
            <SidebarMenu>
              {navItems.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <DashboardNavLink 
                    href={item.href} 
                    icon={item.icon}
                    tooltip={item.label}
                    isActive={pathname.startsWith(item.href)}
                  >
                    {item.label}
                  </DashboardNavLink>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarContent>

          <SidebarFooter className="p-2 border-t">
             <SidebarMenu>
                {settingsNavItems.map((item) => (
                    <SidebarMenuItem key={item.href}>
                    <DashboardNavLink 
                        href={item.href} 
                        icon={item.icon}
                        tooltip={item.label}
                        isActive={pathname.startsWith(item.href)}
                    >
                        {item.label}
                    </DashboardNavLink>
                    </SidebarMenuItem>
                ))}
            </SidebarMenu>
            <div className="flex items-center justify-between group-data-[collapsible=icon]:justify-center p-2 mt-2 border-t">
              <div className="flex items-center space-x-2 group-data-[collapsible=icon]:hidden">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={user?.photoURL || "https://placehold.co/40x40.png"} alt="User Avatar" data-ai-hint="user avatar" />
                  <AvatarFallback>{user?.displayName?.substring(0,2).toUpperCase() || user?.email?.substring(0,2).toUpperCase() || 'U'}</AvatarFallback>
                </Avatar>
                <div>
                  <p className="text-sm font-medium truncate max-w-[120px]">{user?.displayName || 'Usuario'}</p>
                  <p className="text-xs text-muted-foreground truncate max-w-[120px]">{user?.email || 'No email'}</p>
                </div>
              </div>
              <Button variant="ghost" size="icon" onClick={logout} aria-label="Cerrar Sesión">
                <LogOut className="h-5 w-5" />
              </Button>
            </div>
          </SidebarFooter>
        </Sidebar>

        <SidebarInset className="flex-1 flex flex-col">
          <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-sm border-b p-4 flex items-center justify-between">
            <div className="flex items-center">
              <SidebarTrigger className="md:hidden mr-2" />
              <h1 className="text-xl font-semibold font-headline">
                {pageTitle}
              </h1>
            </div>
            <div>
              {/* Placeholder for user menu or notifications */}
            </div>
          </header>
          <main className="flex-1 p-4 md:p-6 overflow-y-auto">
            {children}
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}

    