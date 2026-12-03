'use client';

import { createContext, useContext, useEffect, useCallback, useRef, useState, type ReactNode } from 'react';

export type Cart = {
    checkoutUrl: string;
    totalQuantity: number;
    lines: { nodes: { id: string; quantity: number; merchandise: { title: string; product: { title: string }; image: { url: string } | null }; cost: { totalAmount: { amount: string; currencyCode: string } } }[] };
};
type Change = { variantId: string; quantity: number } | { lineId: string; quantity: number };
type CartContextValue = { cart: Cart | null; loading: boolean; busy: boolean; error: string; refresh: () => Promise<void>; change: (input: Change) => Promise<void> };
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
    const [cart, setCart] = useState<Cart | null>(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const pending = useRef(false);
    const revision = useRef(0);

    const refresh = useCallback(async () => {
        if (pending.current) return;
        const current = ++revision.current;
        try {
            const response = await fetch('/api/marketplace/cart', { cache: 'no-store' });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Unable to load shopping bag.');
            if (current === revision.current) { setCart(data.cart); setError(''); }
        } catch (e) {
            if (current === revision.current) setError(e instanceof Error ? e.message : 'Unable to load shopping bag.');
        } finally {
            if (current === revision.current) setLoading(false);
        }
    }, []);

    useEffect(() => {
        void refresh();
        const onFocus = () => { void refresh(); };
        window.addEventListener('focus', onFocus);
        return () => window.removeEventListener('focus', onFocus);
    }, [refresh]);

    const change = useCallback(async (input: Change) => {
        if (pending.current) throw new Error('Another shopping bag update is in progress.');
        pending.current = true;
        ++revision.current;
        setBusy(true);
        setError('');
        try {
            const response = await fetch('/api/marketplace/cart', {
                method: 'variantId' in input ? 'POST' : 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                cache: 'no-store',
                body: JSON.stringify(input),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Unable to update shopping bag.');
            setCart(data.cart);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Unable to update shopping bag.');
            throw e;
        } finally {
            pending.current = false;
            setBusy(false);
            setLoading(false);
        }
    }, []);

    return <CartContext.Provider value={{ cart, loading, busy, error, refresh, change }}>{children}</CartContext.Provider>;
}

export function useCart() {
    const context = useContext(CartContext);
    if (!context) throw new Error('useCart must be used inside CartProvider.');
    return context;
}
