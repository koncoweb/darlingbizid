import { NavLink } from "react-router-dom";
import { FilmSlate, MapPinLine, ShoppingBag, User } from "@phosphor-icons/react";

const items = [
  { to: "/", label: "Video", icon: FilmSlate, end: true },
  { to: "/pembeli", label: "Peta", icon: MapPinLine },
  { to: "/pembeli/borong", label: "Borong", icon: ShoppingBag },
  { to: "/akun", label: "Akun", icon: User },
];

export const BuyerBottomNav = () => (
  <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white border-t border-border z-40 pb-[env(safe-area-inset-bottom)]">
    <div className="flex items-stretch justify-between h-16">
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} data-testid={`buyernav-${label.toLowerCase()}`}
          className="flex-1 flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform">
          {({ isActive }) => (
            <>
              <Icon size={23} weight={isActive ? "fill" : "regular"} className={isActive ? "text-primary" : "text-muted-foreground"} />
              <span className={`text-[10px] font-medium ${isActive ? "text-primary" : "text-muted-foreground"}`}>{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </div>
  </nav>
);
