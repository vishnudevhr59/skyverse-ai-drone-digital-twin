import { ErrorBoundary } from './components/layout/ErrorBoundary';
import { AppShell } from './components/layout/AppShell';
import { SimulationProvider } from './context/SimulationContext';

export default function App() {
  return (
    <ErrorBoundary>
      <SimulationProvider>
        <AppShell />
      </SimulationProvider>
    </ErrorBoundary>
  );
}
