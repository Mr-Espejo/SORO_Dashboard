"use client";

import type { ReactNode } from 'react';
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
  HelpCircle,
  HeartPulse,
  Settings,
  LogOut,
  Bot
} from 'lucide-react';
import { DashboardNavLink } from './DashboardNavLink';
import { usePathname } from 'next/navigation';

interface DashboardLayoutProps {
  children: ReactNode;
}

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: <LayoutDashboard />, tooltip: "Dashboard" },
  { href: "/dashboard/appointments", label: "Appointments", icon: <CalendarDays />, tooltip: "Appointments" },
  { href: "/dashboard/patients", label: "Patients", icon: <Users />, tooltip: "Patients" },
  { href: "/dashboard/chatbot", label: "Chatbot", icon: <Bot />, tooltip: "Chatbot" },
  { href: "/dashboard/faq", label: "FAQ Handler", icon: <HelpCircle />, tooltip: "FAQ" },
  { href: "/dashboard/post-treatment", label: "Post-Treatment", icon: <HeartPulse />, tooltip: "Post-Treatment Care" },
  { href: "/dashboard/settings", label: "Settings", icon: <Settings />, tooltip: "Settings" },
];

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const pathname = usePathname();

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

          <SidebarFooter className="p-4 border-t">
            <div className="flex items-center justify-between group-data-[collapsible=icon]:justify-center">
              <div className="flex items-center space-x-2 group-data-[collapsible=icon]:hidden">
                <Avatar className="h-8 w-8">
                  <AvatarImage src="https://placehold.co/40x40.png" alt="User Avatar" data-ai-hint="user avatar" />
                  <AvatarFallback>JD</AvatarFallback>
                </Avatar>
                <div>
                  <p className="text-sm font-medium">Dr. John Doe</p>
                  <p className="text-xs text-muted-foreground">Clinic Admin</p>
                </div>
              </div>
              <Button variant="ghost" size="icon" asChild>
                <Link href="/login" aria-label="Logout">
                  <LogOut className="h-5 w-5" />
                </Link>
              </Button>
            </div>
          </SidebarFooter>
        </Sidebar>

        <SidebarInset className="flex-1 flex flex-col">
          <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-sm border-b p-4 flex items-center justify-between">
            <SidebarTrigger className="md:hidden" />
            <h1 className="text-xl font-semibold font-headline">
              {navItems.find(item => pathname.startsWith(item.href))?.label || 'Dashboard'}
            </h1>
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
