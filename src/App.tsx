import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AppLayout } from "@/components/layout/app-layout";
import { ProtectedRoute } from "@/components/layout/protected-route";
import { RouteErrorBoundary } from "@/components/layout/route-error-boundary";
import { ResponsibilityTermRedirect } from "@/components/responsibility-terms/responsibility-term-redirect";
import { ResponsibilityTermUnavailableRedirect } from "@/components/responsibility-terms/responsibility-term-unavailable-redirect";
import { Spinner } from "@/components/ui/spinner";

// Cada página vira um chunk separado, carregado sob demanda ao navegar —
// evita que o bundle inicial carregue telas de RBAC/prefeituras/importações
// antes de o usuário sequer estar autenticado.
const LoginPage = lazy(() => import("@/pages/login-page").then((m) => ({ default: m.LoginPage })));
const AcceptInvitePage = lazy(() =>
  import("@/pages/accept-invite-page").then((m) => ({ default: m.AcceptInvitePage })),
);
const ForgotPasswordPage = lazy(() =>
  import("@/pages/forgot-password-page").then((m) => ({ default: m.ForgotPasswordPage })),
);
const ResetPasswordPage = lazy(() =>
  import("@/pages/reset-password-page").then((m) => ({ default: m.ResetPasswordPage })),
);
const DashboardPage = lazy(() =>
  import("@/pages/dashboard-page").then((m) => ({ default: m.DashboardPage })),
);
const IndicadoresPage = lazy(() =>
  import("@/pages/indicadores-page").then((m) => ({ default: m.IndicadoresPage })),
);
const RolesPage = lazy(() => import("@/pages/roles-page").then((m) => ({ default: m.RolesPage })));
const CustosPage = lazy(() => import("@/pages/custos-page").then((m) => ({ default: m.CustosPage })));
const UsersPage = lazy(() => import("@/pages/users-page").then((m) => ({ default: m.UsersPage })));
const PrefeiturasPage = lazy(() =>
  import("@/pages/prefeituras-page").then((m) => ({ default: m.PrefeiturasPage })),
);
const ImportacoesPage = lazy(() =>
  import("@/pages/importacoes-page").then((m) => ({ default: m.ImportacoesPage })),
);
const GestantesPage = lazy(() =>
  import("@/pages/gestantes-page").then((m) => ({ default: m.GestantesPage })),
);
const CriancasPage = lazy(() =>
  import("@/pages/criancas-page").then((m) => ({ default: m.CriancasPage })),
);
const MulheresPage = lazy(() =>
  import("@/pages/mulheres-page").then((m) => ({ default: m.MulheresPage })),
);
const IdososPage = lazy(() =>
  import("@/pages/idosos-page").then((m) => ({ default: m.IdososPage })),
);
const DiabetesPage = lazy(() =>
  import("@/pages/diabetes-page").then((m) => ({ default: m.DiabetesPage })),
);
const HipertensaoPage = lazy(() =>
  import("@/pages/hipertensao-page").then((m) => ({ default: m.HipertensaoPage })),
);
const SaudeBucalPage = lazy(() =>
  import("@/pages/saude-bucal-page").then((m) => ({ default: m.SaudeBucalPage })),
);
const EmultiPage = lazy(() =>
  import("@/pages/emulti-page").then((m) => ({ default: m.EmultiPage })),
);
const MaisAcessoPage = lazy(() =>
  import("@/pages/mais-acesso-page").then((m) => ({ default: m.MaisAcessoPage })),
);
const VinculoPage = lazy(() =>
  import("@/pages/vinculo-page").then((m) => ({ default: m.VinculoPage })),
);
const AnalyticsPage = lazy(() =>
  import("@/pages/analytics-page").then((m) => ({ default: m.AnalyticsPage })),
);
const ProfilePage = lazy(() =>
  import("@/pages/profile-page").then((m) => ({ default: m.ProfilePage })),
);
const ResponsibilityTermPage = lazy(() =>
  import("@/pages/responsibility-term-page").then((m) => ({ default: m.ResponsibilityTermPage })),
);
const ResponsibilityTermUnavailablePage = lazy(() =>
  import("@/pages/responsibility-term-unavailable-page").then((m) => ({
    default: m.ResponsibilityTermUnavailablePage,
  })),
);
const NotFoundPage = lazy(() =>
  import("@/pages/not-found-page").then((m) => ({ default: m.NotFoundPage })),
);

function RouteFallback() {
  return (
    <div className="flex h-screen items-center justify-center">
      <Spinner className="size-8" />
    </div>
  );
}

function App() {
  const location = useLocation();

  return (
    <RouteErrorBoundary key={location.key}>
      <Suspense fallback={<RouteFallback />}>
        <ResponsibilityTermRedirect />
        <ResponsibilityTermUnavailableRedirect />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/accept-invite" element={<AcceptInvitePage />} />
          <Route path="/esqueci-senha" element={<ForgotPasswordPage />} />
          <Route path="/redefinir-senha" element={<ResetPasswordPage />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/indicadores" element={<IndicadoresPage />} />
              <Route path="/cargos" element={<RolesPage />} />
              <Route path="/custos" element={<CustosPage />} />
              <Route path="/usuarios" element={<UsersPage />} />
              <Route path="/prefeituras" element={<PrefeiturasPage />} />
              <Route path="/importacoes" element={<ImportacoesPage />} />
              <Route path="/gestantes" element={<GestantesPage />} />
              <Route path="/criancas" element={<CriancasPage />} />
              <Route path="/mulheres" element={<MulheresPage />} />
              <Route path="/idosos" element={<IdososPage />} />
              <Route path="/diabetes" element={<DiabetesPage />} />
              <Route path="/hipertensao" element={<HipertensaoPage />} />
              <Route path="/saude-bucal" element={<SaudeBucalPage />} />
              <Route path="/emulti" element={<EmultiPage />} />
              <Route path="/mais-acesso" element={<MaisAcessoPage />} />
              <Route path="/vinculo" element={<VinculoPage />} />
              <Route path="/analytics" element={<AnalyticsPage />} />
              <Route path="/perfil" element={<ProfilePage />} />
              <Route path="/termo-responsabilidade" element={<ResponsibilityTermPage />} />
              <Route path="/termo-indisponivel" element={<ResponsibilityTermUnavailablePage />} />
            </Route>
          </Route>

          <Route path="/404" element={<NotFoundPage />} />
          <Route path="*" element={<Navigate to="/404" replace />} />
        </Routes>
      </Suspense>
    </RouteErrorBoundary>
  );
}

export default App;
