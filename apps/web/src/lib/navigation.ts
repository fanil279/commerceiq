import type { LucideIcon } from 'lucide-react';
import {
    Boxes,
    ClipboardList,
    FileBarChart,
    LayoutDashboard,
    PackageSearch,
    ShieldAlert,
    ShoppingCart,
    Store,
    Truck,
    Upload,
} from 'lucide-react';

export type NavItem = {
    href: string;
    label: string;
    description: string;
    icon: LucideIcon;
};

export const NAV_ITEMS: NavItem[] = [
    {
        href: '/',
        label: 'Workspace',
        description: 'Dataset status and workspace entry',
        icon: LayoutDashboard,
    },
    {
        href: '/import',
        label: 'Import',
        description: 'Load and review Olist CSV files',
        icon: Upload,
    },
    {
        href: '/dashboard',
        label: 'Dashboard',
        description: 'Operational KPI overview',
        icon: FileBarChart,
    },
    {
        href: '/orders',
        label: 'Orders',
        description: 'Order volume, status and value',
        icon: ShoppingCart,
    },
    {
        href: '/delivery',
        label: 'Delivery',
        description: 'Delivery duration and lateness',
        icon: Truck,
    },
    {
        href: '/sellers',
        label: 'Sellers',
        description: 'Seller performance comparisons',
        icon: Store,
    },
    {
        href: '/categories',
        label: 'Categories',
        description: 'Product-category summaries',
        icon: Boxes,
    },
    {
        href: '/reviews',
        label: 'Reviews',
        description: 'Customer review analysis',
        icon: ClipboardList,
    },
    {
        href: '/reports',
        label: 'Reports',
        description: 'Decision-support summaries',
        icon: PackageSearch,
    },
    {
        href: '/exceptions',
        label: 'Exceptions',
        description: 'Data-quality records that affect KPI interpretation',
        icon: ShieldAlert,
    },
];

export function getNavItem(pathname: string): NavItem {
    return NAV_ITEMS.find((item) => item.href === pathname) ?? NAV_ITEMS[0];
}
