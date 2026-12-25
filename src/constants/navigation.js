import LocationOnOutlined from '@mui/icons-material/LocationOnOutlined';
import DashboardOutlined from '@mui/icons-material/DashboardOutlined';
import DirectionsCarOutlined from '@mui/icons-material/DirectionsCarOutlined';
import EventRepeatOutlined from '@mui/icons-material/EventRepeatOutlined';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';
import AssignmentIndOutlined from '@mui/icons-material/AssignmentIndOutlined';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import AssessmentOutlined from '@mui/icons-material/AssessmentOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import MarkEmailReadOutlined from '@mui/icons-material/MarkEmailReadOutlined';
import { CAR_DISPATCH_REVIEW_ROLES, CAR_MANAGEMENT_ROLES, CAR_APPROVAL_ROLES } from './access.js';
export const NAV_ITEMS = Object.freeze([
 {title:'Dashboard',path:'/dashboard',icon:DashboardOutlined,section:'Booking'},
 {title:'My Car Requests',path:'/my-car-bookings',icon:DirectionsCarOutlined,section:'Booking'},
 {title:'Car Calendar',path:'/car-calendar',icon:CalendarMonthOutlined,section:'Booking'},
 {title:'Schedule Management',path:'/car-schedules',icon:EventRepeatOutlined,section:'Booking',roles:CAR_DISPATCH_REVIEW_ROLES},
 {title:'Manager Approvals',path:'/manager-approvals',icon:FactCheckOutlined,section:'Management',roles:CAR_APPROVAL_ROLES},
 {title:'Car Assignments',path:'/car-assignments',icon:AssignmentIndOutlined,section:'Management',roles:CAR_MANAGEMENT_ROLES},
 {title:'Car Management',path:'/vehicles',icon:DirectionsCarOutlined,section:'Management',roles:CAR_MANAGEMENT_ROLES},
 {title:'Location Management',path:'/car-locations',icon:LocationOnOutlined,section:'Management',roles:CAR_MANAGEMENT_ROLES},
 {title:'Driver Management',path:'/drivers',icon:BadgeOutlined,section:'Management',roles:CAR_MANAGEMENT_ROLES},
 {title:'Reports',path:'/car-reports',icon:AssessmentOutlined,section:'Management',roles:CAR_MANAGEMENT_ROLES},
 {title:'Email Management',path:'/email-management',icon:MarkEmailReadOutlined,section:'Admin',roles:['ADMIN']},
 {title:'Audit Logs',path:'/audit-logs',icon:HistoryOutlined,section:'Admin',roles:['ADMIN']},
 {title:'User Management',path:'/users',icon:PeopleAltOutlined,section:'Admin',roles:['ADMIN']}
]);
export const PAGE_META=Object.freeze(Object.fromEntries(NAV_ITEMS.map(x=>[x.path,[x.title,'Car Booking System']])));
