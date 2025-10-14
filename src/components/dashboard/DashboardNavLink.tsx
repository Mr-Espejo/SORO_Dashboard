"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { SidebarMenuButton, type SidebarMenuButtonProps } from '@/components/ui/sidebar';
import { useSidebar } from '@/components/ui/sidebar'; // Import useSidebar

interface DashboardNavLinkProps extends SidebarMenuButtonProps {
  href: string;
  children: ReactNode;
  icon?: ReactNode;
  exact?: boolean;
}

export function DashboardNavLink({ href, children, icon, exact = false, tooltip, ...props }: DashboardNavLinkProps) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar(); // Get the function to close the mobile sidebar
  const isActive = exact ? pathname === href : pathname.startsWith(href);

  const handleClick = () => {
    setOpenMobile(false); // Close the sidebar on click
  };

  return (
    <SidebarMenuButton
      asChild
      isActive={isActive}
      tooltip={tooltip}
      {...props}
      className={cn(props.className)}
      onClick={handleClick} // Add onClick handler
    >
      <Link href={href}>
        {icon && <span className="mr-2 [&>svg]:size-5">{icon}</span>}
        <span className="truncate">{children}</span>
      </Link>
    </SidebarMenuButton>
  );
}
