"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { SidebarMenuButton, type SidebarMenuButtonProps } from '@/components/ui/sidebar';

interface DashboardNavLinkProps extends SidebarMenuButtonProps {
  href: string;
  children: ReactNode;
  icon?: ReactNode;
  exact?: boolean;
}

export function DashboardNavLink({ href, children, icon, exact = false, tooltip, ...props }: DashboardNavLinkProps) {
  const pathname = usePathname();
  const isActive = exact ? pathname === href : pathname.startsWith(href);

  return (
    <SidebarMenuButton
      asChild
      isActive={isActive}
      tooltip={tooltip}
      {...props}
      className={cn(props.className)}
    >
      <Link href={href}>
        {icon && <span className="mr-2 [&>svg]:size-5">{icon}</span>}
        <span className="truncate">{children}</span>
      </Link>
    </SidebarMenuButton>
  );
}
