import { NavLink } from "react-router-dom";
import { House, Package, ShoppingCartSimple, Wallet, User } from "@phosphor-icons/react";

const items = [
  { to: "/", label: "Beranda", icon: House, tid: "nav-beranda" },
  { to: "/stok", label: "Stok", icon: Package, tid: "nav-stok" },
  { to: "/kasir", label: "Kasir", icon: ShoppingCartSimple, tid: "nav-kasir", center: true },
  { to: "/keuangan", label: "Keuangan", icon: Wallet, tid: "nav-keuangan" },
  { to: "/profil", label: "Profil", icon: User, tid: "nav-profil" },
];

export const BottomNav = () => {
  return (
    <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white border-t border-border z-40 px-2 pb-[env(safe-area-inset-bottom)]">
      <div className="flex items-stretch justify-between h-16">
        {items.map(({ to, label, icon: Icon, tid, center }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            data-testid={tid}
            className="flex-1 flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform"
          >
            {({ isActive }) => (
              <>
                <div
                  className={`flex items-center justify-center rounded-2xl transition-colors ${
                    center
                      ? "h-11 w-11 -mt-6 shadow-lg " + (isActive ? "bg-primary" : "bg-primary")
                      : "h-7 w-10"
                  } ${!center && isActive ? "bg-accent" : ""}`}
                >
                  <Icon
                    size={center ? 26 : 22}
                    weight={isActive ? "fill" : "regular"}
                    className={center ? "text-white" : isActive ? "text-primary" : "text-muted-foreground"}
                  />
                </div>
                <span
                  className={`text-[10px] font-medium ${
                    isActive ? "text-primary" : "text-muted-foreground"
                  }`}
                >
                  {label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
};
