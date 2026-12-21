import { APP_NAME, APP_TITLE } from '@commerceiq/shared';

export default function HomePage() {
    return (
        <main className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-center gap-4 px-6 py-16">
            <p className="text-sm uppercase tracking-wide text-zinc-500">Foundation ready</p>
            <h1 className="text-3xl font-semibold tracking-tight">{APP_NAME}</h1>
            <p className="text-base leading-7 text-zinc-600">{APP_TITLE}</p>
            <p className="text-sm leading-6 text-zinc-500">
                The frontend, API and shared package are initialised. Application features will be
                added in later stages.
            </p>
        </main>
    );
}
