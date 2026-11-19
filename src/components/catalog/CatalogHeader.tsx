import type { ReactNode } from "react";
import { Filter, Search, X } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface Props {
  title: string;
  search: string;
  onSearch: (value: string) => void;
  searchPlaceholder: string;
  /** How many filters differ from the default; shown on the funnel. */
  activeFilterCount: number;
  onClear: () => void;
  /** The controls inside the filter popover. */
  children: ReactNode;
}

/**
 * Search on the left, the page title centred, the filter funnel and a clear
 * button on the right — the same arrangement as the other public listings.
 */
export default function CatalogHeader({
  title,
  search,
  onSearch,
  searchPlaceholder,
  activeFilterCount,
  onClear,
  children,
}: Props) {
  const canClear = activeFilterCount > 0 || search.length > 0;

  return (
    <div className="flex flex-wrap md:flex-nowrap items-center gap-3 md:gap-4 pb-3 border-b border-gray-300">
      <div className="flex items-center gap-2 flex-1 min-w-0 order-2 md:order-1">
        <div className="flex items-center gap-2 px-3 w-full border border-gray-400 rounded-lg bg-white shadow-sm">
          <Search className="text-gray-600 shrink-0" size={14} />
          <input
            type="text"
            placeholder={searchPlaceholder}
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            className="flex-1 min-w-0 outline-none py-2 bg-transparent text-gray-700 text-sm"
          />
        </div>
      </div>

      <h1 className="text-xl w-full md:w-1/3 md:shrink-0 flex justify-center text-center order-1 md:order-2">
        {title}
      </h1>

      <div className="flex justify-end items-center gap-2 w-auto md:w-1/3 md:flex-1 order-3">
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="Filters"
              title="Filters"
              className="relative cursor-pointer shrink-0 border border-gray-400 rounded-lg p-2 bg-white flex items-center hover:bg-gray-50"
            >
              <Filter size={16} />
              {activeFilterCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-black text-white text-[10px] font-bold flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-72 max-w-[calc(100vw-2rem)] bg-white border border-gray-300 p-4 space-y-3"
          >
            <h3 className="text-sm font-semibold">Filters</h3>
            {children}
          </PopoverContent>
        </Popover>
        <button
          type="button"
          aria-label="Clear search and filters"
          title="Clear search and filters"
          disabled={!canClear}
          onClick={onClear}
          className="shrink-0 border border-red-200 text-red-500 rounded-lg p-2 bg-white hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}

/** A labelled <select> for the filter popover. */
export function FilterSelect<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-gray-500">{label}</span>
      <select
        className="mt-1 w-full border border-gray-400 rounded-lg px-2 py-1.5 text-sm bg-white"
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
