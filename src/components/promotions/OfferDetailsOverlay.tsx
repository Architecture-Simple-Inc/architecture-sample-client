import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useGetOfferDetailsQuery } from "@/redux/api/promotionApi";
import OfferDetailsContent from "./OfferDetailsContent";

/**
 * "View Offer Details" on the homepage: the offer's terms in a card over the
 * middle of the page, so the visitor reads them without leaving. Closing it
 * (the X, Escape or a click outside) puts the homepage back as it was.
 */
export default function OfferDetailsOverlay({
  code,
  open,
  onOpenChange,
}: {
  code: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: offer, isLoading, isError } = useGetOfferDetailsQuery(code, {
    skip: !open,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto rounded-xl bg-white p-6 sm:p-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <DialogTitle className="sr-only">Offer details</DialogTitle>
        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
          </div>
        ) : isError || !offer ? (
          <p className="py-10 text-center text-sm text-gray-600">
            This offer couldn't be loaded.
          </p>
        ) : (
          <OfferDetailsContent offer={offer} onNavigate={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}
