import { useAuth } from "../context/AuthContext";
import { Navigate, Route } from 'react-router-dom';
import DashboardLayout from '../layout/DashboardLayout';
import CarDashboardPage from '../car/CarDashboardPage';
import MyCarBookingsPage from '../car/MyCarBookingsPage';
import ManagerApprovalsPage from '../car/ManagerApprovalsPage';
import EmailApprovalPage from '../car/EmailApprovalPage';
import CarAssignmentsPage from '../car/CarAssignmentsPage';
import CarCalendarPage from '../car/CarCalendarPage';
import CarSchedulesPage from '../car/CarSchedulesPage';
import CarLocationsPage from '../car/CarLocationsPage';
import CarResourcesPage from '../car/CarResourcesPage';
import CarReportsPage from '../car/CarReportsPage';
import CarEmailPage from '../car/CarEmailPage';
import SystemAuditPage from '../car/SystemAuditPage';
import UserManagementPage from '../pages/UserManagementPage';
import { CAR_MANAGEMENT_ROLES, CAR_REQUESTER_ROLES } from '../constants/access.js';
import { canManageSchedules } from '../auth/roles.js';
import { RequireRoles, RequireAdmin, RequireAuth } from '../components/RequireRole';
function RequesterRoute({children}){return <RequireRoles roles={CAR_REQUESTER_ROLES}>{children}</RequireRoles>;}
function ManagerRoute({children}){const {canReviewCars,loading}=useAuth();if(loading)return null;return canReviewCars?children:<Navigate to="/dashboard" replace/>;}
function ScheduleRoute({children}){const {user,loading}=useAuth();if(loading)return null;return canManageSchedules(user)?children:<Navigate to="/dashboard" replace/>;}
export default function MainRoutes(){return <Route path="/" element={<RequireAuth><DashboardLayout/></RequireAuth>}>
 <Route index element={<Navigate to="/dashboard" replace/>}/>
 <Route path="dashboard" element={<CarDashboardPage/>}/>
 <Route path="new-car-request" element={<RequesterRoute><Navigate to="/car-calendar?new=1" replace/></RequesterRoute>}/>
 <Route path="my-car-bookings" element={<MyCarBookingsPage/>}/>
 <Route path="car-calendar" element={<CarCalendarPage/>}/>
 <Route path="car-schedules" element={<ScheduleRoute><CarSchedulesPage/></ScheduleRoute>}/>
 <Route path="email-car-approval" element={<ManagerRoute><EmailApprovalPage/></ManagerRoute>}/>
 <Route path="manager-approvals" element={<ManagerRoute><ManagerApprovalsPage/></ManagerRoute>}/>
 <Route path="car-assignments" element={<RequireRoles roles={CAR_MANAGEMENT_ROLES}><CarAssignmentsPage/></RequireRoles>}/>
 <Route path="vehicles" element={<RequireRoles roles={CAR_MANAGEMENT_ROLES}><CarResourcesPage kind="vehicles"/></RequireRoles>}/>
 <Route path="car-locations" element={<RequireRoles roles={CAR_MANAGEMENT_ROLES}><CarLocationsPage/></RequireRoles>}/>
 <Route path="drivers" element={<RequireRoles roles={CAR_MANAGEMENT_ROLES}><CarResourcesPage kind="drivers"/></RequireRoles>}/>
 <Route path="car-reports" element={<RequireRoles roles={CAR_MANAGEMENT_ROLES}><CarReportsPage/></RequireRoles>}/>
 <Route path="users" element={<RequireAdmin><UserManagementPage/></RequireAdmin>}/>
 <Route path="audit-logs" element={<RequireAdmin><SystemAuditPage/></RequireAdmin>}/>
 <Route path="email-management" element={<RequireAdmin><CarEmailPage/></RequireAdmin>}/>
 </Route>}
