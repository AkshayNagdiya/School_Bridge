import { Route, Routes } from 'react-router-dom';
import PublicLayout from './layouts/PublicLayout';
import PanelLayout from './layouts/PanelLayout';
import { ProtectedRoute } from './components/ProtectedRoute';

import Home from './pages/public/Home';
import Jobs from './pages/public/Jobs';
import JobDetail from './pages/public/JobDetail';
import Apply from './pages/public/Apply';
import ApplicationStatus from './pages/public/ApplicationStatus';
import ConfirmPlacement from './pages/public/ConfirmPlacement';
import { About, Services, Contact } from './pages/public/Static';
import Login from './pages/auth/Login';
import { AcceptInvite, ResetPassword, ForgotPassword } from './pages/auth/Account';
import NotFound from './pages/NotFound';

import AdminDashboard from './pages/admin/Dashboard';
import { AdminSchools, AdminVendors, AdminLinks } from './pages/admin/Directory';
import { AdminOrders, AdminCommission, AdminSettlements, AdminTransactions } from './pages/admin/Commerce';
import { AdminVacancies, AdminApplications, AdminEnquiries } from './pages/admin/VacancyAdmin';
import { AdminPlacements, AdminRiskFlags, AdminSchoolWallets } from './pages/admin/Placements';
import { AdminAccess, AdminAdmins, AdminCms, AdminAudit, AdminReports, AdminUsers, AdminSystem } from './pages/admin/Control';

import SchoolDashboard from './pages/school/Dashboard';
import {
  SchoolVendors, SchoolRequirements, SchoolRequirementDetail, SchoolOrders, SchoolOrderDetail, SchoolInvoices,
} from './pages/school/Procurement';
import {
  SchoolVacancies, SchoolVacancyDetail, SchoolApplications, SchoolApplicationDetail,
} from './pages/school/Vacancies';
import { SchoolWallet, SchoolPlacements } from './pages/school/Hiring';

import VendorDashboard from './pages/vendor/Dashboard';
import { VendorCatalog } from './pages/vendor/Catalog';
import { VendorSchools } from './pages/vendor/Schools';
import { VendorRequirements, VendorRequirementDetail, VendorQuotations } from './pages/vendor/Procurement';
import { VendorOrders, VendorOrderDetail, VendorEarnings, VendorSettlements } from './pages/vendor/Orders';

import MessagesPage from './pages/shared/Messages';
import ProfilePage from './pages/shared/Profile';

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="jobs" element={<Jobs />} />
        <Route path="jobs/:slug" element={<JobDetail />} />
        <Route path="jobs/:slug/apply" element={<Apply />} />
        <Route path="application-status" element={<ApplicationStatus />} />
        <Route path="confirm-placement" element={<ConfirmPlacement />} />
        <Route path="about" element={<About />} />
        <Route path="services" element={<Services />} />
        <Route path="contact" element={<Contact />} />
      </Route>

      <Route path="login" element={<Login />} />
      <Route path="forgot-password" element={<ForgotPassword />} />
      <Route path="reset-password" element={<ResetPassword />} />
      <Route path="accept-invite" element={<AcceptInvite />} />

      <Route
        path="admin"
        element={
          <ProtectedRoute roles={['ADMIN', 'SUPER_ADMIN']}>
            <PanelLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="schools" element={<AdminSchools />} />
        <Route path="vendors" element={<AdminVendors />} />
        <Route path="links" element={<AdminLinks />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="vacancies" element={<AdminVacancies />} />
        <Route path="applications" element={<AdminApplications />} />
        <Route path="placements" element={<AdminPlacements />} />
        <Route path="hiring-risk" element={<AdminRiskFlags />} />
        <Route path="school-wallets" element={<AdminSchoolWallets />} />
        <Route path="enquiries" element={<AdminEnquiries />} />
        <Route path="commission" element={<AdminCommission />} />
        <Route path="settlements" element={<AdminSettlements />} />
        <Route path="transactions" element={<AdminTransactions />} />
        <Route path="access" element={<AdminAccess />} />
        <Route path="admins" element={<AdminAdmins />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="cms" element={<AdminCms />} />
        <Route path="system" element={<AdminSystem />} />
        <Route path="audit" element={<AdminAudit />} />
        <Route path="reports" element={<AdminReports />} />
      </Route>

      <Route
        path="school"
        element={
          <ProtectedRoute roles={['SCHOOL_ADMIN']}>
            <PanelLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<SchoolDashboard />} />
        <Route path="vendors" element={<SchoolVendors />} />
        <Route path="requirements" element={<SchoolRequirements />} />
        <Route path="requirements/:id" element={<SchoolRequirementDetail />} />
        <Route path="orders" element={<SchoolOrders />} />
        <Route path="orders/:id" element={<SchoolOrderDetail />} />
        <Route path="invoices" element={<SchoolInvoices />} />
        <Route path="vacancies" element={<SchoolVacancies />} />
        <Route path="vacancies/:id" element={<SchoolVacancyDetail />} />
        <Route path="applications" element={<SchoolApplications />} />
        <Route path="applications/:id" element={<SchoolApplicationDetail />} />
        <Route path="wallet" element={<SchoolWallet />} />
        <Route path="placements" element={<SchoolPlacements />} />
        <Route path="messages" element={<MessagesPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>

      <Route
        path="vendor"
        element={
          <ProtectedRoute roles={['VENDOR_OWNER', 'VENDOR_STAFF']}>
            <PanelLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<VendorDashboard />} />
        <Route path="catalog" element={<VendorCatalog />} />
        <Route path="schools" element={<VendorSchools />} />
        <Route path="requirements" element={<VendorRequirements />} />
        <Route path="requirements/:id" element={<VendorRequirementDetail />} />
        <Route path="quotations" element={<VendorQuotations />} />
        <Route path="orders" element={<VendorOrders />} />
        <Route path="orders/:id" element={<VendorOrderDetail />} />
        <Route path="earnings" element={<VendorEarnings />} />
        <Route path="settlements" element={<VendorSettlements />} />
        <Route path="messages" element={<MessagesPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
