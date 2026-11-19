import { countries } from "@/data/countries-states";
import type { ShopAddress } from "@/types/catalog";

export const EMPTY_ADDRESS: ShopAddress = {
  line1: "",
  line2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "United States",
  countryCode: "US",
};

export const countryCodeFor = (name: string) =>
  countries.find((c) => c.name === name)?.code ?? "";

/** Enough of an address to calculate tax for and ship to. */
export const isAddressComplete = (a: ShopAddress) =>
  Boolean(a.line1.trim() && a.city.trim() && a.postalCode.trim() && a.countryCode);
