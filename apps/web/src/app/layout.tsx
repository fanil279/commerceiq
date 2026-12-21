import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { APP_NAME, APP_TITLE } from '@commerceiq/shared';
import { AppShell } from '@/components/layout/app-shell';
import { QueryProvider } from '@/components/shared/query-provider';
import '@/styles/globals.css';

const geistSans = Geist({
    variable: '--font-geist-sans',
    subsets: ['latin'],
});

const geistMono = Geist_Mono({
    variable: '--font-geist-mono',
    subsets: ['latin'],
});

export const metadata: Metadata = {
    title: APP_NAME,
    description: APP_TITLE,
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html
            lang="en"
            className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
        >
            <body className="min-h-full">
                <QueryProvider>
                    <AppShell>{children}</AppShell>
                </QueryProvider>
            </body>
        </html>
    );
}
