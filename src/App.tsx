import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { useApp } from './state/AppContext';
import PanelGeneral from './pages/PanelGeneral';
import DetalleEmbarque from './pages/DetalleEmbarque';
import CentroAlertas from './pages/CentroAlertas';
import Decision from './pages/Decision';
import Protocolo from './pages/Protocolo';
import Bitacora from './pages/Bitacora';
import Configuracion from './pages/Configuracion';
import Exposicion from './pages/Exposicion';
import ModoDemo from './pages/ModoDemo';

export default function App() {
  const { datos, error } = useApp();
  return (
    <Layout>
      {error ? (
        <div className="rounded-lg bg-red-50 p-6 text-red-800">No se pudieron cargar los datos: {error}</div>
      ) : !datos ? (
        <div className="p-10 text-center text-slate-500">Cargando datos de la flota…</div>
      ) : (
        <Routes>
          <Route path="/" element={<PanelGeneral />} />
          <Route path="/embarque/:id" element={<DetalleEmbarque />} />
          <Route path="/alertas" element={<CentroAlertas />} />
          <Route path="/decision" element={<Decision />} />
          <Route path="/decision/:id" element={<Decision />} />
          <Route path="/protocolo" element={<Protocolo />} />
          <Route path="/protocolo/:id" element={<Protocolo />} />
          <Route path="/bitacora" element={<Bitacora />} />
          <Route path="/exposicion" element={<Exposicion />} />
          <Route path="/configuracion" element={<Configuracion />} />
          <Route path="/demo" element={<ModoDemo />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </Layout>
  );
}
