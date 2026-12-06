/// <reference types="vite/client" />

declare module "virtual:formats" {
  /** Showdown's Formats; `tera` says whether Terastallization is allowed. */
  const formats: { id: string; name: string; tera: boolean }[];
  export default formats;
}
