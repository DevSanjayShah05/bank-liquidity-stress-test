import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Leaderboard } from "./pages/Leaderboard";
import { BankDetail } from "./pages/BankDetail";
import { CaseStudies } from "./pages/CaseStudies";
import { Methodology } from "./pages/Methodology";

function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Leaderboard />} />
          <Route path="/bank/:cert" element={<BankDetail />} />
          <Route path="/case-studies" element={<CaseStudies />} />
          <Route path="/methodology" element={<Methodology />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

export default App;
