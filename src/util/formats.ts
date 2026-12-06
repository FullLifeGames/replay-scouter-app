import formats from "virtual:formats";
import { SearchSelectedOption } from "@/types/searchSelectedOption";

// The list is built at build time by the formats plugin in vite.config.mjs
export const possibleFormats: SearchSelectedOption[] = formats.map((format) => {
  return {
    i: format.id,
    l: false,
    n: format.name,
  };
});

const teraById = new Map(formats.map((format) => [format.id, format.tera]));

/**
 * Whether Terastallization is allowed in the Format. A Format Showdown no longer lists counts by its
 * generation: Gen 9, except Champions.
 */
export const allowsTera = (id: string) =>
  teraById.get(id) ?? (id.startsWith("gen9") && !id.includes("champions"));
