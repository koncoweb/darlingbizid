import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider } from "@/context/AuthContext";
import { BottomNav } from "@/components/BottomNav";
import Beranda from "@/pages/Beranda";
import Stok from "@/pages/Stok";
import Kasir from "@/pages/Kasir";
import Keuangan from "@/pages/Keuangan";
import Profil from "@/pages/Profil";
import PembeliMap from "@/pembeli/PembeliMap";
import PaketBorong from "@/pembeli/PaketBorong";
import SummonTracking from "@/pembeli/SummonTracking";
import PedagangPanel from "@/pedagang/PedagangPanel";

const VendorLayout = ({ children }) => (
  <div className="relative mx-auto w-full max-w-md min-h-screen bg-background shadow-xl overflow-hidden">
    <div className="pb-24 min-h-screen">{children}</div>
    <BottomNav />
  </div>
);

function App() {
  return (
    <div className="App">
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<VendorLayout><Beranda /></VendorLayout>} />
            <Route path="/stok" element={<VendorLayout><Stok /></VendorLayout>} />
            <Route path="/kasir" element={<VendorLayout><Kasir /></VendorLayout>} />
            <Route path="/keuangan" element={<VendorLayout><Keuangan /></VendorLayout>} />
            <Route path="/profil" element={<VendorLayout><Profil /></VendorLayout>} />
            <Route path="/pembeli" element={<PembeliMap />} />
            <Route path="/pembeli/borong" element={<PaketBorong />} />
            <Route path="/pembeli/panggil/:id" element={<SummonTracking />} />
            <Route path="/pedagang" element={<PedagangPanel />} />
          </Routes>
          <Toaster position="top-center" richColors />
        </BrowserRouter>
      </AuthProvider>
    </div>
  );
}

export default App;
