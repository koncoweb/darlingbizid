import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider } from "@/context/AuthContext";
import { BuyerBottomNav } from "@/components/BuyerBottomNav";
import VideoFeed from "@/pembeli/VideoFeed";
import PembeliMap from "@/pembeli/PembeliMap";
import PaketBorong from "@/pembeli/PaketBorong";
import SummonTracking from "@/pembeli/SummonTracking";
import Akun from "@/pembeli/Akun";
import PedagangPanel from "@/pedagang/PedagangPanel";

const BuyerLayout = ({ children, pad = true }) => (
  <div className="relative mx-auto w-full max-w-md min-h-screen bg-background">
    <div className={pad ? "pb-16 min-h-screen" : "min-h-screen"}>{children}</div>
    <BuyerBottomNav />
  </div>
);

function App() {
  return (
    <div className="App">
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<BuyerLayout pad={false}><VideoFeed /></BuyerLayout>} />
            <Route path="/pembeli" element={<PembeliMap />} />
            <Route path="/pembeli/borong" element={<BuyerLayout><PaketBorong /></BuyerLayout>} />
            <Route path="/pembeli/panggil/:id" element={<SummonTracking />} />
            <Route path="/akun" element={<BuyerLayout><Akun /></BuyerLayout>} />
            <Route path="/pedagang" element={<PedagangPanel />} />
          </Routes>
          <Toaster position="top-center" richColors />
        </BrowserRouter>
      </AuthProvider>
    </div>
  );
}

export default App;
