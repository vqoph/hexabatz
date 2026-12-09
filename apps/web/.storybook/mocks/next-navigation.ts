/**
 * Storybook stubs for `next/navigation` hooks.
 * Aliased in `.storybook/main.ts` for App Chrome / Domain stories.
 *
 * Override per-story by wrapping the component or by extending this module
 * if you need a custom pathname / router behaviour.
 */

export function usePathname(): string {
  return '/';
}

export function useRouter() {
  return {
    push: (_href?: string) => undefined,
    replace: (_href?: string) => undefined,
    back: () => undefined,
    forward: () => undefined,
    refresh: () => undefined,
    prefetch: (_href?: string) => undefined,
  };
}

export function useParams<
  T extends Record<string, string | string[]> = Record<string, string>,
>(): T {
  return {} as T;
}

export function useSearchParams(): URLSearchParams {
  return new URLSearchParams();
}
