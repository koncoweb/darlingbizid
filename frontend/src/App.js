import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import { BottomNav } from "@/components/BottomNav";
import Beranda from "@/pages/Beranda";
import Stok from "@/pages/Stok";
import Kasir from "@/pages/Kasir";
import Keuangan from "@/pages/Keuangan";
import Profil from "@/pages/Profil";

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <div className="relative mx-auto w-full max-w-md min-h-screen bg-background shadow-xl overflow-hidden">
          <div className="pb-24 min-h-screen">
            <Routes>
              <Route path="/" element={<Beranda />} />
              <Route path="/stok" element={<Stok />} />
              <Route path="/kasir" element={<Kasir />} />
              <Route path="/keuangan" element={<Keuangan />} />
              <Route path="/profil" element={<Profil />} />
            </Routes>
          </div>
          <BottomNav />
        </div>
        <Toaster position="top-center" richColors />
      </BrowserRouter>
    </div>
  );
}

export default App;
