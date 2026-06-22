import { create } from 'zustand';

const useStore = create((set) => ({
    user: null,
    isAuthenticated: !!localStorage.getItem('pos_token'),
    setUser: (userData) => set({ user: userData, isAuthenticated: true }),
    logout: () => {
        localStorage.removeItem('pos_token');
        set({ user: null, isAuthenticated: false });
    },
    
    // Cart State for POS
    cart: [],
    addToCart: (item) => set((state) => {
        const existing = state.cart.find(i => i.id === item.id);
        if (existing) {
            return { cart: state.cart.map(i => i.id === item.id ? { ...i, quantity: i.quantity + 1, total_price: (i.quantity + 1) * i.price } : i) };
        }
        return { cart: [...state.cart, { ...item, quantity: 1, total_price: parseFloat(item.price) }] };
    }),
    removeFromCart: (itemId) => set((state) => ({
        cart: state.cart.filter(i => i.id !== itemId)
    })),
    updateQuantity: (itemId, qty) => set((state) => ({
        cart: state.cart.map(i => i.id === itemId ? { ...i, quantity: qty, total_price: qty * i.price } : i)
    })),
    clearCart: () => set({ cart: [] }),
    
    // Selected Table/Waiter
    selectedTable: null,
    selectedWaiter: null,
    orderType: 'dine_in',
    setOrderInfo: (info) => set((state) => ({ ...state, ...info }))
}));

export default useStore;
