'use client';

import { useState, type ReactNode } from 'react';
import { AppHeader } from '@/components/layout/app-header';
import { SidebarNav } from '@/components/layout/sidebar-nav';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useSidebarState } from '@/hooks/use-sidebar-state';
import { cn } from '@/lib/utils';

type AppShellProps = {
    children: ReactNode;
};

export function AppShell({ children }: AppShellProps) {
    const { collapsed, toggleCollapsed } = useSidebarState();
    const [mobileOpen, setMobileOpen] = useState(false);

    return (
        <TooltipProvider>
            <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2"
            >
                Skip to content
            </a>
            <div className="flex min-h-screen bg-background">
                <aside
                    className={cn(
                        'sticky top-0 hidden h-screen shrink-0 border-r border-sidebar-border lg:block',
                        collapsed ? 'w-[4.5rem]' : 'w-60',
                    )}
                >
                    <SidebarNav collapsed={collapsed} onToggle={toggleCollapsed} />
                </aside>
                <div className="flex min-w-0 flex-1 flex-col">
                    <AppHeader onOpenMobileNav={() => setMobileOpen(true)} />
                    <main id="main-content" className="flex-1 px-4 py-5 lg:px-6">
                        {children}
                    </main>
                </div>
            </div>
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetContent side="left" className="w-72 bg-sidebar p-0 text-sidebar-foreground">
                    <SheetHeader className="sr-only">
                        <SheetTitle>Navigation</SheetTitle>
                    </SheetHeader>
                    <SidebarNav
                        collapsed={false}
                        onToggle={() => setMobileOpen(false)}
                        onNavigate={() => setMobileOpen(false)}
                        showToggle={false}
                    />
                </SheetContent>
            </Sheet>
        </TooltipProvider>
    );
}
