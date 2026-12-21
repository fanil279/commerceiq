'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { APP_NAME } from '@commerceiq/shared';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { NAV_ITEMS } from '@/lib/navigation';
import { cn } from '@/lib/utils';

type SidebarNavProps = {
    collapsed: boolean;
    onToggle: () => void;
    onNavigate?: () => void;
    showToggle?: boolean;
};

export function SidebarNav({
    collapsed,
    onToggle,
    onNavigate,
    showToggle = true,
}: SidebarNavProps) {
    const pathname = usePathname();

    return (
        <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
            <div
                className={cn(
                    'flex h-14 items-center border-b border-sidebar-border px-3',
                    collapsed ? 'justify-center' : 'justify-between',
                )}
            >
                {collapsed ? null : (
                    <Link
                        href="/"
                        className="truncate text-sm font-semibold tracking-wide text-sidebar-accent-foreground"
                    >
                        {APP_NAME}
                    </Link>
                )}
                {showToggle ? (
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                        onClick={onToggle}
                        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                    >
                        {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
                    </Button>
                ) : null}
            </div>
            <nav className="flex-1 space-y-1 p-2" aria-label="Primary">
                {NAV_ITEMS.map((item) => {
                    const active = pathname === item.href;
                    const Icon = item.icon;
                    const link = (
                        <Link
                            href={item.href}
                            onClick={onNavigate}
                            aria-current={active ? 'page' : undefined}
                            className={cn(
                                'flex items-center gap-3 rounded-md px-2.5 py-2 text-sm transition-colors',
                                active
                                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                                    : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                                collapsed && 'justify-center px-2',
                            )}
                        >
                            <Icon className="size-4 shrink-0" aria-hidden="true" />
                            {!collapsed ? (
                                <span>{item.label}</span>
                            ) : (
                                <span className="sr-only">{item.label}</span>
                            )}
                        </Link>
                    );

                    if (!collapsed) {
                        return <div key={item.href}>{link}</div>;
                    }

                    return (
                        <Tooltip key={item.href}>
                            <TooltipTrigger delay={200} render={link} aria-label={item.label} />
                            <TooltipContent side="right">{item.label}</TooltipContent>
                        </Tooltip>
                    );
                })}
            </nav>
        </div>
    );
}
