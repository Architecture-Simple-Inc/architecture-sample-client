import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { ProductFulfillment, ShopItemType } from "@/types/catalog";
import type { RootState } from "@/redux/store";

/**
 * One line in the shopping bag. Kept in the browser (guests can shop), so the
 * price here is only for display: checkout re-prices every line on the server
 * from the product as it is then.
 */
export interface CartItem {
  /** productId + variantId, so two sizes of one shirt are two lines. */
  key: string;
  productId: string;
  variantId: string | null;
  slug: string;
  title: string;
  itemType: ShopItemType;
  fulfillment: ProductFulfillment;
  price: number;
  imageUrl: string | null;
  size: string | null;
  color: string | null;
  quantity: number;
  requiresLicense: boolean;
}

export const MAX_LINE_QUANTITY = 20;

interface CartState {
  items: CartItem[];
}

const initialState: CartState = { items: [] };

const clampQty = (n: number) => Math.max(1, Math.min(MAX_LINE_QUANTITY, Math.floor(n)));

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    addToCart(state, action: PayloadAction<Omit<CartItem, "key">>) {
      const key = `${action.payload.productId}:${action.payload.variantId ?? "-"}`;
      const existing = state.items.find((i) => i.key === key);
      if (existing) {
        existing.quantity = clampQty(existing.quantity + action.payload.quantity);
        // Refresh what is shown in case the product changed since it was added.
        existing.price = action.payload.price;
        existing.title = action.payload.title;
        existing.imageUrl = action.payload.imageUrl;
      } else {
        state.items.push({ ...action.payload, key, quantity: clampQty(action.payload.quantity) });
      }
    },
    setQuantity(state, action: PayloadAction<{ key: string; quantity: number }>) {
      const item = state.items.find((i) => i.key === action.payload.key);
      if (item) item.quantity = clampQty(action.payload.quantity);
    },
    removeFromCart(state, action: PayloadAction<string>) {
      state.items = state.items.filter((i) => i.key !== action.payload);
    },
    clearCart(state) {
      state.items = [];
    },
  },
});

export const { addToCart, setQuantity, removeFromCart, clearCart } = cartSlice.actions;
export default cartSlice.reducer;

export const selectCartItems = (state: RootState) => state.cart.items;
export const selectCartCount = (state: RootState) =>
  state.cart.items.reduce((n, i) => n + i.quantity, 0);
