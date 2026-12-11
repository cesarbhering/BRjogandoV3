// True once the page has hydrated (plugins/hydrated.client.js), false on the server and during the
// browser's first render. For values the server can't know or doesn't have yet when it renders a
// part of the page (the visitor's time zone; the header, rendered before the home page loads its
// lists): use the server's value until hydrated, so both renders agree, then the real one.
export const useHydrated = () => useState("hydrated", () => false);
