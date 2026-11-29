import { useMemo, useState } from "react";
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

export default function FromTheStudio() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<StudioVideoCategory | "">("");
  const [sort, setSort] = useState<VideoSort>("order");

  const { data, isLoading, isError } = useGetStudioVideosQuery({
    category: category || undefined,
    sort,
  });

  const videos = useMemo(() => {
    const q = search.trim().toLowerCase();
    const all = data?.data ?? [];
    return q ? all.filter((v) => v.title.toLowerCase().includes(q)) : all;
  }, [data, search]);

  const isDateSort = sort === "newest" || sort === "oldest";
  const isNameSort = sort === "name-asc" || sort === "name-desc";
  const activeFilterCount = (category ? 1 : 0) + (sort !== "order" ? 1 : 0);

  return (
    <div className="w-full max-w-6xl mx-auto mt-2 md:px-0 px-4 pb-24">
      <CatalogHeader
        title="From the Studio"
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Search videos..."
        activeFilterCount={activeFilterCount}
        onClear={() => {
          setSearch("");
          setCategory("");
          setSort("order");
        }}
      >
        <FilterSelect
          label="Video Type"
          value={category}
          onChange={setCategory}
          options={TYPE_OPTIONS}
        />
        {/* Date and name are one sort between them; picking one resets the other. */}
        <FilterSelect
          label="Upload Date"
          value={isDateSort ? sort : "order"}
          onChange={setSort}
          options={DATE_OPTIONS}
        />
        <FilterSelect
          label="Video Name"
          value={isNameSort ? sort : "order"}
          onChange={setSort}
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-6">
          {videos.map((v) => (
            <StudioVideoCard key={v.id} video={v} />
          ))}
        </div>
      )}
    </div>
  );
}
