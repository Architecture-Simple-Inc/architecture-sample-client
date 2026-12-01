import {
  CountrySelect,
  StateSelect,
} from "@/components/Common/LocationSelects";
import type { ShopAddress } from "@/types/catalog";
import { countryCodeFor } from "@/lib/shopAddress";

// The site's own type (system sans, sentence case) — the bag used to be set in
// an uppercase monospace face of its own, unlike every other page.
export const fieldLabel = "block text-sm font-medium text-gray-700 mb-1";
export const fieldInput =
  "w-full h-10 rounded-md border border-gray-400 bg-white px-3 text-sm placeholder:text-gray-400 outline-none focus:border-black";

/** Address, apartment, city/country, state/zip — the cart mock-up's layout. */
export default function AddressFields({
  value,
  onChange,
  idPrefix,
}: {
  value: ShopAddress;
  onChange: (next: ShopAddress) => void;
  idPrefix: string;
}) {
  const set = (patch: Partial<ShopAddress>) => onChange({ ...value, ...patch });

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor={`${idPrefix}-line1`} className={fieldLabel}>
          Address
        </label>
        <input
          id={`${idPrefix}-line1`}
          autoComplete={`${idPrefix} address-line1`}
          placeholder="Start typing your address..."
          value={value.line1}
          onChange={(e) => set({ line1: e.target.value })}
          className={fieldInput}
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-line2`} className={fieldLabel}>
          Apartment, suite, unit, etc.
        </label>
        <input
          id={`${idPrefix}-line2`}
          autoComplete={`${idPrefix} address-line2`}
          placeholder="Apartment, suite, unit, floor, etc."
          value={value.line2 ?? ""}
          onChange={(e) => set({ line2: e.target.value })}
          className={fieldInput}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor={`${idPrefix}-city`} className={fieldLabel}>
            City
          </label>
          <input
            id={`${idPrefix}-city`}
            autoComplete={`${idPrefix} address-level2`}
            value={value.city}
            onChange={(e) => set({ city: e.target.value })}
            className={fieldInput}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-country`} className={fieldLabel}>
            Country
          </label>
          <div className="text-sm [&_button]:rounded-md [&_button]:border-gray-400 [&_button]:h-10">
            <CountrySelect
              id={`${idPrefix}-country`}
              value={value.country}
              onChange={(name) =>
                // A new country makes the old state meaningless.
                set({
                  country: name,
                  countryCode: countryCodeFor(name),
                  state: "",
                })
              }
            />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor={`${idPrefix}-state`} className={fieldLabel}>
            State / Province
          </label>
          <div className="text-sm [&_button]:rounded-md [&_button]:border-gray-400 [&_button]:h-10 [&_input]:rounded-md [&_input]:border-gray-400">
            <StateSelect
              id={`${idPrefix}-state`}
              country={value.country}
              value={value.state ?? ""}
              onChange={(state) => set({ state })}
              placeholder="Select state"
            />
          </div>
        </div>
        <div>
          <label htmlFor={`${idPrefix}-zip`} className={fieldLabel}>
            Zip / Postal code
          </label>
          <input
            id={`${idPrefix}-zip`}
            autoComplete={`${idPrefix} postal-code`}
            value={value.postalCode}
            onChange={(e) => set({ postalCode: e.target.value })}
            className={fieldInput}
          />
        </div>
      </div>
    </div>
  );
}
