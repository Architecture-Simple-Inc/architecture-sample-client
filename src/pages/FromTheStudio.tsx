import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import CatalogHeader, {
  FilterSelect,
} from "@/components/catalog/CatalogHeader";
import StudioVideoCard from "@/components/catalog/StudioVideoCard";
import { useGetStudioVideosQuery } from "@/redux/api/catalogApi";
import type { StudioVideoCategory, VideoSort } from "@/types/catalog";

const TYPE_OPTIONS: { value: StudioVideoCategory | ""; label: string }[] = [
  { value: "", label: "All Types" },
  { value: "DRAWING_LESSON", label: "Drawing Lesson" },
  { value: "BLOG_POST", label: "Blog Post" },
  { value: "PROJECT_TIMELINE", label: "Project Timeline" },
];

// "order" is the studio's own running order, set in the Catalog.
const DATE_OPTIONS: { value: VideoSort; label: string }[] = [
  { value: "order", label: "Studio's Order" },
  { value: "newest", label: "Newest to Oldest" },
  { value: "oldest", label: "Oldest to Newest" },
];

const NAME_OPTIONS: { value: VideoSort; label: string }[] = [
  { value: "order", label: "Studio's Order" },
  { value: "name-asc", label: "A–Z" },
  { value: "name-desc", label: "Z–A" },
];

/** Three rows of three on a desktop. */
const PAGE_SIZE = 9;

export default function FromTheStudio() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<StudioVideoCategory | "">("");
  const [sort, setSort] = useState<VideoSort>("order");
  // The page lives in the address, so a link (from the home page, or one
  // shared) opens the same page and Back returns to it.
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const targetVideo = params.get("video");
  const [highlighted, setHighlighted] = useState<string | null>(null);

  const setPage = (next: number, replace = false) => {
    const p = new URLSearchParams(params);
    if (next > 1) p.set("page", String(next));
    else p.delete("page");
    p.delete("video");
    setParams(p, { replace });
  };

  const { data, isLoading, isError } = useGetStudioVideosQuery({
    category: category || undefined,
    sort,
  });

  const videos = useMemo(() => {
    const q = search.trim().toLowerCase();
    const all = data?.data ?? [];
    return q ? all.filter((v) => v.title.toLowerCase().includes(q)) : all;
  }, [data, search]);

  const pageCount = Math.max(1, Math.ceil(videos.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const shown = videos.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  // Arriving for one video (the home page links here with ?video=): open
  // the page it is on in the studio's order, bring its card into view and
  // mark it for a moment.
  useEffect(() => {
    if (!targetVideo || !data) return;
    const index = videos.findIndex((v) => v.id === targetVideo);
    if (index < 0) {
      setPage(1, true);
      return;
    }
    setPage(Math.floor(index / PAGE_SIZE) + 1, true);
    setHighlighted(targetVideo);
    // Only on arrival; setPage clears the parameter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetVideo, data]);

  // Once its page is showing, bring the card into view; the mark fades after
  // a few seconds.
  useEffect(() => {
    if (!highlighted) return;
    const scroll = setTimeout(
      () =>
        document
          .getElementById(`studio-video-${highlighted}`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" }),
      100,
    );
    const fade = setTimeout(() => setHighlighted(null), 4000);
    return () => {
      clearTimeout(scroll);
      clearTimeout(fade);
    };
  }, [highlighted]);

  // A new search or filter starts again from the first page.
  const resetTo = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    if (page > 1) setPage(1, true);
  };

  const isDateSort = sort === "newest" || sort === "oldest";
  const isNameSort = sort === "name-asc" || sort === "name-desc";
  const activeFilterCount = (category ? 1 : 0) + (sort !== "order" ? 1 : 0);

  return (
    <div className="w-full max-w-6xl mx-auto mt-2 md:px-0 px-4 pb-24">
      <CatalogHeader
        title="From the Studio"
        search={search}
        onSearch={resetTo(setSearch)}
        searchPlaceholder="Search videos..."
        activeFilterCount={activeFilterCount}
        onClear={() => {
          setSearch("");
          setCategory("");
          setSort("order");
          if (page > 1) setPage(1, true);
        }}
      >
        <FilterSelect
          label="Video Type"
          value={category}
          onChange={resetTo(setCategory)}
          options={TYPE_OPTIONS}
        />
        {/* Date and name are one sort between them; picking one resets the other. */}
        <FilterSelect
          label="Upload Date"
          value={isDateSort ? sort : "order"}
          onChange={resetTo(setSort)}
          options={DATE_OPTIONS}
        />
        <FilterSelect
          label="Video Name"
          value={isNameSort ? sort : "order"}
          onChange={resetTo(setSort)}
          options={NAME_OPTIONS}
        />
      </CatalogHeader>

      {isLoading ? (
        <div className="flex justify-center py-24">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-black" />
        </div>
      ) : isError ? (
        <p className="text-center text-sm text-gray-500 py-24">
          Videos could not be loaded. Please try again shortly.
        </p>
      ) : videos.length === 0 ? (
        <p className="text-center text-sm text-gray-500 py-24">
          {search || category
            ? "No videos match your search."
            : "New videos are coming soon."}
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-6">
            {shown.map((v) => (
              <StudioVideoCard key={v.id} video={v} highlighted={highlighted === v.id} />
            ))}
          </div>
          {pageCount > 1 && (
            <nav aria-label="Pages" className="flex items-center justify-center gap-1.5 pt-10">
              <button
                type="button"
                onClick={() => {
                  setPage(current - 1);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                disabled={current === 1}
                aria-label="Previous page"
                className="h-9 w-9 flex items-center justify-center rounded-full border border-gray-300 disabled:opacity-40 hover:border-black cursor-pointer disabled:cursor-default"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setPage(n);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  aria-current={n === current ? "page" : undefined}
                  className={`h-9 min-w-9 px-3 rounded-full text-sm cursor-pointer ${
                    n === current
                      ? "bg-black text-white"
                      : "border border-gray-300 hover:border-black"
                  }`}
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setPage(current + 1);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                disabled={current === pageCount}
                aria-label="Next page"
                className="h-9 w-9 flex items-center justify-center rounded-full border border-gray-300 disabled:opacity-40 hover:border-black cursor-pointer disabled:cursor-default"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
