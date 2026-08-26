import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { WalletProvider } from "./contexts/WalletContext";
import Navbar from "./components/Navbar";
import Home from "./pages/Home";
import Register from "./pages/Register";
import Lookup from "./pages/Lookup";
import Verify from "./pages/Verify";
import Dashboard from "./pages/Dashboard";
import Lineage from "./pages/Lineage";
import Disputes from "./pages/Disputes";
import Audit from "./pages/Audit";
import Certificate from "./pages/Certificate";
import Contributors from "./pages/Contributors";

function App() {
  return (
    <WalletProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-[#070a14]">
          <Navbar />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/register" element={<Register />} />
            <Route path="/lookup" element={<Lookup />} />
            <Route path="/verify" element={<Verify />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/lineage" element={<Lineage />} />
            <Route path="/disputes" element={<Disputes />} />
            <Route path="/audit" element={<Audit />} />
            <Route path="/certificate/:tokenId" element={<Certificate />} />
            <Route path="/contributors" element={<Contributors />} />
            <Route path="*" element={<div className="max-w-4xl mx-auto px-6 py-20 text-center"><h1 className="text-2xl font-bold text-white">404 - Not Found</h1><p className="text-[#8892b0] mt-2">Page does not exist</p></div>} />
          </Routes>

          <footer className="mt-20 border-t border-[#1e2a52] py-10">
            <div className="max-w-[1600px] mx-auto px-6 lg:px-8">
              <div className="flex flex-wrap justify-between gap-6 text-xs font-mono text-[#5a6580]">
                <div>
                  <div className="text-white font-bold tracking-wider">DIPR • Digital IP Registry</div>
                  <div className="mt-1">Polygon Amoy • ERC-721 • EIP-5192 Soulbound • IPFS • Supabase</div>
                  <div className="mt-2 max-w-[600px] leading-relaxed">
                    Cryptographically verifiable registration • Immutable timestamped registry record • Proof of wallet control • Content integrity verification • Blockchain-backed ownership record
                  </div>
                </div>
                <div className="text-right">
                  <div>Built for Smart India Hackathon</div>
                  <div className="mt-1">No fake hashes • No mock CIDs • No demo wallets</div>
                  <div className="mt-2 text-[#8892b0]">Real transactions on Polygon Amoy testnet</div>
                </div>
              </div>
            </div>
          </footer>
        </div>
      </BrowserRouter>
    </WalletProvider>
  );
}

export default App;
