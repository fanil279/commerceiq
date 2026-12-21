'use client';

import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getNavItem } from '@/lib/navigation';

type AppHeaderProps = {
    onOpenMobileNav: () => void;
};

export function AppHeader({ onOpenMobileNav }: AppHeaderProps) {
    const pathname = usePathname();
    const item = getNavItem(pathname);

    return (
        <header className="flex h-14 items-center justify-between border-b border-border bg-surface px-4 lg:px-6">
            <div className="flex items-center gap-3">
                <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    className="lg:hidden"
                    onClick={onOpenMobileNav}
                    aria-label="Open navigation"
                >
                    <Menu />
                </Button>
                <div>
                    <p className="text-sm font-medium text-foreground">{item.label}</p>
                    <p className="hidden text-xs text-muted-foreground sm:block">
                        {item.description}
                    </p>
                </div>
            </div>
            <p className="text-xs text-muted-foreground">Operational analytics workspace</p>
        </header>
    );
}
