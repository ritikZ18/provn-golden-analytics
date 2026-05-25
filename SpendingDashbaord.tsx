// ═══════════════════════════════════════════════════════════════
// SpendingDashboard.tsx — Washington State Spending Tracker
// Power BI / Excel aesthetic · Breadcrumb drill-down
// Multi-chart modes · ML analytics panel
//
// Data: Vendor-Payments_2021-23.xlsx (real source)
// Coverage: FY2022 · 12 agencies · 451k raw rows aggregated to
//           top-3 vendors per agency/category (1,631 records)
// Fiscal months: 1=Jul 2021 … 12=Jun 2022
// ═══════════════════════════════════════════════════════════════

import { useState, useMemo, CSSProperties } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell,
  LineChart, Line, AreaChart, Area, ScatterChart, Scatter,
  PieChart, Pie, Treemap,
  ResponsiveContainer, Legend,
} from 'recharts';
import { generateInsights } from './MlAnalytics';
import { getAiAuditLog, logAiEvent } from './aiAudit';
import type {
  PaymentRecord, ChartMode, Drilldown, MLInsight, FiscalQuarter,
  AgencyRow, CategoryRow, MonthRow, VendorRow,
  ScatterPoint, TreemapRow,
} from './Types';
import { QUARTER_MONTHS } from './Types';

const ANTHROPIC_API_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY as string | undefined;
const ANTHROPIC_MODEL = import.meta.env.VITE_ANTHROPIC_MODEL || 'claude-sonnet-4-20250514';

// ── Design Tokens (Power BI / Microsoft Fluent) ─────────────────
const T = {
  pageBg:    '#F3F2F1',
  cardBg:    '#FFFFFF',
  primary:   '#0078D4',
  success:   '#107C10',
  warning:   '#C55A11',
  danger:    '#D13438',
  purple:    '#8764B8',
  teal:      '#038387',
  primaryBg: '#DEECF9',
  successBg: '#DFF6DD',
  warningBg: '#FDE7D5',
  dangerBg:  '#FDEDED',
  purpleBg:  '#F4EFF9',
  tealBg:    '#E6F7F7',
  text:      '#323130',
  muted:     '#605E5C',
  light:     '#A19F9D',
  border:    '#E1DFDD',
  borderMd:  '#C8C6C4',
  shadow:    '0 1.6px 3.6px rgba(0,0,0,0.13), 0 0.3px 0.9px rgba(0,0,0,0.1)',
} as const;

const CHART_COLORS = [
  '#0078D4','#107C10','#C55A11','#8764B8',
  '#038387','#D13438','#E3008C','#00B294','#FFB900',
];

const SEV_MAP: Record<MLInsight['severity'], { bg: string; color: string; bar: string }> = {
  info:    { bg: T.primaryBg, color: T.primary,  bar: T.primary  },
  success: { bg: T.successBg, color: T.success,  bar: T.success  },
  warning: { bg: T.warningBg, color: T.warning,  bar: T.warning  },
  danger:  { bg: T.dangerBg,  color: T.danger,   bar: T.danger   },
};

// ── Dataset — real source: Vendor-Payments_2021-23.xlsx
// FY2022 · top 12 agencies · top 3 vendors per agency/category
// To connect live data: swap for an API fetch in useEffect
const DATA: PaymentRecord[] = [
  { year:2022, month:1, agency:'Children, Youth, and Families', cat:'Capital Outlays', vendor:'THORNBURG COMPUTER SERVICES LLC', amount:117537.6 },
  { year:2022, month:1, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:3946416.41 },
  { year:2022, month:1, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'DSHS FSO INTERAGENCY', amount:651829.02 },
  { year:2022, month:1, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KUEHG CORP', amount:3019626.48 },
  { year:2022, month:1, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'PUGET SOUND EDUC SVC DIST 121', amount:38683.09 },
  { year:2022, month:1, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'IMAGINE INSTITUTE  THE', amount:1697910.61 },
  { year:2022, month:1, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:2156119.03 },
  { year:2022, month:1, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'WASHINGTON STATE CHILD CARE RES', amount:2176063.11 },
  { year:2022, month:1, agency:'Children, Youth, and Families', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:281714.62 },
  { year:2022, month:1, agency:'Children, Youth, and Families', cat:'Travel', vendor:'FURMAN  ROGER ALLEN', amount:2170.0 },
  { year:2022, month:1, agency:'Children, Youth, and Families', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:26976.35 },
  { year:2022, month:1, agency:'Commerce', cat:'Capital Outlays', vendor:'CDW GOVERNMENT INC', amount:91234.35 },
  { year:2022, month:1, agency:'Commerce', cat:'Capital Outlays', vendor:'PACIFIC HOSPITAL PRESERVATION', amount:45960.63 },
  { year:2022, month:1, agency:'Commerce', cat:'Capital Outlays', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1489.14 },
  { year:2022, month:1, agency:'Commerce', cat:'Goods and Services', vendor:'PACIFIC HOSPITAL PRESERVATION', amount:422357.36 },
  { year:2022, month:1, agency:'Commerce', cat:'Goods and Services', vendor:'SEATTLE COLLEGES', amount:105640.28 },
  { year:2022, month:1, agency:'Commerce', cat:'Goods and Services', vendor:'VINE STREET ASSOCIATES LLC', amount:135642.43 },
  { year:2022, month:1, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'KING CO HOUSING & COMM DEV', amount:13312495.51 },
  { year:2022, month:1, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'PIERCE COUNTY HOUSING PROGRAMS', amount:9555559.69 },
  { year:2022, month:1, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH COUNTY HUMAN SERVICES', amount:16741124.59 },
  { year:2022, month:1, agency:'Commerce', cat:'Interagency Reimbursements', vendor:'ICF INCORPORATED LLC', amount:49971.0 },
  { year:2022, month:1, agency:'Commerce', cat:'Personal Service Contracts', vendor:'MUNICIPAL RESEARCH & SVCS CENTER', amount:243100.0 },
  { year:2022, month:1, agency:'Commerce', cat:'Personal Service Contracts', vendor:'WASHINGTON TOURISM ALLIANCE', amount:2000.0 },
  { year:2022, month:1, agency:'Commerce', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:4314.9 },
  { year:2022, month:1, agency:'Commerce', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:3702.23 },
  { year:2022, month:1, agency:'Corrections', cat:'Capital Outlays', vendor:'MOTOROLA SOLUTIONS INC', amount:542308.33 },
  { year:2022, month:1, agency:'Corrections', cat:'Capital Outlays', vendor:'UNIVERSITY MECHANICAL CONTRACTOR', amount:2008689.72 },
  { year:2022, month:1, agency:'Corrections', cat:'Cost Of Goods Sold', vendor:'KEEFE GROUP LLC', amount:270021.37 },
  { year:2022, month:1, agency:'Corrections', cat:'Cost Of Goods Sold', vendor:'US FOODS', amount:537091.18 },
  { year:2022, month:1, agency:'Corrections', cat:'Cost Of Goods Sold', vendor:'WASH ST DOC', amount:319878.97 },
  { year:2022, month:1, agency:'Corrections', cat:'Debt Service', vendor:'BANK OF NEW YORK MELLON  THE', amount:14092.52 },
  { year:2022, month:1, agency:'Corrections', cat:'Goods and Services', vendor:'CARDINAL HEALTH 130 LLC', amount:1774897.89 },
  { year:2022, month:1, agency:'Corrections', cat:'Goods and Services', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:4168268.44 },
  { year:2022, month:1, agency:'Corrections', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1106181.91 },
  { year:2022, month:1, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN BEHAVIORAL HEALTH SYS', amount:1436588.61 },
  { year:2022, month:1, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'HCA ADMIN ACCOUNTING', amount:1984781.88 },
  { year:2022, month:1, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'SBCTC FUND 001', amount:1515876.5 },
  { year:2022, month:1, agency:'Corrections', cat:'Personal Service Contracts', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:42383.97 },
  { year:2022, month:1, agency:'Corrections', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:304591.52 },
  { year:2022, month:1, agency:'Corrections', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:29297.0 },
  { year:2022, month:1, agency:'Ecology', cat:'Capital Outlays', vendor:'CANO ROOFING INC', amount:662086.94 },
  { year:2022, month:1, agency:'Ecology', cat:'Capital Outlays', vendor:'RIGHT SYSTEMS INC', amount:1021453.94 },
  { year:2022, month:1, agency:'Ecology', cat:'Capital Outlays', vendor:'US BANK PURCHASING CARD PROGRAM', amount:74863.62 },
  { year:2022, month:1, agency:'Ecology', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:712536.88 },
  { year:2022, month:1, agency:'Ecology', cat:'Goods and Services', vendor:'DOT PROPERTY MANAGEMENT', amount:5727.48 },
  { year:2022, month:1, agency:'Ecology', cat:'Goods and Services', vendor:'US ENVIRONMENTAL PROTECTION AGY', amount:1003342.32 },
  { year:2022, month:1, agency:'Ecology', cat:'Grants, Benefits & Client Services', vendor:'SEATTLE  CITY OF UTIL SOLID WST', amount:31091.81 },
  { year:2022, month:1, agency:'Ecology', cat:'Personal Service Contracts', vendor:'DFW GENERAL ACCOUNT', amount:183529.79 },
  { year:2022, month:1, agency:'Ecology', cat:'Personal Service Contracts', vendor:'RCFB CAPITAL PROJECTS', amount:2738889.14 },
  { year:2022, month:1, agency:'Ecology', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:157515.42 },
  { year:2022, month:1, agency:'Ecology', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:30365.6 },
  { year:2022, month:1, agency:'Health', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:5841.9 },
  { year:2022, month:1, agency:'Health', cat:'Capital Outlays', vendor:'FORMA CONSTRUCTION COMPANY', amount:740189.27 },
  { year:2022, month:1, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'KING CO PUBLIC HEALTH', amount:3029101.05 },
  { year:2022, month:1, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH HEALTH DISTRICT', amount:917107.53 },
  { year:2022, month:1, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'TACOMA PIERCE COUNTY HEALTH DEPT', amount:3567971.2 },
  { year:2022, month:1, agency:'Health', cat:'Personal Service Contracts', vendor:'COLEHOUR & COHEN INC', amount:2865524.69 },
  { year:2022, month:1, agency:'Health', cat:'Personal Service Contracts', vendor:'DISCOVERY HEALTH MD PLLC', amount:140925.0 },
  { year:2022, month:1, agency:'Health', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:79723.21 },
  { year:2022, month:1, agency:'Health', cat:'Travel', vendor:'ENTERPRISE HOLDINGS INC', amount:2576.32 },
  { year:2022, month:1, agency:'Health', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:17574.76 },
  { year:2022, month:1, agency:'Health Care Authority', cat:'Capital Outlays', vendor:'CDW GOVERNMENT INC', amount:21661.2 },
  { year:2022, month:1, agency:'Health Care Authority', cat:'Capital Outlays', vendor:'RIGHT SYSTEMS INC', amount:5798.74 },
  { year:2022, month:1, agency:'Health Care Authority', cat:'Goods and Services', vendor:'CLIENT NETWORK SERVICES LLC', amount:3856860.89 },
  { year:2022, month:1, agency:'Health Care Authority', cat:'Goods and Services', vendor:'PUBLIC CONSULTING GROUP INC', amount:69971.0 },
  { year:2022, month:1, agency:'Health Care Authority', cat:'Goods and Services', vendor:'WASHINGTON HEALTH BENEFIT EXCHNG', amount:18628500.0 },
  { year:2022, month:1, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'AMERIGROUP WASHINGTON INC', amount:202786714.83 },
  { year:2022, month:1, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'MOLINA HEALTHCARE OF WASHINGTON', amount:700946096.16 },
  { year:2022, month:1, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'UNITED HEALTH CARE OF WASHINGTON', amount:203075017.71 },
  { year:2022, month:1, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'MILLIMAN INC', amount:582963.0 },
  { year:2022, month:1, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'SEATTLE CHILDRENS HOSPITAL', amount:90930.0 },
  { year:2022, month:1, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'UNIV OF WA', amount:305971.15 },
  { year:2022, month:1, agency:'Health Care Authority', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:877.75 },
  { year:2022, month:1, agency:'Military Department', cat:'Capital Outlays', vendor:'BURTON CONSTRUCTION INC', amount:44857.69 },
  { year:2022, month:1, agency:'Military Department', cat:'Capital Outlays', vendor:'CONTINUANT  INC', amount:873463.52 },
  { year:2022, month:1, agency:'Military Department', cat:'Capital Outlays', vendor:'FOWLER GENERAL CONSTRUCTION INC', amount:1325292.49 },
  { year:2022, month:1, agency:'Military Department', cat:'Goods and Services', vendor:'PUGET SOUND ENERGY INC', amount:236669.52 },
  { year:2022, month:1, agency:'Military Department', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1004014.83 },
  { year:2022, month:1, agency:'Military Department', cat:'Grants, Benefits & Client Services', vendor:'DOH GRANTS', amount:210382677.72 },
  { year:2022, month:1, agency:'Military Department', cat:'Grants, Benefits & Client Services', vendor:'TELECOMMUNICATION SYSTEMS INC', amount:920279.24 },
  { year:2022, month:1, agency:'Military Department', cat:'Grants, Benefits & Client Services', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:405051.83 },
  { year:2022, month:1, agency:'Military Department', cat:'Personal Service Contracts', vendor:'BREMERTON SCHOOL DISTRICT', amount:116939.22 },
  { year:2022, month:1, agency:'Military Department', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:22896.1 },
  { year:2022, month:1, agency:'Military Department', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:199149.87 },
  { year:2022, month:1, agency:'Natural Resources', cat:'Capital Outlays', vendor:'AMERESCO INC', amount:318714.52 },
  { year:2022, month:1, agency:'Natural Resources', cat:'Capital Outlays', vendor:'PAPE GROUP  THE', amount:12022.7 },
  { year:2022, month:1, agency:'Natural Resources', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:675426.48 },
  { year:2022, month:1, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN FOREST MANAGEMENT INC', amount:85373.0 },
  { year:2022, month:1, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'ECO DIG LLC', amount:12373.5 },
  { year:2022, month:1, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'TIMMONS GROUP', amount:15013.75 },
  { year:2022, month:1, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'WEST FORK ENVIRONMENTAL INC', amount:104190.04 },
  { year:2022, month:1, agency:'Natural Resources', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:15371.9 },
  { year:2022, month:1, agency:'Natural Resources', cat:'Travel', vendor:'MUNZING  DANIELLE R', amount:473.16 },
  { year:2022, month:1, agency:'Natural Resources', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:114890.35 },
  { year:2022, month:1, agency:'Public Schools', cat:'Capital Outlays', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:1149.95 },
  { year:2022, month:1, agency:'Public Schools', cat:'Capital Outlays', vendor:'HP INC', amount:30481.48 },
  { year:2022, month:1, agency:'Public Schools', cat:'Goods and Services', vendor:'WASHINGTON SCHOOL INFO PROC COOP', amount:2998966.07 },
  { year:2022, month:1, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'AUBURN SCHOOL DISTRICT 408', amount:4912679.65 },
  { year:2022, month:1, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'FEDERAL WAY PUBLIC SCHOOLS', amount:10640260.46 },
  { year:2022, month:1, agency:'Public Schools', cat:'Personal Service Contracts', vendor:'WASHINGTON SCHOOL PRINCIPALS ED', amount:371026.81 },
  { year:2022, month:1, agency:'Public Schools', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:3699.54 },
  { year:2022, month:1, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'DES OFFICE FACILITIES', amount:15170.36 },
  { year:2022, month:1, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'RUDEEN AND ASSOCIATES LLC', amount:22136.75 },
  { year:2022, month:1, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DFW GENERAL ACCOUNT', amount:2084359.05 },
  { year:2022, month:1, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'PARKS CAPITAL PROJECTS', amount:4140.26 },
  { year:2022, month:1, agency:'Recreation and Conservation Office', cat:'Personal Service Contracts', vendor:'ECO LOGICAL RESEARCH INC', amount:15759.86 },
  { year:2022, month:1, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:1453.64 },
  { year:2022, month:1, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:693411.38 },
  { year:2022, month:1, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'LYDIG CONSTRUCTION INC', amount:613130.96 },
  { year:2022, month:1, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'PEASE CONSTRUCTION INC', amount:2376379.11 },
  { year:2022, month:1, agency:'Social and Health Services', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:3098998.07 },
  { year:2022, month:1, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'PUBLIC PARTNERSHIPS LLC', amount:146482499.32 },
  { year:2022, month:1, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'RES-CARE OF WASHINGTON INC.', amount:15311882.93 },
  { year:2022, month:1, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'CTS SERVICES', amount:907527.2 },
  { year:2022, month:1, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'DES INFORMATION SYSTEMS 422', amount:271242.01 },
  { year:2022, month:1, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'MEDEFIS INC', amount:759354.01 },
  { year:2022, month:1, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'UNISYS CORPORATION', amount:309830.19 },
  { year:2022, month:1, agency:'Social and Health Services', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:231819.94 },
  { year:2022, month:1, agency:'Social and Health Services', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:53031.94 },
  { year:2022, month:1, agency:'Social and Health Services', cat:'Travel', vendor:'ZIMMER  PATRICIA JO', amount:1880.43 },
  { year:2022, month:1, agency:'Transportation', cat:'Capital Outlays', vendor:'CLARK CONSTRUCTION LLC', amount:30017959.91 },
  { year:2022, month:1, agency:'Transportation', cat:'Capital Outlays', vendor:'FLATIRON WEST INC THE LANE CONST', amount:6015619.36 },
  { year:2022, month:1, agency:'Transportation', cat:'Capital Outlays', vendor:'GRAHAM CONTRACTING LTD', amount:22426543.75 },
  { year:2022, month:1, agency:'Transportation', cat:'Debt Service', vendor:'COMMUNICATIONS SUPPLY CORP', amount:353.44 },
  { year:2022, month:1, agency:'Transportation', cat:'Goods and Services', vendor:'RAINIER INC', amount:2782424.62 },
  { year:2022, month:1, agency:'Transportation', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:4186697.71 },
  { year:2022, month:1, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'COVINGTON  CITY OF', amount:1684295.07 },
  { year:2022, month:1, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'KENMORE  CITY OF', amount:1523149.61 },
  { year:2022, month:1, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'SHORELINE  CITY OF', amount:26027.21 },
  { year:2022, month:1, agency:'Transportation', cat:'Intra-Agency Reimbursements', vendor:'DEPARTMENT OF TRANSPORTATION', amount:396.27 },
  { year:2022, month:1, agency:'Transportation', cat:'Intra-Agency Reimbursements', vendor:'DOT MOTOR VEHICLE ACCOUNT', amount:1168.47 },
  { year:2022, month:1, agency:'Transportation', cat:'Personal Service Contracts', vendor:'JACOBS ENGINEERING GROUP INC', amount:240968.2 },
  { year:2022, month:1, agency:'Transportation', cat:'Personal Service Contracts', vendor:'LIBERUM LLC', amount:209031.75 },
  { year:2022, month:1, agency:'Transportation', cat:'Personal Service Contracts', vendor:'WSP USA INC', amount:1661447.12 },
  { year:2022, month:1, agency:'Transportation', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:2051.91 },
  { year:2022, month:1, agency:'Transportation', cat:'Travel', vendor:'OLYMPIC SUITES INC', amount:19974.58 },
  { year:2022, month:1, agency:'Transportation', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:59233.95 },
  { year:2022, month:2, agency:'Children, Youth, and Families', cat:'Capital Outlays', vendor:'LINCOLN CONSTRUCTION INC', amount:509470.6 },
  { year:2022, month:2, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:49498.1 },
  { year:2022, month:2, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'DSHS FSO INTERAGENCY', amount:2791226.16 },
  { year:2022, month:2, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KING CO FINANCE', amount:5656608.7 },
  { year:2022, month:2, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KUEHG CORP', amount:2660824.83 },
  { year:2022, month:2, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'PUGET SOUND EDUC SVC DIST 121', amount:2002336.4 },
  { year:2022, month:2, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'WASHINGTON STATE CHILD CARE RES', amount:4526572.63 },
  { year:2022, month:2, agency:'Children, Youth, and Families', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:317691.48 },
  { year:2022, month:2, agency:'Children, Youth, and Families', cat:'Travel', vendor:'FURMAN  ROGER ALLEN', amount:2382.24 },
  { year:2022, month:2, agency:'Children, Youth, and Families', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:25082.18 },
  { year:2022, month:2, agency:'Commerce', cat:'Capital Outlays', vendor:'CDW GOVERNMENT INC', amount:438951.44 },
  { year:2022, month:2, agency:'Commerce', cat:'Goods and Services', vendor:'PACIFIC HOSPITAL PRESERVATION', amount:425739.39 },
  { year:2022, month:2, agency:'Commerce', cat:'Goods and Services', vendor:'SEATTLE COLLEGES', amount:105640.28 },
  { year:2022, month:2, agency:'Commerce', cat:'Goods and Services', vendor:'VINE STREET ASSOCIATES LLC', amount:149530.54 },
  { year:2022, month:2, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'KING CO HOUSING & COMM DEV', amount:13730988.98 },
  { year:2022, month:2, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'PIERCE COUNTY HOUSING PROGRAMS', amount:6087569.08 },
  { year:2022, month:2, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH COUNTY HUMAN SERVICES', amount:447762.75 },
  { year:2022, month:2, agency:'Commerce', cat:'Personal Service Contracts', vendor:'MUNICIPAL RESEARCH & SVCS CENTER', amount:244416.67 },
  { year:2022, month:2, agency:'Commerce', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:4428.78 },
  { year:2022, month:2, agency:'Commerce', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:5123.98 },
  { year:2022, month:2, agency:'Corrections', cat:'Capital Outlays', vendor:'MOTOROLA SOLUTIONS INC', amount:35639.48 },
  { year:2022, month:2, agency:'Corrections', cat:'Capital Outlays', vendor:'UNIVERSITY MECHANICAL CONTRACTOR', amount:2858430.59 },
  { year:2022, month:2, agency:'Corrections', cat:'Cost Of Goods Sold', vendor:'US FOODS', amount:63075.28 },
  { year:2022, month:2, agency:'Corrections', cat:'Debt Service', vendor:'BANK OF NEW YORK MELLON  THE', amount:14092.52 },
  { year:2022, month:2, agency:'Corrections', cat:'Goods and Services', vendor:'CARDINAL HEALTH 130 LLC', amount:1945787.08 },
  { year:2022, month:2, agency:'Corrections', cat:'Goods and Services', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:3954914.57 },
  { year:2022, month:2, agency:'Corrections', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1465475.18 },
  { year:2022, month:2, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN BEHAVIORAL HEALTH SYS', amount:1339769.9 },
  { year:2022, month:2, agency:'Corrections', cat:'Personal Service Contracts', vendor:'INTEGRATED SOLUTIONS GROUP LLC', amount:225420.0 },
  { year:2022, month:2, agency:'Corrections', cat:'Personal Service Contracts', vendor:'KMB ARCHITECTS INC PS', amount:20651.5 },
  { year:2022, month:2, agency:'Corrections', cat:'Personal Service Contracts', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:29927.05 },
  { year:2022, month:2, agency:'Corrections', cat:'Travel', vendor:'CHEHALIS TRIBAL ENTERPRISES', amount:7392.0 },
  { year:2022, month:2, agency:'Corrections', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:291210.35 },
  { year:2022, month:2, agency:'Corrections', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:42243.34 },
  { year:2022, month:2, agency:'Ecology', cat:'Capital Outlays', vendor:'CANO ROOFING INC', amount:356324.76 },
  { year:2022, month:2, agency:'Ecology', cat:'Capital Outlays', vendor:'RIGHT SYSTEMS INC', amount:76892.22 },
  { year:2022, month:2, agency:'Ecology', cat:'Capital Outlays', vendor:'US BANK PURCHASING CARD PROGRAM', amount:45868.43 },
  { year:2022, month:2, agency:'Ecology', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:39597.0 },
  { year:2022, month:2, agency:'Ecology', cat:'Goods and Services', vendor:'DOT PROPERTY MANAGEMENT', amount:627461.25 },
  { year:2022, month:2, agency:'Ecology', cat:'Grants, Benefits & Client Services', vendor:'SEATTLE  CITY OF UTIL SOLID WST', amount:84820.95 },
  { year:2022, month:2, agency:'Ecology', cat:'Personal Service Contracts', vendor:'DFW GENERAL ACCOUNT', amount:403664.21 },
  { year:2022, month:2, agency:'Ecology', cat:'Personal Service Contracts', vendor:'RCFB CAPITAL PROJECTS', amount:1494553.49 },
  { year:2022, month:2, agency:'Ecology', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:34903.27 },
  { year:2022, month:2, agency:'Health', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:41766.92 },
  { year:2022, month:2, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'KING CO PUBLIC HEALTH', amount:5783711.58 },
  { year:2022, month:2, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH HEALTH DISTRICT', amount:1572790.72 },
  { year:2022, month:2, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'TACOMA PIERCE COUNTY HEALTH DEPT', amount:11348165.23 },
  { year:2022, month:2, agency:'Health', cat:'Personal Service Contracts', vendor:'COLEHOUR & COHEN INC', amount:8842216.32 },
  { year:2022, month:2, agency:'Health', cat:'Personal Service Contracts', vendor:'DISCOVERY HEALTH MD PLLC', amount:292200.0 },
  { year:2022, month:2, agency:'Health', cat:'Personal Service Contracts', vendor:'OSPI GENERAL FUND 001', amount:10000.0 },
  { year:2022, month:2, agency:'Health', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:50262.14 },
  { year:2022, month:2, agency:'Health', cat:'Travel', vendor:'ENTERPRISE HOLDINGS INC', amount:1661.18 },
  { year:2022, month:2, agency:'Health Care Authority', cat:'Capital Outlays', vendor:'CDW GOVERNMENT INC', amount:178028.34 },
  { year:2022, month:2, agency:'Health Care Authority', cat:'Capital Outlays', vendor:'DES TECHNOLOGY LEASING', amount:2256928.13 },
  { year:2022, month:2, agency:'Health Care Authority', cat:'Goods and Services', vendor:'WASHINGTON HEALTH BENEFIT EXCHNG', amount:21881501.16 },
  { year:2022, month:2, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'AMERIGROUP WASHINGTON INC', amount:12738040.88 },
  { year:2022, month:2, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'MOLINA HEALTHCARE OF WASHINGTON', amount:32850670.88 },
  { year:2022, month:2, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'UNITED HEALTH CARE OF WASHINGTON', amount:7427045.07 },
  { year:2022, month:2, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'MILLIMAN INC', amount:728430.0 },
  { year:2022, month:2, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'SEATTLE CHILDRENS HOSPITAL', amount:443250.0 },
  { year:2022, month:2, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'UNIV OF WA', amount:44250.91 },
  { year:2022, month:2, agency:'Health Care Authority', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:9306.5 },
  { year:2022, month:2, agency:'Health Care Authority', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:6696.23 },
  { year:2022, month:2, agency:'Military Department', cat:'Capital Outlays', vendor:'BURTON CONSTRUCTION INC', amount:112156.19 },
  { year:2022, month:2, agency:'Military Department', cat:'Capital Outlays', vendor:'CONTINUANT  INC', amount:97834.78 },
  { year:2022, month:2, agency:'Military Department', cat:'Capital Outlays', vendor:'FOWLER GENERAL CONSTRUCTION INC', amount:998651.91 },
  { year:2022, month:2, agency:'Military Department', cat:'Goods and Services', vendor:'PUGET SOUND ENERGY INC', amount:263270.87 },
  { year:2022, month:2, agency:'Military Department', cat:'Goods and Services', vendor:'QWEST CORPORATION', amount:2916.24 },
  { year:2022, month:2, agency:'Military Department', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:561007.12 },
  { year:2022, month:2, agency:'Military Department', cat:'Grants, Benefits & Client Services', vendor:'DOH GRANTS', amount:97532.79 },
  { year:2022, month:2, agency:'Military Department', cat:'Grants, Benefits & Client Services', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:10630013.87 },
  { year:2022, month:2, agency:'Military Department', cat:'Personal Service Contracts', vendor:'BREMERTON SCHOOL DISTRICT', amount:107628.2 },
  { year:2022, month:2, agency:'Military Department', cat:'Travel', vendor:'NIELSEN  DOUGLAS LEROY', amount:5605.27 },
  { year:2022, month:2, agency:'Military Department', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:2265.1 },
  { year:2022, month:2, agency:'Natural Resources', cat:'Capital Outlays', vendor:'AMERESCO INC', amount:2291.5 },
  { year:2022, month:2, agency:'Natural Resources', cat:'Goods and Services', vendor:'AERO-FLITE INC', amount:3898814.0 },
  { year:2022, month:2, agency:'Natural Resources', cat:'Goods and Services', vendor:'MOUNTAIN AIR LLC', amount:2130907.0 },
  { year:2022, month:2, agency:'Natural Resources', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:394772.07 },
  { year:2022, month:2, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'ECO DIG LLC', amount:9600.0 },
  { year:2022, month:2, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'TIMMONS GROUP', amount:134088.0 },
  { year:2022, month:2, agency:'Natural Resources', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:16280.98 },
  { year:2022, month:2, agency:'Natural Resources', cat:'Travel', vendor:'MUNZING  DANIELLE R', amount:4936.6 },
  { year:2022, month:2, agency:'Natural Resources', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:84791.92 },
  { year:2022, month:2, agency:'Public Schools', cat:'Capital Outlays', vendor:'HP INC', amount:24850.67 },
  { year:2022, month:2, agency:'Public Schools', cat:'Goods and Services', vendor:'WASHINGTON SCHOOL INFO PROC COOP', amount:750.0 },
  { year:2022, month:2, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'AUBURN SCHOOL DISTRICT 408', amount:318309.85 },
  { year:2022, month:2, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'WALLA WALLA SCHOOL DIST 140', amount:5310236.01 },
  { year:2022, month:2, agency:'Public Schools', cat:'Personal Service Contracts', vendor:'SCHOOLS OUT WASHINGTON', amount:1150000.0 },
  { year:2022, month:2, agency:'Public Schools', cat:'Personal Service Contracts', vendor:'WASHINGTON SCHOOL PRINCIPALS ED', amount:415127.0 },
  { year:2022, month:2, agency:'Public Schools', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:4080.15 },
  { year:2022, month:2, agency:'Public Schools', cat:'Travel', vendor:'WORTHY HOTELS INC', amount:2921.18 },
  { year:2022, month:2, agency:'Recreation and Conservation Office', cat:'Capital Outlays', vendor:'WATERFALL ENGINEERING LLC', amount:6736.32 },
  { year:2022, month:2, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'DES OFFICE FACILITIES', amount:10948.53 },
  { year:2022, month:2, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'ENVIRONMENTAL SYSTEMS RSRCH INST', amount:13200.0 },
  { year:2022, month:2, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'RUDEEN AND ASSOCIATES LLC', amount:44713.5 },
  { year:2022, month:2, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DFW GENERAL ACCOUNT', amount:3704292.56 },
  { year:2022, month:2, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DNR DEPOSIT ACCT', amount:2904086.7 },
  { year:2022, month:2, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'PARKS CAPITAL PROJECTS', amount:99461.0 },
  { year:2022, month:2, agency:'Recreation and Conservation Office', cat:'Personal Service Contracts', vendor:'ANCHOR QEA LLC', amount:102740.67 },
  { year:2022, month:2, agency:'Recreation and Conservation Office', cat:'Personal Service Contracts', vendor:'ECO LOGICAL RESEARCH INC', amount:21209.39 },
  { year:2022, month:2, agency:'Recreation and Conservation Office', cat:'Personal Service Contracts', vendor:'NISQUALLY RIVER FOUNDATION', amount:162630.04 },
  { year:2022, month:2, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:1370.26 },
  { year:2022, month:2, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:1303683.49 },
  { year:2022, month:2, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'PEASE CONSTRUCTION INC', amount:552683.61 },
  { year:2022, month:2, agency:'Social and Health Services', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1717555.99 },
  { year:2022, month:2, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'PUBLIC PARTNERSHIPS LLC', amount:142701430.0 },
  { year:2022, month:2, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'RES-CARE OF WASHINGTON INC.', amount:13640707.54 },
  { year:2022, month:2, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'DES INFORMATION SYSTEMS 422', amount:283930.5 },
  { year:2022, month:2, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'PUBLIC PARTNERSHIPS LLC', amount:6022424.33 },
  { year:2022, month:2, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'UNISYS CORPORATION', amount:326000.0 },
  { year:2022, month:2, agency:'Social and Health Services', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:235420.96 },
  { year:2022, month:2, agency:'Social and Health Services', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:63224.62 },
  { year:2022, month:2, agency:'Social and Health Services', cat:'Travel', vendor:'ZIMMER  PATRICIA JO', amount:3144.34 },
  { year:2022, month:2, agency:'Transportation', cat:'Capital Outlays', vendor:'CLARK CONSTRUCTION LLC', amount:17222469.9 },
  { year:2022, month:2, agency:'Transportation', cat:'Capital Outlays', vendor:'FLATIRON WEST INC THE LANE CONST', amount:2182637.66 },
  { year:2022, month:2, agency:'Transportation', cat:'Capital Outlays', vendor:'GRAHAM CONTRACTING LTD', amount:3156484.7 },
  { year:2022, month:2, agency:'Transportation', cat:'Goods and Services', vendor:'DES RISK MGMT SELF INSUR CLAIM', amount:18812483.0 },
  { year:2022, month:2, agency:'Transportation', cat:'Goods and Services', vendor:'RAINIER INC', amount:4123869.0 },
  { year:2022, month:2, agency:'Transportation', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:3585360.64 },
  { year:2022, month:2, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'KENMORE  CITY OF', amount:636277.0 },
  { year:2022, month:2, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'SHORELINE  CITY OF', amount:146197.39 },
  { year:2022, month:2, agency:'Transportation', cat:'Personal Service Contracts', vendor:'JACOBS ENGINEERING GROUP INC', amount:3611.59 },
  { year:2022, month:2, agency:'Transportation', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:4.75 },
  { year:2022, month:2, agency:'Transportation', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:104125.64 },
  { year:2022, month:3, agency:'Children, Youth, and Families', cat:'Capital Outlays', vendor:'THORNBURG COMPUTER SERVICES LLC', amount:215983.4 },
  { year:2022, month:3, agency:'Children, Youth, and Families', cat:'Debt Service', vendor:'QWEST', amount:42916.0 },
  { year:2022, month:3, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:6595359.48 },
  { year:2022, month:3, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'DES RISK MGMT SELF INSUR CLAIM', amount:77571120.0 },
  { year:2022, month:3, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KING CO FINANCE', amount:2878742.5 },
  { year:2022, month:3, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KUEHG CORP', amount:2831623.96 },
  { year:2022, month:3, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'PUGET SOUND EDUC SVC DIST 121', amount:4875228.39 },
  { year:2022, month:3, agency:'Children, Youth, and Families', cat:'Interagency Reimbursements', vendor:'DSHS FSO INTERAGENCY', amount:3832.5 },
  { year:2022, month:3, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'IMAGINE INSTITUTE  THE', amount:385068.01 },
  { year:2022, month:3, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'WASHINGTON STATE CHILD CARE RES', amount:1822639.13 },
  { year:2022, month:3, agency:'Children, Youth, and Families', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:319648.73 },
  { year:2022, month:3, agency:'Children, Youth, and Families', cat:'Travel', vendor:'FURMAN  ROGER ALLEN', amount:1262.8 },
  { year:2022, month:3, agency:'Children, Youth, and Families', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:27590.7 },
  { year:2022, month:3, agency:'Commerce', cat:'Capital Outlays', vendor:'CDW GOVERNMENT INC', amount:33050.84 },
  { year:2022, month:3, agency:'Commerce', cat:'Capital Outlays', vendor:'PACIFIC HOSPITAL PRESERVATION', amount:281812.34 },
  { year:2022, month:3, agency:'Commerce', cat:'Capital Outlays', vendor:'US BANK PURCHASING CARD PROGRAM', amount:19555.83 },
  { year:2022, month:3, agency:'Commerce', cat:'Goods and Services', vendor:'PACIFIC HOSPITAL PRESERVATION', amount:422499.27 },
  { year:2022, month:3, agency:'Commerce', cat:'Goods and Services', vendor:'SEATTLE COLLEGES', amount:105640.28 },
  { year:2022, month:3, agency:'Commerce', cat:'Goods and Services', vendor:'VINE STREET ASSOCIATES LLC', amount:142064.19 },
  { year:2022, month:3, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'KING CO HOUSING & COMM DEV', amount:11475188.25 },
  { year:2022, month:3, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'PIERCE COUNTY HOUSING PROGRAMS', amount:7146357.54 },
  { year:2022, month:3, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH COUNTY HUMAN SERVICES', amount:8404970.49 },
  { year:2022, month:3, agency:'Commerce', cat:'Personal Service Contracts', vendor:'MUNICIPAL RESEARCH & SVCS CENTER', amount:244416.67 },
  { year:2022, month:3, agency:'Commerce', cat:'Travel', vendor:'DAHLGREN  KARL C', amount:4693.09 },
  { year:2022, month:3, agency:'Commerce', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:4097.94 },
  { year:2022, month:3, agency:'Commerce', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:3835.58 },
  { year:2022, month:3, agency:'Corrections', cat:'Capital Outlays', vendor:'MOTOROLA SOLUTIONS INC', amount:37230.37 },
  { year:2022, month:3, agency:'Corrections', cat:'Capital Outlays', vendor:'UNIVERSITY MECHANICAL CONTRACTOR', amount:1316439.54 },
  { year:2022, month:3, agency:'Corrections', cat:'Debt Service', vendor:'BANK OF NEW YORK MELLON  THE', amount:14092.52 },
  { year:2022, month:3, agency:'Corrections', cat:'Goods and Services', vendor:'CARDINAL HEALTH 130 LLC', amount:1637583.01 },
  { year:2022, month:3, agency:'Corrections', cat:'Goods and Services', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:4214332.38 },
  { year:2022, month:3, agency:'Corrections', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1094872.75 },
  { year:2022, month:3, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN BEHAVIORAL HEALTH SYS', amount:1197241.06 },
  { year:2022, month:3, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'HCA ADMIN ACCOUNTING', amount:2462396.68 },
  { year:2022, month:3, agency:'Corrections', cat:'Personal Service Contracts', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:30673.28 },
  { year:2022, month:3, agency:'Corrections', cat:'Travel', vendor:'CHEHALIS TRIBAL ENTERPRISES', amount:17740.8 },
  { year:2022, month:3, agency:'Corrections', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:299974.13 },
  { year:2022, month:3, agency:'Corrections', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:33089.06 },
  { year:2022, month:3, agency:'Ecology', cat:'Capital Outlays', vendor:'CANO ROOFING INC', amount:270613.79 },
  { year:2022, month:3, agency:'Ecology', cat:'Capital Outlays', vendor:'US BANK PURCHASING CARD PROGRAM', amount:44155.27 },
  { year:2022, month:3, agency:'Ecology', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:999074.45 },
  { year:2022, month:3, agency:'Ecology', cat:'Goods and Services', vendor:'DOT PROPERTY MANAGEMENT', amount:212244.0 },
  { year:2022, month:3, agency:'Ecology', cat:'Grants, Benefits & Client Services', vendor:'SEATTLE  CITY OF UTIL SOLID WST', amount:1523991.39 },
  { year:2022, month:3, agency:'Ecology', cat:'Personal Service Contracts', vendor:'DFW GENERAL ACCOUNT', amount:256321.41 },
  { year:2022, month:3, agency:'Ecology', cat:'Personal Service Contracts', vendor:'RCFB CAPITAL PROJECTS', amount:2191198.24 },
  { year:2022, month:3, agency:'Ecology', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:406825.56 },
  { year:2022, month:3, agency:'Ecology', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:27894.52 },
  { year:2022, month:3, agency:'Health', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:254453.87 },
  { year:2022, month:3, agency:'Health', cat:'Capital Outlays', vendor:'THORNBURG COMPUTER SERVICES LLC', amount:1640588.52 },
  { year:2022, month:3, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'KING CO PUBLIC HEALTH', amount:4298579.75 },
  { year:2022, month:3, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH HEALTH DISTRICT', amount:192206.7 },
  { year:2022, month:3, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'TACOMA PIERCE COUNTY HEALTH DEPT', amount:3316694.02 },
  { year:2022, month:3, agency:'Health', cat:'Personal Service Contracts', vendor:'COLEHOUR & COHEN INC', amount:1271028.86 },
  { year:2022, month:3, agency:'Health', cat:'Personal Service Contracts', vendor:'DISCOVERY HEALTH MD PLLC', amount:1862624.0 },
  { year:2022, month:3, agency:'Health', cat:'Personal Service Contracts', vendor:'OSPI GENERAL FUND 001', amount:18611.57 },
  { year:2022, month:3, agency:'Health', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:55.5 },
  { year:2022, month:3, agency:'Health', cat:'Travel', vendor:'ENTERPRISE HOLDINGS INC', amount:4071.05 },
  { year:2022, month:3, agency:'Health', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:10286.76 },
  { year:2022, month:3, agency:'Health Care Authority', cat:'Goods and Services', vendor:'CLIENT NETWORK SERVICES LLC', amount:6453086.94 },
  { year:2022, month:3, agency:'Health Care Authority', cat:'Goods and Services', vendor:'PUBLIC CONSULTING GROUP INC', amount:69971.0 },
  { year:2022, month:3, agency:'Health Care Authority', cat:'Goods and Services', vendor:'WASHINGTON HEALTH BENEFIT EXCHNG', amount:3699510.86 },
  { year:2022, month:3, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'AMERIGROUP WASHINGTON INC', amount:201042376.08 },
  { year:2022, month:3, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'MOLINA HEALTHCARE OF WASHINGTON', amount:744470572.62 },
  { year:2022, month:3, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'UNITED HEALTH CARE OF WASHINGTON', amount:212638969.49 },
  { year:2022, month:3, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'MILLIMAN INC', amount:922263.75 },
  { year:2022, month:3, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'SEATTLE CHILDRENS HOSPITAL', amount:83534.0 },
  { year:2022, month:3, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'UNIV OF WA', amount:53717.15 },
  { year:2022, month:3, agency:'Health Care Authority', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:4895.62 },
  { year:2022, month:3, agency:'Health Care Authority', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:11894.1 },
  { year:2022, month:3, agency:'Military Department', cat:'Capital Outlays', vendor:'FOWLER GENERAL CONSTRUCTION INC', amount:660559.5 },
  { year:2022, month:3, agency:'Military Department', cat:'Goods and Services', vendor:'PUGET SOUND ENERGY INC', amount:157100.48 },
  { year:2022, month:3, agency:'Military Department', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:613805.83 },
  { year:2022, month:3, agency:'Military Department', cat:'Grants, Benefits & Client Services', vendor:'TELECOMMUNICATION SYSTEMS INC', amount:1835852.98 },
  { year:2022, month:3, agency:'Military Department', cat:'Personal Service Contracts', vendor:'BREMERTON SCHOOL DISTRICT', amount:103361.35 },
  { year:2022, month:3, agency:'Military Department', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:2302.73 },
  { year:2022, month:3, agency:'Natural Resources', cat:'Goods and Services', vendor:'MOUNTAIN AIR LLC', amount:1663109.04 },
  { year:2022, month:3, agency:'Natural Resources', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:649860.25 },
  { year:2022, month:3, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN FOREST MANAGEMENT INC', amount:1100.0 },
  { year:2022, month:3, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'ECO DIG LLC', amount:6985.0 },
  { year:2022, month:3, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'WEST FORK ENVIRONMENTAL INC', amount:22958.76 },
  { year:2022, month:3, agency:'Natural Resources', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:18229.22 },
  { year:2022, month:3, agency:'Natural Resources', cat:'Travel', vendor:'MUNZING  DANIELLE R', amount:3630.64 },
  { year:2022, month:3, agency:'Natural Resources', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:221609.07 },
  { year:2022, month:3, agency:'Public Schools', cat:'Capital Outlays', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:4168.71 },
  { year:2022, month:3, agency:'Public Schools', cat:'Capital Outlays', vendor:'HP INC', amount:7871.91 },
  { year:2022, month:3, agency:'Public Schools', cat:'Goods and Services', vendor:'WASHINGTON SCHOOL INFO PROC COOP', amount:750.0 },
  { year:2022, month:3, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'AUBURN SCHOOL DISTRICT 408', amount:147143.14 },
  { year:2022, month:3, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'FEDERAL WAY PUBLIC SCHOOLS', amount:14289022.69 },
  { year:2022, month:3, agency:'Public Schools', cat:'Personal Service Contracts', vendor:'WASHINGTON SCHOOL PRINCIPALS ED', amount:2046825.0 },
  { year:2022, month:3, agency:'Public Schools', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:3463.16 },
  { year:2022, month:3, agency:'Recreation and Conservation Office', cat:'Capital Outlays', vendor:'KIDDER  JAY S', amount:16967.09 },
  { year:2022, month:3, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'DES OFFICE FACILITIES', amount:10948.53 },
  { year:2022, month:3, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'RUDEEN AND ASSOCIATES LLC', amount:44453.5 },
  { year:2022, month:3, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DFW GENERAL ACCOUNT', amount:2525405.51 },
  { year:2022, month:3, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DNR DEPOSIT ACCT', amount:715696.39 },
  { year:2022, month:3, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'PARKS CAPITAL PROJECTS', amount:625204.55 },
  { year:2022, month:3, agency:'Recreation and Conservation Office', cat:'Personal Service Contracts', vendor:'ANCHOR QEA LLC', amount:36517.43 },
  { year:2022, month:3, agency:'Recreation and Conservation Office', cat:'Personal Service Contracts', vendor:'ECO LOGICAL RESEARCH INC', amount:13671.42 },
  { year:2022, month:3, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:2055.78 },
  { year:2022, month:3, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:418.78 },
  { year:2022, month:3, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:183297.49 },
  { year:2022, month:3, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'LYDIG CONSTRUCTION INC', amount:1260690.43 },
  { year:2022, month:3, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'PEASE CONSTRUCTION INC', amount:167422.92 },
  { year:2022, month:3, agency:'Social and Health Services', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1727430.42 },
  { year:2022, month:3, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'PUBLIC PARTNERSHIPS LLC', amount:143513027.22 },
  { year:2022, month:3, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'RES-CARE OF WASHINGTON INC.', amount:13383542.84 },
  { year:2022, month:3, agency:'Social and Health Services', cat:'Interagency Reimbursements', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:12500.0 },
  { year:2022, month:3, agency:'Social and Health Services', cat:'Interagency Reimbursements', vendor:'HCA ADMIN ACCOUNTING', amount:36170.97 },
  { year:2022, month:3, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'DES INFORMATION SYSTEMS 422', amount:200531.11 },
  { year:2022, month:3, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'MEDEFIS INC', amount:237651.85 },
  { year:2022, month:3, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'PUBLIC PARTNERSHIPS LLC', amount:51760.38 },
  { year:2022, month:3, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'UNISYS CORPORATION', amount:326000.0 },
  { year:2022, month:3, agency:'Social and Health Services', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:261456.92 },
  { year:2022, month:3, agency:'Social and Health Services', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:66134.73 },
  { year:2022, month:3, agency:'Social and Health Services', cat:'Travel', vendor:'ZIMMER  PATRICIA JO', amount:2407.82 },
  { year:2022, month:3, agency:'Transportation', cat:'Capital Outlays', vendor:'CLARK CONSTRUCTION LLC', amount:16940906.79 },
  { year:2022, month:3, agency:'Transportation', cat:'Capital Outlays', vendor:'FLATIRON WEST INC THE LANE CONST', amount:2991014.83 },
  { year:2022, month:3, agency:'Transportation', cat:'Capital Outlays', vendor:'GRAHAM CONTRACTING LTD', amount:18483483.53 },
  { year:2022, month:3, agency:'Transportation', cat:'Debt Service', vendor:'COMMUNICATIONS SUPPLY CORP', amount:28.79 },
  { year:2022, month:3, agency:'Transportation', cat:'Goods and Services', vendor:'RAINIER INC', amount:4127688.87 },
  { year:2022, month:3, agency:'Transportation', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:3797823.65 },
  { year:2022, month:3, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'COVINGTON  CITY OF', amount:6740.9 },
  { year:2022, month:3, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'KENMORE  CITY OF', amount:173130.35 },
  { year:2022, month:3, agency:'Transportation', cat:'Intra-Agency Reimbursements', vendor:'DOT MOTOR VEHICLE ACCOUNT', amount:1812.39 },
  { year:2022, month:3, agency:'Transportation', cat:'Personal Service Contracts', vendor:'JACOBS ENGINEERING GROUP INC', amount:84104.02 },
  { year:2022, month:3, agency:'Transportation', cat:'Personal Service Contracts', vendor:'LIBERUM LLC', amount:186679.25 },
  { year:2022, month:3, agency:'Transportation', cat:'Personal Service Contracts', vendor:'WSP USA INC', amount:62877.1 },
  { year:2022, month:3, agency:'Transportation', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:25561.45 },
  { year:2022, month:3, agency:'Transportation', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:89352.28 },
  { year:2022, month:4, agency:'Children, Youth, and Families', cat:'Capital Outlays', vendor:'THORNBURG COMPUTER SERVICES LLC', amount:1139509.09 },
  { year:2022, month:4, agency:'Children, Youth, and Families', cat:'Debt Service', vendor:'QWEST', amount:7375.16 },
  { year:2022, month:4, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'DSHS FSO INTERAGENCY', amount:2113349.51 },
  { year:2022, month:4, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KING CO FINANCE', amount:5016426.19 },
  { year:2022, month:4, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KUEHG CORP', amount:2177205.13 },
  { year:2022, month:4, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'PUGET SOUND EDUC SVC DIST 121', amount:15503.34 },
  { year:2022, month:4, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'IMAGINE INSTITUTE  THE', amount:51802.49 },
  { year:2022, month:4, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:2284905.46 },
  { year:2022, month:4, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'WASHINGTON STATE CHILD CARE RES', amount:1883006.49 },
  { year:2022, month:4, agency:'Children, Youth, and Families', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:310466.16 },
  { year:2022, month:4, agency:'Children, Youth, and Families', cat:'Travel', vendor:'FURMAN  ROGER ALLEN', amount:1537.76 },
  { year:2022, month:4, agency:'Children, Youth, and Families', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:22654.3 },
  { year:2022, month:4, agency:'Commerce', cat:'Capital Outlays', vendor:'CDW GOVERNMENT INC', amount:71207.63 },
  { year:2022, month:4, agency:'Commerce', cat:'Capital Outlays', vendor:'PACIFIC HOSPITAL PRESERVATION', amount:45037.13 },
  { year:2022, month:4, agency:'Commerce', cat:'Capital Outlays', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1153.8 },
  { year:2022, month:4, agency:'Commerce', cat:'Goods and Services', vendor:'PACIFIC HOSPITAL PRESERVATION', amount:437726.19 },
  { year:2022, month:4, agency:'Commerce', cat:'Goods and Services', vendor:'SEATTLE COLLEGES', amount:105640.28 },
  { year:2022, month:4, agency:'Commerce', cat:'Goods and Services', vendor:'VINE STREET ASSOCIATES LLC', amount:142885.65 },
  { year:2022, month:4, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'KING CO HOUSING & COMM DEV', amount:4145628.06 },
  { year:2022, month:4, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'PIERCE COUNTY HOUSING PROGRAMS', amount:7078660.97 },
  { year:2022, month:4, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH COUNTY HUMAN SERVICES', amount:4819622.31 },
  { year:2022, month:4, agency:'Commerce', cat:'Personal Service Contracts', vendor:'MUNICIPAL RESEARCH & SVCS CENTER', amount:244416.67 },
  { year:2022, month:4, agency:'Commerce', cat:'Travel', vendor:'DAHLGREN  KARL C', amount:1772.79 },
  { year:2022, month:4, agency:'Commerce', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:4213.53 },
  { year:2022, month:4, agency:'Commerce', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:13386.6 },
  { year:2022, month:4, agency:'Corrections', cat:'Capital Outlays', vendor:'MOTOROLA SOLUTIONS INC', amount:6576.71 },
  { year:2022, month:4, agency:'Corrections', cat:'Capital Outlays', vendor:'UNIVERSITY MECHANICAL CONTRACTOR', amount:639146.45 },
  { year:2022, month:4, agency:'Corrections', cat:'Debt Service', vendor:'BANK OF NEW YORK MELLON  THE', amount:14092.52 },
  { year:2022, month:4, agency:'Corrections', cat:'Goods and Services', vendor:'CARDINAL HEALTH 130 LLC', amount:2460661.9 },
  { year:2022, month:4, agency:'Corrections', cat:'Goods and Services', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:4632825.95 },
  { year:2022, month:4, agency:'Corrections', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1093427.53 },
  { year:2022, month:4, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN BEHAVIORAL HEALTH SYS', amount:1102841.84 },
  { year:2022, month:4, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'HCA ADMIN ACCOUNTING', amount:1072953.2 },
  { year:2022, month:4, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'SBCTC FUND 001', amount:4782504.51 },
  { year:2022, month:4, agency:'Corrections', cat:'Personal Service Contracts', vendor:'KMB ARCHITECTS INC PS', amount:51175.0 },
  { year:2022, month:4, agency:'Corrections', cat:'Personal Service Contracts', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:43373.95 },
  { year:2022, month:4, agency:'Corrections', cat:'Travel', vendor:'CHEHALIS TRIBAL ENTERPRISES', amount:21824.0 },
  { year:2022, month:4, agency:'Corrections', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:293053.54 },
  { year:2022, month:4, agency:'Corrections', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:26586.51 },
  { year:2022, month:4, agency:'Ecology', cat:'Capital Outlays', vendor:'CANO ROOFING INC', amount:129583.73 },
  { year:2022, month:4, agency:'Ecology', cat:'Capital Outlays', vendor:'US BANK PURCHASING CARD PROGRAM', amount:317736.19 },
  { year:2022, month:4, agency:'Ecology', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:516147.85 },
  { year:2022, month:4, agency:'Ecology', cat:'Goods and Services', vendor:'DOT PROPERTY MANAGEMENT', amount:212244.0 },
  { year:2022, month:4, agency:'Ecology', cat:'Grants, Benefits & Client Services', vendor:'KING CO NATURAL RESOURCES', amount:807716.3 },
  { year:2022, month:4, agency:'Ecology', cat:'Personal Service Contracts', vendor:'BUREAU OF RECLAMATION', amount:116766.72 },
  { year:2022, month:4, agency:'Ecology', cat:'Personal Service Contracts', vendor:'DFW GENERAL ACCOUNT', amount:29165.76 },
  { year:2022, month:4, agency:'Ecology', cat:'Personal Service Contracts', vendor:'RCFB CAPITAL PROJECTS', amount:2307588.05 },
  { year:2022, month:4, agency:'Ecology', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:182685.17 },
  { year:2022, month:4, agency:'Ecology', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:7085.8 },
  { year:2022, month:4, agency:'Health', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:346121.34 },
  { year:2022, month:4, agency:'Health', cat:'Capital Outlays', vendor:'FORMA CONSTRUCTION COMPANY', amount:282647.37 },
  { year:2022, month:4, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'KING CO PUBLIC HEALTH', amount:29666432.45 },
  { year:2022, month:4, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'TACOMA PIERCE COUNTY HEALTH DEPT', amount:909127.88 },
  { year:2022, month:4, agency:'Health', cat:'Travel', vendor:'ENTERPRISE HOLDINGS INC', amount:2187.83 },
  { year:2022, month:4, agency:'Health Care Authority', cat:'Goods and Services', vendor:'CLIENT NETWORK SERVICES LLC', amount:886747.2 },
  { year:2022, month:4, agency:'Health Care Authority', cat:'Goods and Services', vendor:'PUBLIC CONSULTING GROUP INC', amount:139942.0 },
  { year:2022, month:4, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'AMERIGROUP WASHINGTON INC', amount:104624324.19 },
  { year:2022, month:4, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'MOLINA HEALTHCARE OF WASHINGTON', amount:338886395.81 },
  { year:2022, month:4, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'UNITED HEALTH CARE OF WASHINGTON', amount:102874594.16 },
  { year:2022, month:4, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'MILLIMAN INC', amount:1014840.0 },
  { year:2022, month:4, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'SEATTLE CHILDRENS HOSPITAL', amount:80711.0 },
  { year:2022, month:4, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'UNIV OF WA', amount:469032.0 },
  { year:2022, month:4, agency:'Health Care Authority', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:4751.29 },
  { year:2022, month:4, agency:'Health Care Authority', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:5719.79 },
  { year:2022, month:4, agency:'Military Department', cat:'Capital Outlays', vendor:'FOWLER GENERAL CONSTRUCTION INC', amount:1575668.71 },
  { year:2022, month:4, agency:'Military Department', cat:'Goods and Services', vendor:'PUGET SOUND ENERGY INC', amount:98215.62 },
  { year:2022, month:4, agency:'Military Department', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:817516.71 },
  { year:2022, month:4, agency:'Military Department', cat:'Grants, Benefits & Client Services', vendor:'TELECOMMUNICATION SYSTEMS INC', amount:1738447.07 },
  { year:2022, month:4, agency:'Military Department', cat:'Grants, Benefits & Client Services', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:20988.22 },
  { year:2022, month:4, agency:'Military Department', cat:'Personal Service Contracts', vendor:'ESI ACQUISITION INC', amount:15657.33 },
  { year:2022, month:4, agency:'Military Department', cat:'Personal Service Contracts', vendor:'HDR ENGINEERING INC', amount:148000.0 },
  { year:2022, month:4, agency:'Military Department', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:3421.02 },
  { year:2022, month:4, agency:'Natural Resources', cat:'Capital Outlays', vendor:'AMERESCO INC', amount:103792.78 },
  { year:2022, month:4, agency:'Natural Resources', cat:'Capital Outlays', vendor:'CLARY LONGVIEW LLC', amount:352950.4 },
  { year:2022, month:4, agency:'Natural Resources', cat:'Goods and Services', vendor:'AERO-FLITE INC', amount:11279400.91 },
  { year:2022, month:4, agency:'Natural Resources', cat:'Goods and Services', vendor:'MOUNTAIN AIR LLC', amount:3321028.15 },
  { year:2022, month:4, agency:'Natural Resources', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1000947.37 },
  { year:2022, month:4, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN FOREST MANAGEMENT INC', amount:3100.0 },
  { year:2022, month:4, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'BERNHARD  CHARLES ALLEN', amount:7226.5 },
  { year:2022, month:4, agency:'Natural Resources', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:15673.31 },
  { year:2022, month:4, agency:'Natural Resources', cat:'Travel', vendor:'MUNZING  DANIELLE R', amount:984.82 },
  { year:2022, month:4, agency:'Natural Resources', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:239366.6 },
  { year:2022, month:4, agency:'Public Schools', cat:'Capital Outlays', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:311.92 },
  { year:2022, month:4, agency:'Public Schools', cat:'Capital Outlays', vendor:'HP INC', amount:30151.33 },
  { year:2022, month:4, agency:'Public Schools', cat:'Goods and Services', vendor:'WASHINGTON SCHOOL INFO PROC COOP', amount:146679.39 },
  { year:2022, month:4, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'AUBURN SCHOOL DISTRICT 408', amount:23211.85 },
  { year:2022, month:4, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'FEDERAL WAY PUBLIC SCHOOLS', amount:5362407.3 },
  { year:2022, month:4, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'WALLA WALLA SCHOOL DIST 140', amount:5368379.28 },
  { year:2022, month:4, agency:'Public Schools', cat:'Personal Service Contracts', vendor:'WASHINGTON SCHOOL PRINCIPALS ED', amount:36999.99 },
  { year:2022, month:4, agency:'Public Schools', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:3712.09 },
  { year:2022, month:4, agency:'Public Schools', cat:'Travel', vendor:'WORTHY HOTELS INC', amount:8150.82 },
  { year:2022, month:4, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'DES OFFICE FACILITIES', amount:10948.53 },
  { year:2022, month:4, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'RUDEEN AND ASSOCIATES LLC', amount:46411.5 },
  { year:2022, month:4, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DFW GENERAL ACCOUNT', amount:445005.74 },
  { year:2022, month:4, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DNR DEPOSIT ACCT', amount:23418.56 },
  { year:2022, month:4, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'PARKS CAPITAL PROJECTS', amount:585013.54 },
  { year:2022, month:4, agency:'Recreation and Conservation Office', cat:'Personal Service Contracts', vendor:'ECO LOGICAL RESEARCH INC', amount:14115.14 },
  { year:2022, month:4, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:1518.33 },
  { year:2022, month:4, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1566.41 },
  { year:2022, month:4, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:131409.14 },
  { year:2022, month:4, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'LYDIG CONSTRUCTION INC', amount:1162108.93 },
  { year:2022, month:4, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'PEASE CONSTRUCTION INC', amount:2981313.85 },
  { year:2022, month:4, agency:'Social and Health Services', cat:'Goods and Services', vendor:'KYNDRYL INC', amount:2968883.05 },
  { year:2022, month:4, agency:'Social and Health Services', cat:'Goods and Services', vendor:'OFM CORE FINANCIALS', amount:8767292.78 },
  { year:2022, month:4, agency:'Social and Health Services', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:2313606.17 },
  { year:2022, month:4, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'CONSUMER DIRECT CARE NETWORK WAS', amount:274123.28 },
  { year:2022, month:4, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'PUBLIC PARTNERSHIPS LLC', amount:149016768.41 },
  { year:2022, month:4, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'RES-CARE OF WASHINGTON INC.', amount:13043838.65 },
  { year:2022, month:4, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'CTS SERVICES', amount:589227.23 },
  { year:2022, month:4, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'DES INFORMATION SYSTEMS 422', amount:328937.54 },
  { year:2022, month:4, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'MEDEFIS INC', amount:955820.53 },
  { year:2022, month:4, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'PUBLIC PARTNERSHIPS LLC', amount:3151254.56 },
  { year:2022, month:4, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'UNISYS CORPORATION', amount:326000.0 },
  { year:2022, month:4, agency:'Social and Health Services', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:225214.01 },
  { year:2022, month:4, agency:'Social and Health Services', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:53230.8 },
  { year:2022, month:4, agency:'Social and Health Services', cat:'Travel', vendor:'ZIMMER  PATRICIA JO', amount:4034.99 },
  { year:2022, month:4, agency:'Transportation', cat:'Capital Outlays', vendor:'CLARK CONSTRUCTION LLC', amount:16623542.04 },
  { year:2022, month:4, agency:'Transportation', cat:'Capital Outlays', vendor:'FLATIRON WEST INC THE LANE CONST', amount:3002342.4 },
  { year:2022, month:4, agency:'Transportation', cat:'Capital Outlays', vendor:'GRAHAM CONTRACTING LTD', amount:14829457.58 },
  { year:2022, month:4, agency:'Transportation', cat:'Goods and Services', vendor:'DES RISK MGMT SELF INSUR CLAIM', amount:355318.63 },
  { year:2022, month:4, agency:'Transportation', cat:'Goods and Services', vendor:'RAINIER INC', amount:3505943.05 },
  { year:2022, month:4, agency:'Transportation', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:4613142.38 },
  { year:2022, month:4, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'KENMORE  CITY OF', amount:1100384.42 },
  { year:2022, month:4, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'SHORELINE  CITY OF', amount:1850289.76 },
  { year:2022, month:4, agency:'Transportation', cat:'Intra-Agency Reimbursements', vendor:'DEPARTMENT OF TRANSPORTATION', amount:934.8 },
  { year:2022, month:4, agency:'Transportation', cat:'Personal Service Contracts', vendor:'JACOBS ENGINEERING GROUP INC', amount:115369.51 },
  { year:2022, month:4, agency:'Transportation', cat:'Personal Service Contracts', vendor:'LIBERUM LLC', amount:206663.0 },
  { year:2022, month:4, agency:'Transportation', cat:'Personal Service Contracts', vendor:'WSP USA INC', amount:61937.12 },
  { year:2022, month:4, agency:'Transportation', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:7289.36 },
  { year:2022, month:4, agency:'Transportation', cat:'Travel', vendor:'OLYMPIC SUITES INC', amount:9263.84 },
  { year:2022, month:4, agency:'Transportation', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:102889.55 },
  { year:2022, month:5, agency:'Children, Youth, and Families', cat:'Capital Outlays', vendor:'LINCOLN CONSTRUCTION INC', amount:339919.9 },
  { year:2022, month:5, agency:'Children, Youth, and Families', cat:'Capital Outlays', vendor:'THORNBURG COMPUTER SERVICES LLC', amount:3603.06 },
  { year:2022, month:5, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:421692.25 },
  { year:2022, month:5, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'DSHS FSO INTERAGENCY', amount:753436.7 },
  { year:2022, month:5, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KING CO FINANCE', amount:2455356.94 },
  { year:2022, month:5, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KUEHG CORP', amount:8906974.66 },
  { year:2022, month:5, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'PUGET SOUND EDUC SVC DIST 121', amount:3605431.54 },
  { year:2022, month:5, agency:'Children, Youth, and Families', cat:'Interagency Reimbursements', vendor:'DSHS FSO INTERAGENCY', amount:1505.0 },
  { year:2022, month:5, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'IMAGINE INSTITUTE  THE', amount:144302.13 },
  { year:2022, month:5, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'WASHINGTON STATE CHILD CARE RES', amount:2123907.6 },
  { year:2022, month:5, agency:'Children, Youth, and Families', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:293449.97 },
  { year:2022, month:5, agency:'Children, Youth, and Families', cat:'Travel', vendor:'FURMAN  ROGER ALLEN', amount:1950.48 },
  { year:2022, month:5, agency:'Children, Youth, and Families', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:38590.74 },
  { year:2022, month:5, agency:'Commerce', cat:'Capital Outlays', vendor:'CDW GOVERNMENT INC', amount:90106.01 },
  { year:2022, month:5, agency:'Commerce', cat:'Capital Outlays', vendor:'US BANK PURCHASING CARD PROGRAM', amount:16449.07 },
  { year:2022, month:5, agency:'Commerce', cat:'Goods and Services', vendor:'PACIFIC HOSPITAL PRESERVATION', amount:422214.55 },
  { year:2022, month:5, agency:'Commerce', cat:'Goods and Services', vendor:'SEATTLE COLLEGES', amount:105640.28 },
  { year:2022, month:5, agency:'Commerce', cat:'Goods and Services', vendor:'VINE STREET ASSOCIATES LLC', amount:142693.14 },
  { year:2022, month:5, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'KING CO HOUSING & COMM DEV', amount:40804494.95 },
  { year:2022, month:5, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'PIERCE COUNTY HOUSING PROGRAMS', amount:6436764.3 },
  { year:2022, month:5, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH COUNTY HUMAN SERVICES', amount:981877.23 },
  { year:2022, month:5, agency:'Commerce', cat:'Personal Service Contracts', vendor:'MUNICIPAL RESEARCH & SVCS CENTER', amount:244416.67 },
  { year:2022, month:5, agency:'Commerce', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:3683.21 },
  { year:2022, month:5, agency:'Commerce', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:11232.18 },
  { year:2022, month:5, agency:'Corrections', cat:'Capital Outlays', vendor:'MOTOROLA SOLUTIONS INC', amount:14207.17 },
  { year:2022, month:5, agency:'Corrections', cat:'Capital Outlays', vendor:'UNIVERSITY MECHANICAL CONTRACTOR', amount:743732.37 },
  { year:2022, month:5, agency:'Corrections', cat:'Debt Service', vendor:'BANK OF NEW YORK MELLON  THE', amount:14092.52 },
  { year:2022, month:5, agency:'Corrections', cat:'Goods and Services', vendor:'CARDINAL HEALTH 130 LLC', amount:771386.47 },
  { year:2022, month:5, agency:'Corrections', cat:'Goods and Services', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:3599113.66 },
  { year:2022, month:5, agency:'Corrections', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1160668.48 },
  { year:2022, month:5, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN BEHAVIORAL HEALTH SYS', amount:316645.63 },
  { year:2022, month:5, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'HCA ADMIN ACCOUNTING', amount:1123343.53 },
  { year:2022, month:5, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'SBCTC FUND 001', amount:1594168.17 },
  { year:2022, month:5, agency:'Corrections', cat:'Personal Service Contracts', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:58573.21 },
  { year:2022, month:5, agency:'Corrections', cat:'Travel', vendor:'CHEHALIS TRIBAL ENTERPRISES', amount:16368.0 },
  { year:2022, month:5, agency:'Corrections', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:296556.67 },
  { year:2022, month:5, agency:'Corrections', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:34603.58 },
  { year:2022, month:5, agency:'Ecology', cat:'Capital Outlays', vendor:'CANO ROOFING INC', amount:177898.11 },
  { year:2022, month:5, agency:'Ecology', cat:'Capital Outlays', vendor:'US BANK PURCHASING CARD PROGRAM', amount:107236.6 },
  { year:2022, month:5, agency:'Ecology', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:598012.21 },
  { year:2022, month:5, agency:'Ecology', cat:'Goods and Services', vendor:'DOT PROPERTY MANAGEMENT', amount:212244.0 },
  { year:2022, month:5, agency:'Ecology', cat:'Grants, Benefits & Client Services', vendor:'SEATTLE  CITY OF UTIL SOLID WST', amount:8795804.11 },
  { year:2022, month:5, agency:'Ecology', cat:'Personal Service Contracts', vendor:'BUREAU OF RECLAMATION', amount:52204.81 },
  { year:2022, month:5, agency:'Ecology', cat:'Personal Service Contracts', vendor:'DFW GENERAL ACCOUNT', amount:375055.79 },
  { year:2022, month:5, agency:'Ecology', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:122858.27 },
  { year:2022, month:5, agency:'Ecology', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:49724.37 },
  { year:2022, month:5, agency:'Health', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:470312.76 },
  { year:2022, month:5, agency:'Health', cat:'Capital Outlays', vendor:'FORMA CONSTRUCTION COMPANY', amount:46032.14 },
  { year:2022, month:5, agency:'Health', cat:'Goods and Services', vendor:'ACI FEDERAL', amount:4508910.61 },
  { year:2022, month:5, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'KING CO PUBLIC HEALTH', amount:6537460.03 },
  { year:2022, month:5, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH HEALTH DISTRICT', amount:1926826.73 },
  { year:2022, month:5, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'TACOMA PIERCE COUNTY HEALTH DEPT', amount:8499049.46 },
  { year:2022, month:5, agency:'Health', cat:'Personal Service Contracts', vendor:'COLEHOUR & COHEN INC', amount:7301680.37 },
  { year:2022, month:5, agency:'Health', cat:'Personal Service Contracts', vendor:'DISCOVERY HEALTH MD PLLC', amount:939040.0 },
  { year:2022, month:5, agency:'Health', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:93982.66 },
  { year:2022, month:5, agency:'Health', cat:'Travel', vendor:'ENTERPRISE HOLDINGS INC', amount:2588.5 },
  { year:2022, month:5, agency:'Health', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:754.4 },
  { year:2022, month:5, agency:'Health Care Authority', cat:'Goods and Services', vendor:'CLIENT NETWORK SERVICES LLC', amount:6364520.86 },
  { year:2022, month:5, agency:'Health Care Authority', cat:'Goods and Services', vendor:'WASHINGTON HEALTH BENEFIT EXCHNG', amount:4607289.02 },
  { year:2022, month:5, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'AMERIGROUP WASHINGTON INC', amount:11205927.34 },
  { year:2022, month:5, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'MOLINA HEALTHCARE OF WASHINGTON', amount:22343287.73 },
  { year:2022, month:5, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'UNITED HEALTH CARE OF WASHINGTON', amount:2817945.54 },
  { year:2022, month:5, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'MILLIMAN INC', amount:1093657.5 },
  { year:2022, month:5, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'SEATTLE CHILDRENS HOSPITAL', amount:299593.0 },
  { year:2022, month:5, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'UNIV OF WA', amount:88235.58 },
  { year:2022, month:5, agency:'Health Care Authority', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:684.82 },
  { year:2022, month:5, agency:'Military Department', cat:'Goods and Services', vendor:'PUGET SOUND ENERGY INC', amount:170829.92 },
  { year:2022, month:5, agency:'Military Department', cat:'Goods and Services', vendor:'QWEST CORPORATION', amount:2380049.52 },
  { year:2022, month:5, agency:'Military Department', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:250225.27 },
  { year:2022, month:5, agency:'Military Department', cat:'Grants, Benefits & Client Services', vendor:'TELECOMMUNICATION SYSTEMS INC', amount:914972.17 },
  { year:2022, month:5, agency:'Military Department', cat:'Personal Service Contracts', vendor:'BREMERTON SCHOOL DISTRICT', amount:215225.4 },
  { year:2022, month:5, agency:'Military Department', cat:'Travel', vendor:'NIELSEN  DOUGLAS LEROY', amount:4166.94 },
  { year:2022, month:5, agency:'Natural Resources', cat:'Capital Outlays', vendor:'AMERESCO INC', amount:170043.09 },
  { year:2022, month:5, agency:'Natural Resources', cat:'Capital Outlays', vendor:'CLARY LONGVIEW LLC', amount:875283.33 },
  { year:2022, month:5, agency:'Natural Resources', cat:'Goods and Services', vendor:'AERO-FLITE INC', amount:3534651.57 },
  { year:2022, month:5, agency:'Natural Resources', cat:'Goods and Services', vendor:'MOUNTAIN AIR LLC', amount:9960.0 },
  { year:2022, month:5, agency:'Natural Resources', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:356651.67 },
  { year:2022, month:5, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN FOREST MANAGEMENT INC', amount:900.0 },
  { year:2022, month:5, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'BERNHARD  CHARLES ALLEN', amount:42620.0 },
  { year:2022, month:5, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'ECO DIG LLC', amount:1040.0 },
  { year:2022, month:5, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'MANKOWSKI ENVIRONMENTAL LLC', amount:6709.65 },
  { year:2022, month:5, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'TIMMONS GROUP', amount:195.0 },
  { year:2022, month:5, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'WEST FORK ENVIRONMENTAL INC', amount:22957.22 },
  { year:2022, month:5, agency:'Natural Resources', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:17077.58 },
  { year:2022, month:5, agency:'Natural Resources', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:136033.28 },
  { year:2022, month:5, agency:'Public Schools', cat:'Capital Outlays', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:431.04 },
  { year:2022, month:5, agency:'Public Schools', cat:'Capital Outlays', vendor:'HP INC', amount:144.41 },
  { year:2022, month:5, agency:'Public Schools', cat:'Goods and Services', vendor:'UNIVERSITY OF WISCONSIN', amount:201450.0 },
  { year:2022, month:5, agency:'Public Schools', cat:'Goods and Services', vendor:'WASHINGTON SCHOOL INFO PROC COOP', amount:750.0 },
  { year:2022, month:5, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'AUBURN SCHOOL DISTRICT 408', amount:11103210.2 },
  { year:2022, month:5, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'FEDERAL WAY PUBLIC SCHOOLS', amount:9685.33 },
  { year:2022, month:5, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'WALLA WALLA SCHOOL DIST 140', amount:6295345.68 },
  { year:2022, month:5, agency:'Public Schools', cat:'Personal Service Contracts', vendor:'WASHINGTON SCHOOL PRINCIPALS ED', amount:50610.0 },
  { year:2022, month:5, agency:'Public Schools', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:3844.83 },
  { year:2022, month:5, agency:'Public Schools', cat:'Travel', vendor:'WORTHY HOTELS INC', amount:1194.47 },
  { year:2022, month:5, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'DES OFFICE FACILITIES', amount:10948.53 },
  { year:2022, month:5, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'ENVIRONMENTAL SYSTEMS RSRCH INST', amount:19800.0 },
  { year:2022, month:5, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'RUDEEN AND ASSOCIATES LLC', amount:43760.0 },
  { year:2022, month:5, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DFW GENERAL ACCOUNT', amount:1698376.67 },
  { year:2022, month:5, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DNR DEPOSIT ACCT', amount:11035.84 },
  { year:2022, month:5, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'PARKS CAPITAL PROJECTS', amount:101337.82 },
  { year:2022, month:5, agency:'Recreation and Conservation Office', cat:'Personal Service Contracts', vendor:'ECO LOGICAL RESEARCH INC', amount:16717.28 },
  { year:2022, month:5, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:1861.2 },
  { year:2022, month:5, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'DOTTS  SANDRA RAE', amount:1311.96 },
  { year:2022, month:5, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:222524.45 },
  { year:2022, month:5, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'LYDIG CONSTRUCTION INC', amount:1638555.14 },
  { year:2022, month:5, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'PEASE CONSTRUCTION INC', amount:1277819.73 },
  { year:2022, month:5, agency:'Social and Health Services', cat:'Goods and Services', vendor:'KYNDRYL INC', amount:2877196.84 },
  { year:2022, month:5, agency:'Social and Health Services', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:2621805.26 },
  { year:2022, month:5, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'CONSUMER DIRECT CARE NETWORK WAS', amount:304205.04 },
  { year:2022, month:5, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'PUBLIC PARTNERSHIPS LLC', amount:145300126.15 },
  { year:2022, month:5, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'RES-CARE OF WASHINGTON INC.', amount:12979421.69 },
  { year:2022, month:5, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'CTS SERVICES', amount:1690173.08 },
  { year:2022, month:5, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'DES INFORMATION SYSTEMS 422', amount:178472.05 },
  { year:2022, month:5, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'PUBLIC PARTNERSHIPS LLC', amount:3040956.64 },
  { year:2022, month:5, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'UNISYS CORPORATION', amount:326000.0 },
  { year:2022, month:5, agency:'Social and Health Services', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:233986.9 },
  { year:2022, month:5, agency:'Social and Health Services', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:57723.61 },
  { year:2022, month:5, agency:'Social and Health Services', cat:'Travel', vendor:'ZIMMER  PATRICIA JO', amount:705.52 },
  { year:2022, month:5, agency:'Transportation', cat:'Capital Outlays', vendor:'CLARK CONSTRUCTION LLC', amount:13509773.42 },
  { year:2022, month:5, agency:'Transportation', cat:'Capital Outlays', vendor:'FLATIRON WEST INC THE LANE CONST', amount:7505635.61 },
  { year:2022, month:5, agency:'Transportation', cat:'Capital Outlays', vendor:'GRAHAM CONTRACTING LTD', amount:12897363.97 },
  { year:2022, month:5, agency:'Transportation', cat:'Goods and Services', vendor:'RAINIER INC', amount:1978249.83 },
  { year:2022, month:5, agency:'Transportation', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:4568491.96 },
  { year:2022, month:5, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'COVINGTON  CITY OF', amount:3559647.3 },
  { year:2022, month:5, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'KENMORE  CITY OF', amount:90412.9 },
  { year:2022, month:5, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'SHORELINE  CITY OF', amount:1640878.47 },
  { year:2022, month:5, agency:'Transportation', cat:'Intra-Agency Reimbursements', vendor:'DEPARTMENT OF TRANSPORTATION', amount:6548.98 },
  { year:2022, month:5, agency:'Transportation', cat:'Personal Service Contracts', vendor:'JACOBS ENGINEERING GROUP INC', amount:103637.55 },
  { year:2022, month:5, agency:'Transportation', cat:'Personal Service Contracts', vendor:'LIBERUM LLC', amount:212990.5 },
  { year:2022, month:5, agency:'Transportation', cat:'Personal Service Contracts', vendor:'WSP USA INC', amount:30937.7 },
  { year:2022, month:5, agency:'Transportation', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:77829.46 },
  { year:2022, month:6, agency:'Children, Youth, and Families', cat:'Capital Outlays', vendor:'THORNBURG COMPUTER SERVICES LLC', amount:94575.49 },
  { year:2022, month:6, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:6449313.86 },
  { year:2022, month:6, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'DSHS FSO INTERAGENCY', amount:369300.81 },
  { year:2022, month:6, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KING CO FINANCE', amount:2457910.51 },
  { year:2022, month:6, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KUEHG CORP', amount:2278457.59 },
  { year:2022, month:6, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'PUGET SOUND EDUC SVC DIST 121', amount:3641952.63 },
  { year:2022, month:6, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'IMAGINE INSTITUTE  THE', amount:230133.7 },
  { year:2022, month:6, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'WASHINGTON STATE CHILD CARE RES', amount:2180046.08 },
  { year:2022, month:6, agency:'Children, Youth, and Families', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:312956.23 },
  { year:2022, month:6, agency:'Children, Youth, and Families', cat:'Travel', vendor:'FURMAN  ROGER ALLEN', amount:831.04 },
  { year:2022, month:6, agency:'Children, Youth, and Families', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:49311.23 },
  { year:2022, month:6, agency:'Commerce', cat:'Capital Outlays', vendor:'CDW GOVERNMENT INC', amount:8199.31 },
  { year:2022, month:6, agency:'Commerce', cat:'Capital Outlays', vendor:'US BANK PURCHASING CARD PROGRAM', amount:6016.41 },
  { year:2022, month:6, agency:'Commerce', cat:'Goods and Services', vendor:'PACIFIC HOSPITAL PRESERVATION', amount:422291.27 },
  { year:2022, month:6, agency:'Commerce', cat:'Goods and Services', vendor:'SEATTLE COLLEGES', amount:105640.28 },
  { year:2022, month:6, agency:'Commerce', cat:'Goods and Services', vendor:'VINE STREET ASSOCIATES LLC', amount:135642.42 },
  { year:2022, month:6, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'KING CO HOUSING & COMM DEV', amount:16327939.98 },
  { year:2022, month:6, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'PIERCE COUNTY HOUSING PROGRAMS', amount:4366126.34 },
  { year:2022, month:6, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH COUNTY HUMAN SERVICES', amount:6721525.11 },
  { year:2022, month:6, agency:'Commerce', cat:'Personal Service Contracts', vendor:'MUNICIPAL RESEARCH & SVCS CENTER', amount:244416.67 },
  { year:2022, month:6, agency:'Commerce', cat:'Personal Service Contracts', vendor:'WASHINGTON TOURISM ALLIANCE', amount:1455000.0 },
  { year:2022, month:6, agency:'Commerce', cat:'Travel', vendor:'DAHLGREN  KARL C', amount:4057.11 },
  { year:2022, month:6, agency:'Commerce', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:6261.08 },
  { year:2022, month:6, agency:'Commerce', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:8766.3 },
  { year:2022, month:6, agency:'Corrections', cat:'Capital Outlays', vendor:'MOTOROLA SOLUTIONS INC', amount:1103.33 },
  { year:2022, month:6, agency:'Corrections', cat:'Capital Outlays', vendor:'NORTHEAST ELECTRIC LLC', amount:103244.26 },
  { year:2022, month:6, agency:'Corrections', cat:'Capital Outlays', vendor:'UNIVERSITY MECHANICAL CONTRACTOR', amount:400920.14 },
  { year:2022, month:6, agency:'Corrections', cat:'Debt Service', vendor:'BANK OF NEW YORK MELLON  THE', amount:14092.52 },
  { year:2022, month:6, agency:'Corrections', cat:'Goods and Services', vendor:'CARDINAL HEALTH 130 LLC', amount:1376755.19 },
  { year:2022, month:6, agency:'Corrections', cat:'Goods and Services', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:3552927.66 },
  { year:2022, month:6, agency:'Corrections', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:899343.36 },
  { year:2022, month:6, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN BEHAVIORAL HEALTH SYS', amount:2155000.04 },
  { year:2022, month:6, agency:'Corrections', cat:'Personal Service Contracts', vendor:'KMB ARCHITECTS INC PS', amount:139290.45 },
  { year:2022, month:6, agency:'Corrections', cat:'Personal Service Contracts', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:54929.42 },
  { year:2022, month:6, agency:'Corrections', cat:'Travel', vendor:'CHEHALIS TRIBAL ENTERPRISES', amount:29462.4 },
  { year:2022, month:6, agency:'Corrections', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:294768.49 },
  { year:2022, month:6, agency:'Corrections', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:35014.34 },
  { year:2022, month:6, agency:'Ecology', cat:'Capital Outlays', vendor:'CANO ROOFING INC', amount:60601.21 },
  { year:2022, month:6, agency:'Ecology', cat:'Capital Outlays', vendor:'US BANK PURCHASING CARD PROGRAM', amount:139554.95 },
  { year:2022, month:6, agency:'Ecology', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:536082.87 },
  { year:2022, month:6, agency:'Ecology', cat:'Goods and Services', vendor:'DOT PROPERTY MANAGEMENT', amount:212244.0 },
  { year:2022, month:6, agency:'Ecology', cat:'Grants, Benefits & Client Services', vendor:'SEATTLE  CITY OF UTIL SOLID WST', amount:27384958.2 },
  { year:2022, month:6, agency:'Ecology', cat:'Personal Service Contracts', vendor:'DFW GENERAL ACCOUNT', amount:5868.04 },
  { year:2022, month:6, agency:'Ecology', cat:'Personal Service Contracts', vendor:'RCFB CAPITAL PROJECTS', amount:3509779.15 },
  { year:2022, month:6, agency:'Ecology', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:177088.44 },
  { year:2022, month:6, agency:'Ecology', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:74835.74 },
  { year:2022, month:6, agency:'Health', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:301645.33 },
  { year:2022, month:6, agency:'Health', cat:'Goods and Services', vendor:'ACI FEDERAL', amount:1028706.2 },
  { year:2022, month:6, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'KING CO PUBLIC HEALTH', amount:801230.47 },
  { year:2022, month:6, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH HEALTH DISTRICT', amount:1470928.3 },
  { year:2022, month:6, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'TACOMA PIERCE COUNTY HEALTH DEPT', amount:356380.95 },
  { year:2022, month:6, agency:'Health', cat:'Personal Service Contracts', vendor:'COLEHOUR & COHEN INC', amount:5147774.58 },
  { year:2022, month:6, agency:'Health', cat:'Personal Service Contracts', vendor:'DISCOVERY HEALTH MD PLLC', amount:1367994.5 },
  { year:2022, month:6, agency:'Health', cat:'Personal Service Contracts', vendor:'OSPI GENERAL FUND 001', amount:518259.79 },
  { year:2022, month:6, agency:'Health', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:90094.4 },
  { year:2022, month:6, agency:'Health', cat:'Travel', vendor:'ENTERPRISE HOLDINGS INC', amount:2890.17 },
  { year:2022, month:6, agency:'Health', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:7536.46 },
  { year:2022, month:6, agency:'Health Care Authority', cat:'Goods and Services', vendor:'CLIENT NETWORK SERVICES LLC', amount:4376027.17 },
  { year:2022, month:6, agency:'Health Care Authority', cat:'Goods and Services', vendor:'PUBLIC CONSULTING GROUP INC', amount:15387313.0 },
  { year:2022, month:6, agency:'Health Care Authority', cat:'Goods and Services', vendor:'WASHINGTON HEALTH BENEFIT EXCHNG', amount:3140719.52 },
  { year:2022, month:6, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'AMERIGROUP WASHINGTON INC', amount:200240960.41 },
  { year:2022, month:6, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'MOLINA HEALTHCARE OF WASHINGTON', amount:723043889.71 },
  { year:2022, month:6, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'UNITED HEALTH CARE OF WASHINGTON', amount:213220754.73 },
  { year:2022, month:6, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'MILLIMAN INC', amount:1983327.5 },
  { year:2022, month:6, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'SEATTLE CHILDRENS HOSPITAL', amount:214044.0 },
  { year:2022, month:6, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'UNIV OF WA', amount:761968.43 },
  { year:2022, month:6, agency:'Health Care Authority', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:5931.79 },
  { year:2022, month:6, agency:'Military Department', cat:'Capital Outlays', vendor:'BURTON CONSTRUCTION INC', amount:528214.36 },
  { year:2022, month:6, agency:'Military Department', cat:'Capital Outlays', vendor:'FOWLER GENERAL CONSTRUCTION INC', amount:2139394.13 },
  { year:2022, month:6, agency:'Military Department', cat:'Goods and Services', vendor:'PUGET SOUND ENERGY INC', amount:83106.62 },
  { year:2022, month:6, agency:'Military Department', cat:'Goods and Services', vendor:'QWEST CORPORATION', amount:2842.19 },
  { year:2022, month:6, agency:'Military Department', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:289692.14 },
  { year:2022, month:6, agency:'Military Department', cat:'Grants, Benefits & Client Services', vendor:'DOH GRANTS', amount:61502.58 },
  { year:2022, month:6, agency:'Military Department', cat:'Grants, Benefits & Client Services', vendor:'TELECOMMUNICATION SYSTEMS INC', amount:914972.17 },
  { year:2022, month:6, agency:'Military Department', cat:'Grants, Benefits & Client Services', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:11711.24 },
  { year:2022, month:6, agency:'Military Department', cat:'Personal Service Contracts', vendor:'BREMERTON SCHOOL DISTRICT', amount:98422.77 },
  { year:2022, month:6, agency:'Military Department', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:36207.7 },
  { year:2022, month:6, agency:'Military Department', cat:'Travel', vendor:'NIELSEN  DOUGLAS LEROY', amount:3937.8 },
  { year:2022, month:6, agency:'Natural Resources', cat:'Capital Outlays', vendor:'CLARY LONGVIEW LLC', amount:891599.69 },
  { year:2022, month:6, agency:'Natural Resources', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:129494.76 },
  { year:2022, month:6, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN FOREST MANAGEMENT INC', amount:28398.91 },
  { year:2022, month:6, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'BERNHARD  CHARLES ALLEN', amount:1714.5 },
  { year:2022, month:6, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'ECO DIG LLC', amount:31612.0 },
  { year:2022, month:6, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'WEST FORK ENVIRONMENTAL INC', amount:19950.96 },
  { year:2022, month:6, agency:'Natural Resources', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:12943.49 },
  { year:2022, month:6, agency:'Natural Resources', cat:'Travel', vendor:'MUNZING  DANIELLE R', amount:367.44 },
  { year:2022, month:6, agency:'Natural Resources', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:18491.37 },
  { year:2022, month:6, agency:'Public Schools', cat:'Capital Outlays', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:3147.85 },
  { year:2022, month:6, agency:'Public Schools', cat:'Capital Outlays', vendor:'HP INC', amount:25799.8 },
  { year:2022, month:6, agency:'Public Schools', cat:'Goods and Services', vendor:'UNIVERSITY OF WISCONSIN', amount:2460000.0 },
  { year:2022, month:6, agency:'Public Schools', cat:'Goods and Services', vendor:'WASHINGTON SCHOOL INFO PROC COOP', amount:750.0 },
  { year:2022, month:6, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'WALLA WALLA SCHOOL DIST 140', amount:3894790.9 },
  { year:2022, month:6, agency:'Public Schools', cat:'Personal Service Contracts', vendor:'SCHOOLS OUT WASHINGTON', amount:50000.0 },
  { year:2022, month:6, agency:'Public Schools', cat:'Personal Service Contracts', vendor:'WASHINGTON SCHOOL PRINCIPALS ED', amount:2018360.0 },
  { year:2022, month:6, agency:'Public Schools', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:4148.84 },
  { year:2022, month:6, agency:'Recreation and Conservation Office', cat:'Capital Outlays', vendor:'WARRANTY PLUS SERVICE CTR INC', amount:15056.69 },
  { year:2022, month:6, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'DES OFFICE FACILITIES', amount:10948.53 },
  { year:2022, month:6, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'RUDEEN AND ASSOCIATES LLC', amount:34160.5 },
  { year:2022, month:6, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DFW GENERAL ACCOUNT', amount:1575958.13 },
  { year:2022, month:6, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DNR DEPOSIT ACCT', amount:11574.93 },
  { year:2022, month:6, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'PARKS CAPITAL PROJECTS', amount:259411.88 },
  { year:2022, month:6, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:1583.94 },
  { year:2022, month:6, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'DOTTS  SANDRA RAE', amount:1196.39 },
  { year:2022, month:6, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:2271869.18 },
  { year:2022, month:6, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'LYDIG CONSTRUCTION INC', amount:659144.48 },
  { year:2022, month:6, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'PEASE CONSTRUCTION INC', amount:1221493.5 },
  { year:2022, month:6, agency:'Social and Health Services', cat:'Goods and Services', vendor:'KYNDRYL INC', amount:3163487.48 },
  { year:2022, month:6, agency:'Social and Health Services', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:2494719.92 },
  { year:2022, month:6, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'CONSUMER DIRECT CARE NETWORK WAS', amount:550764.33 },
  { year:2022, month:6, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'PUBLIC PARTNERSHIPS LLC', amount:148083090.55 },
  { year:2022, month:6, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'RES-CARE OF WASHINGTON INC.', amount:12723748.61 },
  { year:2022, month:6, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'CTS SERVICES', amount:737870.38 },
  { year:2022, month:6, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'DES INFORMATION SYSTEMS 422', amount:218365.6 },
  { year:2022, month:6, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'MEDEFIS INC', amount:2373814.73 },
  { year:2022, month:6, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'PUBLIC PARTNERSHIPS LLC', amount:3363809.23 },
  { year:2022, month:6, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'UNISYS CORPORATION', amount:326000.0 },
  { year:2022, month:6, agency:'Social and Health Services', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:248061.92 },
  { year:2022, month:6, agency:'Social and Health Services', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:93486.33 },
  { year:2022, month:6, agency:'Social and Health Services', cat:'Travel', vendor:'ZIMMER  PATRICIA JO', amount:3101.34 },
  { year:2022, month:6, agency:'Transportation', cat:'Capital Outlays', vendor:'CLARK CONSTRUCTION LLC', amount:17441066.32 },
  { year:2022, month:6, agency:'Transportation', cat:'Capital Outlays', vendor:'FLATIRON WEST INC THE LANE CONST', amount:16425199.47 },
  { year:2022, month:6, agency:'Transportation', cat:'Capital Outlays', vendor:'GRAHAM CONTRACTING LTD', amount:13948977.47 },
  { year:2022, month:6, agency:'Transportation', cat:'Debt Service', vendor:'CHELAN COUNTY -PUD 1', amount:191.76 },
  { year:2022, month:6, agency:'Transportation', cat:'Goods and Services', vendor:'DES RISK MGMT SELF INSUR CLAIM', amount:257511.23 },
  { year:2022, month:6, agency:'Transportation', cat:'Goods and Services', vendor:'RAINIER INC', amount:3958231.88 },
  { year:2022, month:6, agency:'Transportation', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:4254939.92 },
  { year:2022, month:6, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'COVINGTON  CITY OF', amount:1570572.43 },
  { year:2022, month:6, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'KENMORE  CITY OF', amount:2043346.63 },
  { year:2022, month:6, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'SHORELINE  CITY OF', amount:103780.71 },
  { year:2022, month:6, agency:'Transportation', cat:'Intra-Agency Reimbursements', vendor:'DEPARTMENT OF TRANSPORTATION', amount:7514.25 },
  { year:2022, month:6, agency:'Transportation', cat:'Intra-Agency Reimbursements', vendor:'DOT MOTOR VEHICLE ACCOUNT', amount:440.52 },
  { year:2022, month:6, agency:'Transportation', cat:'Personal Service Contracts', vendor:'JACOBS ENGINEERING GROUP INC', amount:188760.73 },
  { year:2022, month:6, agency:'Transportation', cat:'Personal Service Contracts', vendor:'LIBERUM LLC', amount:457955.0 },
  { year:2022, month:6, agency:'Transportation', cat:'Personal Service Contracts', vendor:'WSP USA INC', amount:43077.54 },
  { year:2022, month:6, agency:'Transportation', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:5422.62 },
  { year:2022, month:6, agency:'Transportation', cat:'Travel', vendor:'OLYMPIC SUITES INC', amount:8933.79 },
  { year:2022, month:6, agency:'Transportation', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:66356.15 },
  { year:2022, month:7, agency:'Children, Youth, and Families', cat:'Capital Outlays', vendor:'LINCOLN CONSTRUCTION INC', amount:254260.17 },
  { year:2022, month:7, agency:'Children, Youth, and Families', cat:'Capital Outlays', vendor:'THORNBURG COMPUTER SERVICES LLC', amount:51272.39 },
  { year:2022, month:7, agency:'Children, Youth, and Families', cat:'Debt Service', vendor:'QWEST', amount:47359.9 },
  { year:2022, month:7, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:3495908.53 },
  { year:2022, month:7, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'DES RISK MGMT SELF INSUR CLAIM', amount:6500000.0 },
  { year:2022, month:7, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KING CO FINANCE', amount:2523600.59 },
  { year:2022, month:7, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KUEHG CORP', amount:2137157.09 },
  { year:2022, month:7, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'PUGET SOUND EDUC SVC DIST 121', amount:3731524.86 },
  { year:2022, month:7, agency:'Children, Youth, and Families', cat:'Interagency Reimbursements', vendor:'US BANK PURCHASING CARD PROGRAM', amount:3016.0 },
  { year:2022, month:7, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'IMAGINE INSTITUTE  THE', amount:1100461.32 },
  { year:2022, month:7, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:2496501.8 },
  { year:2022, month:7, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'WASHINGTON STATE CHILD CARE RES', amount:2260287.49 },
  { year:2022, month:7, agency:'Children, Youth, and Families', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:285580.39 },
  { year:2022, month:7, agency:'Children, Youth, and Families', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:31800.26 },
  { year:2022, month:7, agency:'Commerce', cat:'Capital Outlays', vendor:'CDW GOVERNMENT INC', amount:149407.58 },
  { year:2022, month:7, agency:'Commerce', cat:'Goods and Services', vendor:'PACIFIC HOSPITAL PRESERVATION', amount:436374.97 },
  { year:2022, month:7, agency:'Commerce', cat:'Goods and Services', vendor:'SEATTLE COLLEGES', amount:108810.2 },
  { year:2022, month:7, agency:'Commerce', cat:'Goods and Services', vendor:'VINE STREET ASSOCIATES LLC', amount:148453.12 },
  { year:2022, month:7, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'KING CO HOUSING & COMM DEV', amount:33315450.6 },
  { year:2022, month:7, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'PIERCE COUNTY HOUSING PROGRAMS', amount:4020677.5 },
  { year:2022, month:7, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH COUNTY HUMAN SERVICES', amount:4045915.29 },
  { year:2022, month:7, agency:'Commerce', cat:'Personal Service Contracts', vendor:'MUNICIPAL RESEARCH & SVCS CENTER', amount:244416.67 },
  { year:2022, month:7, agency:'Commerce', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:3733.92 },
  { year:2022, month:7, agency:'Corrections', cat:'Capital Outlays', vendor:'MOTOROLA SOLUTIONS INC', amount:923.9 },
  { year:2022, month:7, agency:'Corrections', cat:'Capital Outlays', vendor:'UNIVERSITY MECHANICAL CONTRACTOR', amount:55574.23 },
  { year:2022, month:7, agency:'Corrections', cat:'Debt Service', vendor:'BANK OF NEW YORK MELLON  THE', amount:14092.52 },
  { year:2022, month:7, agency:'Corrections', cat:'Goods and Services', vendor:'CARDINAL HEALTH 130 LLC', amount:2613292.87 },
  { year:2022, month:7, agency:'Corrections', cat:'Goods and Services', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:4116292.31 },
  { year:2022, month:7, agency:'Corrections', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1150919.93 },
  { year:2022, month:7, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN BEHAVIORAL HEALTH SYS', amount:1159178.09 },
  { year:2022, month:7, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'HCA ADMIN ACCOUNTING', amount:3263838.68 },
  { year:2022, month:7, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'SBCTC FUND 001', amount:3188336.34 },
  { year:2022, month:7, agency:'Corrections', cat:'Personal Service Contracts', vendor:'KMB ARCHITECTS INC PS', amount:19465.0 },
  { year:2022, month:7, agency:'Corrections', cat:'Personal Service Contracts', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:69522.27 },
  { year:2022, month:7, agency:'Corrections', cat:'Travel', vendor:'CHEHALIS TRIBAL ENTERPRISES', amount:9504.0 },
  { year:2022, month:7, agency:'Corrections', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:296202.55 },
  { year:2022, month:7, agency:'Corrections', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:33378.61 },
  { year:2022, month:7, agency:'Ecology', cat:'Capital Outlays', vendor:'US BANK PURCHASING CARD PROGRAM', amount:183190.76 },
  { year:2022, month:7, agency:'Ecology', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:591585.82 },
  { year:2022, month:7, agency:'Ecology', cat:'Goods and Services', vendor:'DOT PROPERTY MANAGEMENT', amount:212244.0 },
  { year:2022, month:7, agency:'Ecology', cat:'Goods and Services', vendor:'US ENVIRONMENTAL PROTECTION AGY', amount:1196775.08 },
  { year:2022, month:7, agency:'Ecology', cat:'Grants, Benefits & Client Services', vendor:'SEATTLE  CITY OF UTIL SOLID WST', amount:3986820.08 },
  { year:2022, month:7, agency:'Ecology', cat:'Personal Service Contracts', vendor:'DFW GENERAL ACCOUNT', amount:329.79 },
  { year:2022, month:7, agency:'Ecology', cat:'Personal Service Contracts', vendor:'RCFB CAPITAL PROJECTS', amount:3153920.91 },
  { year:2022, month:7, agency:'Ecology', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:165937.73 },
  { year:2022, month:7, agency:'Ecology', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:75625.72 },
  { year:2022, month:7, agency:'Health', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:336303.98 },
  { year:2022, month:7, agency:'Health', cat:'Goods and Services', vendor:'ACI FEDERAL', amount:14322077.63 },
  { year:2022, month:7, agency:'Health', cat:'Goods and Services', vendor:'IHEALTH LABS INC', amount:82222500.0 },
  { year:2022, month:7, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'KING CO PUBLIC HEALTH', amount:16340171.73 },
  { year:2022, month:7, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH HEALTH DISTRICT', amount:3553402.18 },
  { year:2022, month:7, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'TACOMA PIERCE COUNTY HEALTH DEPT', amount:2584939.62 },
  { year:2022, month:7, agency:'Health', cat:'Interagency Reimbursements', vendor:'DSHS AGING ADULT SV ADMIN HQ', amount:13569000.0 },
  { year:2022, month:7, agency:'Health', cat:'Intra-Agency Reimbursements', vendor:'RYAN SWANSON & CLEVELAND PLLC', amount:7055.56 },
  { year:2022, month:7, agency:'Health', cat:'Personal Service Contracts', vendor:'DISCOVERY HEALTH MD PLLC', amount:1547509.0 },
  { year:2022, month:7, agency:'Health', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:49285.77 },
  { year:2022, month:7, agency:'Health', cat:'Travel', vendor:'ENTERPRISE HOLDINGS INC', amount:4764.57 },
  { year:2022, month:7, agency:'Health', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:3666.9 },
  { year:2022, month:7, agency:'Health Care Authority', cat:'Goods and Services', vendor:'CLIENT NETWORK SERVICES LLC', amount:2785683.92 },
  { year:2022, month:7, agency:'Health Care Authority', cat:'Goods and Services', vendor:'WASHINGTON HEALTH BENEFIT EXCHNG', amount:20570605.8 },
  { year:2022, month:7, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'AMERIGROUP WASHINGTON INC', amount:108355761.94 },
  { year:2022, month:7, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'MOLINA HEALTHCARE OF WASHINGTON', amount:379332372.78 },
  { year:2022, month:7, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'UNITED HEALTH CARE OF WASHINGTON', amount:109756597.08 },
  { year:2022, month:7, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'MILLIMAN INC', amount:15763.75 },
  { year:2022, month:7, agency:'Health Care Authority', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:13218.05 },
  { year:2022, month:7, agency:'Health Care Authority', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1425.8 },
  { year:2022, month:7, agency:'Military Department', cat:'Capital Outlays', vendor:'FOWLER GENERAL CONSTRUCTION INC', amount:436616.03 },
  { year:2022, month:7, agency:'Military Department', cat:'Goods and Services', vendor:'PUGET SOUND ENERGY INC', amount:207766.64 },
  { year:2022, month:7, agency:'Military Department', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:42179.14 },
  { year:2022, month:7, agency:'Military Department', cat:'Grants, Benefits & Client Services', vendor:'TELECOMMUNICATION SYSTEMS INC', amount:914965.84 },
  { year:2022, month:7, agency:'Military Department', cat:'Personal Service Contracts', vendor:'BREMERTON SCHOOL DISTRICT', amount:98464.36 },
  { year:2022, month:7, agency:'Military Department', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:11355.83 },
  { year:2022, month:7, agency:'Military Department', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:24260.9 },
  { year:2022, month:7, agency:'Natural Resources', cat:'Capital Outlays', vendor:'AMERESCO INC', amount:322916.74 },
  { year:2022, month:7, agency:'Natural Resources', cat:'Capital Outlays', vendor:'CLARY LONGVIEW LLC', amount:35988.56 },
  { year:2022, month:7, agency:'Natural Resources', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:259667.5 },
  { year:2022, month:7, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN FOREST MANAGEMENT INC', amount:9200.0 },
  { year:2022, month:7, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'ECO DIG LLC', amount:23619.0 },
  { year:2022, month:7, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'MANKOWSKI ENVIRONMENTAL LLC', amount:26838.59 },
  { year:2022, month:7, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'TIMMONS GROUP', amount:93489.5 },
  { year:2022, month:7, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'WEST FORK ENVIRONMENTAL INC', amount:15960.0 },
  { year:2022, month:7, agency:'Natural Resources', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:11115.88 },
  { year:2022, month:7, agency:'Natural Resources', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:15685.96 },
  { year:2022, month:7, agency:'Public Schools', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:22143.1 },
  { year:2022, month:7, agency:'Public Schools', cat:'Capital Outlays', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:1695.37 },
  { year:2022, month:7, agency:'Public Schools', cat:'Capital Outlays', vendor:'HP INC', amount:9930.03 },
  { year:2022, month:7, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'AUBURN SCHOOL DISTRICT 408', amount:11426278.19 },
  { year:2022, month:7, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'WALLA WALLA SCHOOL DIST 140', amount:4090422.9 },
  { year:2022, month:7, agency:'Public Schools', cat:'Personal Service Contracts', vendor:'SCHOOLS OUT WASHINGTON', amount:50000.0 },
  { year:2022, month:7, agency:'Public Schools', cat:'Personal Service Contracts', vendor:'WASHINGTON SCHOOL PRINCIPALS ED', amount:122980.54 },
  { year:2022, month:7, agency:'Public Schools', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:3751.99 },
  { year:2022, month:7, agency:'Public Schools', cat:'Travel', vendor:'H LODGE LLC', amount:7884.25 },
  { year:2022, month:7, agency:'Recreation and Conservation Office', cat:'Capital Outlays', vendor:'WARRANTY PLUS SERVICE CTR INC', amount:6512.7 },
  { year:2022, month:7, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'DES OFFICE FACILITIES', amount:10948.53 },
  { year:2022, month:7, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'ENVIRONMENTAL SYSTEMS RSRCH INST', amount:40951.72 },
  { year:2022, month:7, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'RUDEEN AND ASSOCIATES LLC', amount:35045.5 },
  { year:2022, month:7, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DFW GENERAL ACCOUNT', amount:3512784.21 },
  { year:2022, month:7, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DNR DEPOSIT ACCT', amount:313891.59 },
  { year:2022, month:7, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'PARKS CAPITAL PROJECTS', amount:668651.99 },
  { year:2022, month:7, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:1887.14 },
  { year:2022, month:7, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'DOTTS  SANDRA RAE', amount:67.63 },
  { year:2022, month:7, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:301.8 },
  { year:2022, month:7, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:5533.75 },
  { year:2022, month:7, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'LYDIG CONSTRUCTION INC', amount:582752.79 },
  { year:2022, month:7, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'PEASE CONSTRUCTION INC', amount:1065691.0 },
  { year:2022, month:7, agency:'Social and Health Services', cat:'Goods and Services', vendor:'KYNDRYL INC', amount:2922134.35 },
  { year:2022, month:7, agency:'Social and Health Services', cat:'Goods and Services', vendor:'OFM CORE FINANCIALS', amount:4383646.39 },
  { year:2022, month:7, agency:'Social and Health Services', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:3092392.82 },
  { year:2022, month:7, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'CONSUMER DIRECT CARE NETWORK WAS', amount:403471.44 },
  { year:2022, month:7, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'PUBLIC PARTNERSHIPS LLC', amount:152505255.98 },
  { year:2022, month:7, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'RES-CARE OF WASHINGTON INC.', amount:12456490.13 },
  { year:2022, month:7, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'CTS SERVICES', amount:787088.38 },
  { year:2022, month:7, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'DES INFORMATION SYSTEMS 422', amount:210193.94 },
  { year:2022, month:7, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'MEDEFIS INC', amount:957403.25 },
  { year:2022, month:7, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'PUBLIC PARTNERSHIPS LLC', amount:6454262.68 },
  { year:2022, month:7, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'UNISYS CORPORATION', amount:326000.0 },
  { year:2022, month:7, agency:'Social and Health Services', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:226154.7 },
  { year:2022, month:7, agency:'Social and Health Services', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:85393.88 },
  { year:2022, month:7, agency:'Social and Health Services', cat:'Travel', vendor:'ZIMMER  PATRICIA JO', amount:3132.34 },
  { year:2022, month:7, agency:'Transportation', cat:'Capital Outlays', vendor:'CLARK CONSTRUCTION LLC', amount:9718559.46 },
  { year:2022, month:7, agency:'Transportation', cat:'Capital Outlays', vendor:'GRAHAM CONTRACTING LTD', amount:11591373.32 },
  { year:2022, month:7, agency:'Transportation', cat:'Goods and Services', vendor:'RAINIER INC', amount:4588758.19 },
  { year:2022, month:7, agency:'Transportation', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:4343697.07 },
  { year:2022, month:7, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'KENMORE  CITY OF', amount:617728.38 },
  { year:2022, month:7, agency:'Transportation', cat:'Intra-Agency Reimbursements', vendor:'DOT MOTOR VEHICLE ACCOUNT', amount:1038.15 },
  { year:2022, month:7, agency:'Transportation', cat:'Personal Service Contracts', vendor:'JACOBS ENGINEERING GROUP INC', amount:530065.09 },
  { year:2022, month:7, agency:'Transportation', cat:'Personal Service Contracts', vendor:'LIBERUM LLC', amount:229042.5 },
  { year:2022, month:7, agency:'Transportation', cat:'Personal Service Contracts', vendor:'WSP USA INC', amount:4486.48 },
  { year:2022, month:7, agency:'Transportation', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:2267.17 },
  { year:2022, month:7, agency:'Transportation', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:32125.09 },
  { year:2022, month:8, agency:'Children, Youth, and Families', cat:'Capital Outlays', vendor:'THORNBURG COMPUTER SERVICES LLC', amount:64824.29 },
  { year:2022, month:8, agency:'Children, Youth, and Families', cat:'Debt Service', vendor:'QWEST', amount:21057.64 },
  { year:2022, month:8, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:3632212.78 },
  { year:2022, month:8, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'DSHS FSO INTERAGENCY', amount:366859.08 },
  { year:2022, month:8, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KING CO FINANCE', amount:2549509.77 },
  { year:2022, month:8, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KUEHG CORP', amount:1637416.75 },
  { year:2022, month:8, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'PUGET SOUND EDUC SVC DIST 121', amount:3653166.16 },
  { year:2022, month:8, agency:'Children, Youth, and Families', cat:'Interagency Reimbursements', vendor:'WA STATE ECY CASHIERING UNIT', amount:1019.77 },
  { year:2022, month:8, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'IMAGINE INSTITUTE  THE', amount:1586079.02 },
  { year:2022, month:8, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'WASHINGTON STATE CHILD CARE RES', amount:2095045.73 },
  { year:2022, month:8, agency:'Children, Youth, and Families', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:345233.54 },
  { year:2022, month:8, agency:'Children, Youth, and Families', cat:'Travel', vendor:'FURMAN  ROGER ALLEN', amount:2626.42 },
  { year:2022, month:8, agency:'Children, Youth, and Families', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:23687.77 },
  { year:2022, month:8, agency:'Commerce', cat:'Capital Outlays', vendor:'CDW GOVERNMENT INC', amount:26861.79 },
  { year:2022, month:8, agency:'Commerce', cat:'Capital Outlays', vendor:'PACIFIC HOSPITAL PRESERVATION', amount:153168.12 },
  { year:2022, month:8, agency:'Commerce', cat:'Capital Outlays', vendor:'US BANK PURCHASING CARD PROGRAM', amount:17186.96 },
  { year:2022, month:8, agency:'Commerce', cat:'Goods and Services', vendor:'PACIFIC HOSPITAL PRESERVATION', amount:436956.65 },
  { year:2022, month:8, agency:'Commerce', cat:'Goods and Services', vendor:'SEATTLE COLLEGES', amount:108810.2 },
  { year:2022, month:8, agency:'Commerce', cat:'Goods and Services', vendor:'VINE STREET ASSOCIATES LLC', amount:145213.74 },
  { year:2022, month:8, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'KING CO HOUSING & COMM DEV', amount:23336352.82 },
  { year:2022, month:8, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'PIERCE COUNTY HOUSING PROGRAMS', amount:7705573.42 },
  { year:2022, month:8, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH COUNTY HUMAN SERVICES', amount:1508764.02 },
  { year:2022, month:8, agency:'Commerce', cat:'Personal Service Contracts', vendor:'MUNICIPAL RESEARCH & SVCS CENTER', amount:244416.67 },
  { year:2022, month:8, agency:'Commerce', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:3601.31 },
  { year:2022, month:8, agency:'Commerce', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:4146.92 },
  { year:2022, month:8, agency:'Corrections', cat:'Capital Outlays', vendor:'UNIVERSITY MECHANICAL CONTRACTOR', amount:310086.99 },
  { year:2022, month:8, agency:'Corrections', cat:'Debt Service', vendor:'BANK OF NEW YORK MELLON  THE', amount:14092.52 },
  { year:2022, month:8, agency:'Corrections', cat:'Goods and Services', vendor:'CARDINAL HEALTH 130 LLC', amount:1309530.72 },
  { year:2022, month:8, agency:'Corrections', cat:'Goods and Services', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:3271753.47 },
  { year:2022, month:8, agency:'Corrections', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1298651.76 },
  { year:2022, month:8, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN BEHAVIORAL HEALTH SYS', amount:1412353.15 },
  { year:2022, month:8, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'HCA ADMIN ACCOUNTING', amount:1257326.58 },
  { year:2022, month:8, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'SBCTC FUND 001', amount:1576364.17 },
  { year:2022, month:8, agency:'Corrections', cat:'Personal Service Contracts', vendor:'INTEGRATED SOLUTIONS GROUP LLC', amount:128307.5 },
  { year:2022, month:8, agency:'Corrections', cat:'Personal Service Contracts', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:40224.29 },
  { year:2022, month:8, agency:'Corrections', cat:'Travel', vendor:'CHEHALIS TRIBAL ENTERPRISES', amount:4012.8 },
  { year:2022, month:8, agency:'Corrections', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:334118.58 },
  { year:2022, month:8, agency:'Corrections', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:28520.46 },
  { year:2022, month:8, agency:'Ecology', cat:'Capital Outlays', vendor:'US BANK PURCHASING CARD PROGRAM', amount:58231.74 },
  { year:2022, month:8, agency:'Ecology', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:553649.85 },
  { year:2022, month:8, agency:'Ecology', cat:'Goods and Services', vendor:'DOT PROPERTY MANAGEMENT', amount:212244.0 },
  { year:2022, month:8, agency:'Ecology', cat:'Goods and Services', vendor:'US ENVIRONMENTAL PROTECTION AGY', amount:135907.5 },
  { year:2022, month:8, agency:'Ecology', cat:'Grants, Benefits & Client Services', vendor:'KING CO NATURAL RESOURCES', amount:6654177.59 },
  { year:2022, month:8, agency:'Ecology', cat:'Grants, Benefits & Client Services', vendor:'SEATTLE  CITY OF UTIL SOLID WST', amount:21588862.77 },
  { year:2022, month:8, agency:'Ecology', cat:'Personal Service Contracts', vendor:'BUREAU OF RECLAMATION', amount:15000000.0 },
  { year:2022, month:8, agency:'Ecology', cat:'Personal Service Contracts', vendor:'DFW GENERAL ACCOUNT', amount:19350.37 },
  { year:2022, month:8, agency:'Ecology', cat:'Personal Service Contracts', vendor:'RCFB CAPITAL PROJECTS', amount:797408.5 },
  { year:2022, month:8, agency:'Ecology', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:109784.43 },
  { year:2022, month:8, agency:'Ecology', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:36764.49 },
  { year:2022, month:8, agency:'Health', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:190213.08 },
  { year:2022, month:8, agency:'Health', cat:'Goods and Services', vendor:'AB STAFFING SOLUTIONS LLC', amount:17244029.85 },
  { year:2022, month:8, agency:'Health', cat:'Goods and Services', vendor:'ACI FEDERAL', amount:16825608.13 },
  { year:2022, month:8, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'KING CO PUBLIC HEALTH', amount:25630309.71 },
  { year:2022, month:8, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH HEALTH DISTRICT', amount:3348751.5 },
  { year:2022, month:8, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'TACOMA PIERCE COUNTY HEALTH DEPT', amount:6601359.48 },
  { year:2022, month:8, agency:'Health', cat:'Personal Service Contracts', vendor:'COLEHOUR & COHEN INC', amount:1412844.22 },
  { year:2022, month:8, agency:'Health', cat:'Personal Service Contracts', vendor:'DISCOVERY HEALTH MD PLLC', amount:3040275.0 },
  { year:2022, month:8, agency:'Health', cat:'Personal Service Contracts', vendor:'OSPI GENERAL FUND 001', amount:4324.56 },
  { year:2022, month:8, agency:'Health', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:39.55 },
  { year:2022, month:8, agency:'Health', cat:'Travel', vendor:'ENTERPRISE HOLDINGS INC', amount:4056.97 },
  { year:2022, month:8, agency:'Health', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:12180.21 },
  { year:2022, month:8, agency:'Health Care Authority', cat:'Goods and Services', vendor:'CLIENT NETWORK SERVICES LLC', amount:3300980.86 },
  { year:2022, month:8, agency:'Health Care Authority', cat:'Goods and Services', vendor:'PUBLIC CONSULTING GROUP INC', amount:69971.0 },
  { year:2022, month:8, agency:'Health Care Authority', cat:'Goods and Services', vendor:'WASHINGTON HEALTH BENEFIT EXCHNG', amount:2474056.17 },
  { year:2022, month:8, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'AMERIGROUP WASHINGTON INC', amount:113555929.02 },
  { year:2022, month:8, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'MOLINA HEALTHCARE OF WASHINGTON', amount:395112549.53 },
  { year:2022, month:8, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'UNITED HEALTH CARE OF WASHINGTON', amount:113379115.03 },
  { year:2022, month:8, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'MILLIMAN INC', amount:761495.0 },
  { year:2022, month:8, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'SEATTLE CHILDRENS HOSPITAL', amount:343480.0 },
  { year:2022, month:8, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'UNIV OF WA', amount:160156.67 },
  { year:2022, month:8, agency:'Health Care Authority', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:4883.02 },
  { year:2022, month:8, agency:'Health Care Authority', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1365.17 },
  { year:2022, month:8, agency:'Military Department', cat:'Capital Outlays', vendor:'BURTON CONSTRUCTION INC', amount:91687.46 },
  { year:2022, month:8, agency:'Military Department', cat:'Goods and Services', vendor:'PUGET SOUND ENERGY INC', amount:183499.4 },
  { year:2022, month:8, agency:'Military Department', cat:'Goods and Services', vendor:'QWEST CORPORATION', amount:10052.41 },
  { year:2022, month:8, agency:'Military Department', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:307901.98 },
  { year:2022, month:8, agency:'Military Department', cat:'Grants, Benefits & Client Services', vendor:'TELECOMMUNICATION SYSTEMS INC', amount:914965.84 },
  { year:2022, month:8, agency:'Military Department', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:893.51 },
  { year:2022, month:8, agency:'Natural Resources', cat:'Capital Outlays', vendor:'CLARY LONGVIEW LLC', amount:32888.56 },
  { year:2022, month:8, agency:'Natural Resources', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:209815.94 },
  { year:2022, month:8, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'BERNHARD  CHARLES ALLEN', amount:10672.5 },
  { year:2022, month:8, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'ECO DIG LLC', amount:32003.0 },
  { year:2022, month:8, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'MANKOWSKI ENVIRONMENTAL LLC', amount:22680.0 },
  { year:2022, month:8, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'TIMMONS GROUP', amount:5016.25 },
  { year:2022, month:8, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'WEST FORK ENVIRONMENTAL INC', amount:29070.0 },
  { year:2022, month:8, agency:'Natural Resources', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:19444.35 },
  { year:2022, month:8, agency:'Natural Resources', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:18158.06 },
  { year:2022, month:8, agency:'Public Schools', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:63769.93 },
  { year:2022, month:8, agency:'Public Schools', cat:'Capital Outlays', vendor:'HP INC', amount:29349.39 },
  { year:2022, month:8, agency:'Public Schools', cat:'Goods and Services', vendor:'WASHINGTON SCHOOL INFO PROC COOP', amount:750.0 },
  { year:2022, month:8, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'AUBURN SCHOOL DISTRICT 408', amount:11664975.77 },
  { year:2022, month:8, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'WALLA WALLA SCHOOL DIST 140', amount:4447151.97 },
  { year:2022, month:8, agency:'Public Schools', cat:'Personal Service Contracts', vendor:'CAMBIUM ASSESSMENT INC', amount:14659932.0 },
  { year:2022, month:8, agency:'Public Schools', cat:'Personal Service Contracts', vendor:'SCHOOLS OUT WASHINGTON', amount:120000.0 },
  { year:2022, month:8, agency:'Public Schools', cat:'Personal Service Contracts', vendor:'WASHINGTON SCHOOL PRINCIPALS ED', amount:22750.0 },
  { year:2022, month:8, agency:'Public Schools', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:3907.84 },
  { year:2022, month:8, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'DES OFFICE FACILITIES', amount:10948.53 },
  { year:2022, month:8, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'RUDEEN AND ASSOCIATES LLC', amount:49183.5 },
  { year:2022, month:8, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DFW GENERAL ACCOUNT', amount:170583.65 },
  { year:2022, month:8, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DNR DEPOSIT ACCT', amount:802672.31 },
  { year:2022, month:8, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'PARKS CAPITAL PROJECTS', amount:984348.09 },
  { year:2022, month:8, agency:'Recreation and Conservation Office', cat:'Personal Service Contracts', vendor:'ECO LOGICAL RESEARCH INC', amount:12960.37 },
  { year:2022, month:8, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:1658.68 },
  { year:2022, month:8, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:612.19 },
  { year:2022, month:8, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:117079.34 },
  { year:2022, month:8, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'LYDIG CONSTRUCTION INC', amount:349569.64 },
  { year:2022, month:8, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'PEASE CONSTRUCTION INC', amount:1036139.41 },
  { year:2022, month:8, agency:'Social and Health Services', cat:'Goods and Services', vendor:'KYNDRYL INC', amount:3033477.54 },
  { year:2022, month:8, agency:'Social and Health Services', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1576947.47 },
  { year:2022, month:8, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'CONSUMER DIRECT CARE NETWORK WAS', amount:25445331.39 },
  { year:2022, month:8, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'PUBLIC PARTNERSHIPS LLC', amount:130053667.34 },
  { year:2022, month:8, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'RES-CARE OF WASHINGTON INC.', amount:12308742.44 },
  { year:2022, month:8, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'CTS SERVICES', amount:766129.96 },
  { year:2022, month:8, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'DES INFORMATION SYSTEMS 422', amount:177027.84 },
  { year:2022, month:8, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'MEDEFIS INC', amount:3025926.1 },
  { year:2022, month:8, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'PUBLIC PARTNERSHIPS LLC', amount:3173172.86 },
  { year:2022, month:8, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'UNISYS CORPORATION', amount:326000.0 },
  { year:2022, month:8, agency:'Social and Health Services', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:246219.82 },
  { year:2022, month:8, agency:'Social and Health Services', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:51779.61 },
  { year:2022, month:8, agency:'Social and Health Services', cat:'Travel', vendor:'ZIMMER  PATRICIA JO', amount:2780.08 },
  { year:2022, month:8, agency:'Transportation', cat:'Capital Outlays', vendor:'CLARK CONSTRUCTION LLC', amount:9423623.87 },
  { year:2022, month:8, agency:'Transportation', cat:'Capital Outlays', vendor:'FLATIRON WEST INC THE LANE CONST', amount:2355040.16 },
  { year:2022, month:8, agency:'Transportation', cat:'Capital Outlays', vendor:'GRAHAM CONTRACTING LTD', amount:11110546.07 },
  { year:2022, month:8, agency:'Transportation', cat:'Goods and Services', vendor:'RAINIER INC', amount:3137775.56 },
  { year:2022, month:8, agency:'Transportation', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:4728983.32 },
  { year:2022, month:8, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'COVINGTON  CITY OF', amount:1990936.8 },
  { year:2022, month:8, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'KENMORE  CITY OF', amount:724362.97 },
  { year:2022, month:8, agency:'Transportation', cat:'Intra-Agency Reimbursements', vendor:'DOT MOTOR VEHICLE ACCOUNT', amount:310.96 },
  { year:2022, month:8, agency:'Transportation', cat:'Personal Service Contracts', vendor:'JACOBS ENGINEERING GROUP INC', amount:358790.07 },
  { year:2022, month:8, agency:'Transportation', cat:'Personal Service Contracts', vendor:'LIBERUM LLC', amount:267203.75 },
  { year:2022, month:8, agency:'Transportation', cat:'Personal Service Contracts', vendor:'WSP USA INC', amount:64590.86 },
  { year:2022, month:8, agency:'Transportation', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:119.16 },
  { year:2022, month:8, agency:'Transportation', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:47146.45 },
  { year:2022, month:9, agency:'Children, Youth, and Families', cat:'Capital Outlays', vendor:'LINCOLN CONSTRUCTION INC', amount:649156.4 },
  { year:2022, month:9, agency:'Children, Youth, and Families', cat:'Capital Outlays', vendor:'THORNBURG COMPUTER SERVICES LLC', amount:38383.53 },
  { year:2022, month:9, agency:'Children, Youth, and Families', cat:'Debt Service', vendor:'QWEST', amount:21073.23 },
  { year:2022, month:9, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:3632301.99 },
  { year:2022, month:9, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'DSHS FSO INTERAGENCY', amount:4506038.64 },
  { year:2022, month:9, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KING CO FINANCE', amount:2523611.84 },
  { year:2022, month:9, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KUEHG CORP', amount:3068267.87 },
  { year:2022, month:9, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'PUGET SOUND EDUC SVC DIST 121', amount:7324211.07 },
  { year:2022, month:9, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'IMAGINE INSTITUTE  THE', amount:953354.91 },
  { year:2022, month:9, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:510640.83 },
  { year:2022, month:9, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'WASHINGTON STATE CHILD CARE RES', amount:2215126.12 },
  { year:2022, month:9, agency:'Children, Youth, and Families', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:341831.04 },
  { year:2022, month:9, agency:'Children, Youth, and Families', cat:'Travel', vendor:'FURMAN  ROGER ALLEN', amount:993.94 },
  { year:2022, month:9, agency:'Children, Youth, and Families', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:33881.74 },
  { year:2022, month:9, agency:'Commerce', cat:'Capital Outlays', vendor:'CDW GOVERNMENT INC', amount:42307.89 },
  { year:2022, month:9, agency:'Commerce', cat:'Capital Outlays', vendor:'PACIFIC HOSPITAL PRESERVATION', amount:49612.5 },
  { year:2022, month:9, agency:'Commerce', cat:'Goods and Services', vendor:'PACIFIC HOSPITAL PRESERVATION', amount:432732.77 },
  { year:2022, month:9, agency:'Commerce', cat:'Goods and Services', vendor:'SEATTLE COLLEGES', amount:108810.2 },
  { year:2022, month:9, agency:'Commerce', cat:'Goods and Services', vendor:'VINE STREET ASSOCIATES LLC', amount:155042.28 },
  { year:2022, month:9, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'KING CO HOUSING & COMM DEV', amount:36944230.84 },
  { year:2022, month:9, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'PIERCE COUNTY HOUSING PROGRAMS', amount:12082960.48 },
  { year:2022, month:9, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH COUNTY HUMAN SERVICES', amount:4758856.35 },
  { year:2022, month:9, agency:'Commerce', cat:'Personal Service Contracts', vendor:'ANDY HILL CANCER RESEARCH ENDOWM', amount:8473933.85 },
  { year:2022, month:9, agency:'Commerce', cat:'Personal Service Contracts', vendor:'MUNICIPAL RESEARCH & SVCS CENTER', amount:244416.67 },
  { year:2022, month:9, agency:'Commerce', cat:'Travel', vendor:'DAHLGREN  KARL C', amount:3285.55 },
  { year:2022, month:9, agency:'Commerce', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:5357.2 },
  { year:2022, month:9, agency:'Commerce', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:19845.64 },
  { year:2022, month:9, agency:'Corrections', cat:'Capital Outlays', vendor:'MOTOROLA SOLUTIONS INC', amount:43171.26 },
  { year:2022, month:9, agency:'Corrections', cat:'Capital Outlays', vendor:'NORTHEAST ELECTRIC LLC', amount:106791.13 },
  { year:2022, month:9, agency:'Corrections', cat:'Capital Outlays', vendor:'UNIVERSITY MECHANICAL CONTRACTOR', amount:215841.18 },
  { year:2022, month:9, agency:'Corrections', cat:'Debt Service', vendor:'BANK OF NEW YORK MELLON  THE', amount:14092.52 },
  { year:2022, month:9, agency:'Corrections', cat:'Goods and Services', vendor:'CARDINAL HEALTH 130 LLC', amount:1524879.58 },
  { year:2022, month:9, agency:'Corrections', cat:'Goods and Services', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:3813338.0 },
  { year:2022, month:9, agency:'Corrections', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1233245.62 },
  { year:2022, month:9, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN BEHAVIORAL HEALTH SYS', amount:1121506.01 },
  { year:2022, month:9, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'HCA ADMIN ACCOUNTING', amount:883046.5 },
  { year:2022, month:9, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'SBCTC FUND 001', amount:1576364.17 },
  { year:2022, month:9, agency:'Corrections', cat:'Personal Service Contracts', vendor:'INTEGRATED SOLUTIONS GROUP LLC', amount:44949.4 },
  { year:2022, month:9, agency:'Corrections', cat:'Personal Service Contracts', vendor:'KMB ARCHITECTS INC PS', amount:20174.0 },
  { year:2022, month:9, agency:'Corrections', cat:'Personal Service Contracts', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:43908.89 },
  { year:2022, month:9, agency:'Corrections', cat:'Travel', vendor:'CHEHALIS TRIBAL ENTERPRISES', amount:13833.6 },
  { year:2022, month:9, agency:'Corrections', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:349487.29 },
  { year:2022, month:9, agency:'Corrections', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:27477.76 },
  { year:2022, month:9, agency:'Ecology', cat:'Capital Outlays', vendor:'CANO ROOFING INC', amount:21467.56 },
  { year:2022, month:9, agency:'Ecology', cat:'Capital Outlays', vendor:'US BANK PURCHASING CARD PROGRAM', amount:58244.65 },
  { year:2022, month:9, agency:'Ecology', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:531725.38 },
  { year:2022, month:9, agency:'Ecology', cat:'Goods and Services', vendor:'DOT PROPERTY MANAGEMENT', amount:212244.0 },
  { year:2022, month:9, agency:'Ecology', cat:'Grants, Benefits & Client Services', vendor:'KING CO NATURAL RESOURCES', amount:14205897.42 },
  { year:2022, month:9, agency:'Ecology', cat:'Personal Service Contracts', vendor:'BUREAU OF RECLAMATION', amount:138482.75 },
  { year:2022, month:9, agency:'Ecology', cat:'Personal Service Contracts', vendor:'DFW GENERAL ACCOUNT', amount:127477.22 },
  { year:2022, month:9, agency:'Ecology', cat:'Personal Service Contracts', vendor:'RCFB CAPITAL PROJECTS', amount:6741672.48 },
  { year:2022, month:9, agency:'Ecology', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:215447.27 },
  { year:2022, month:9, agency:'Ecology', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:111936.37 },
  { year:2022, month:9, agency:'Health', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:174058.59 },
  { year:2022, month:9, agency:'Health', cat:'Capital Outlays', vendor:'FORMA CONSTRUCTION COMPANY', amount:40300.93 },
  { year:2022, month:9, agency:'Health', cat:'Goods and Services', vendor:'AB STAFFING SOLUTIONS LLC', amount:14645562.36 },
  { year:2022, month:9, agency:'Health', cat:'Goods and Services', vendor:'ACI FEDERAL', amount:18674931.06 },
  { year:2022, month:9, agency:'Health', cat:'Goods and Services', vendor:'IHEALTH LABS INC', amount:21930000.0 },
  { year:2022, month:9, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'KING CO PUBLIC HEALTH', amount:2821002.37 },
  { year:2022, month:9, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH HEALTH DISTRICT', amount:3824599.36 },
  { year:2022, month:9, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'TACOMA PIERCE COUNTY HEALTH DEPT', amount:13258132.62 },
  { year:2022, month:9, agency:'Health', cat:'Personal Service Contracts', vendor:'COLEHOUR & COHEN INC', amount:18918.34 },
  { year:2022, month:9, agency:'Health', cat:'Personal Service Contracts', vendor:'DISCOVERY HEALTH MD PLLC', amount:2003422.61 },
  { year:2022, month:9, agency:'Health', cat:'Personal Service Contracts', vendor:'OSPI GENERAL FUND 001', amount:8007816.4 },
  { year:2022, month:9, agency:'Health', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:36804.38 },
  { year:2022, month:9, agency:'Health', cat:'Travel', vendor:'ENTERPRISE HOLDINGS INC', amount:2916.27 },
  { year:2022, month:9, agency:'Health', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:11803.75 },
  { year:2022, month:9, agency:'Health Care Authority', cat:'Goods and Services', vendor:'CLIENT NETWORK SERVICES LLC', amount:4685909.03 },
  { year:2022, month:9, agency:'Health Care Authority', cat:'Goods and Services', vendor:'PUBLIC CONSULTING GROUP INC', amount:152838.0 },
  { year:2022, month:9, agency:'Health Care Authority', cat:'Goods and Services', vendor:'WASHINGTON HEALTH BENEFIT EXCHNG', amount:1668720.24 },
  { year:2022, month:9, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'AMERIGROUP WASHINGTON INC', amount:113798135.35 },
  { year:2022, month:9, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'MOLINA HEALTHCARE OF WASHINGTON', amount:390275413.76 },
  { year:2022, month:9, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'UNITED HEALTH CARE OF WASHINGTON', amount:113367005.28 },
  { year:2022, month:9, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'MILLIMAN INC', amount:244775.0 },
  { year:2022, month:9, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'SEATTLE CHILDRENS HOSPITAL', amount:105211.0 },
  { year:2022, month:9, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'UNIV OF WA', amount:341265.1 },
  { year:2022, month:9, agency:'Health Care Authority', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:4901.89 },
  { year:2022, month:9, agency:'Health Care Authority', cat:'Travel', vendor:'ORBOM  RAYAN J', amount:501.64 },
  { year:2022, month:9, agency:'Health Care Authority', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:12288.55 },
  { year:2022, month:9, agency:'Military Department', cat:'Capital Outlays', vendor:'BURTON CONSTRUCTION INC', amount:86370.54 },
  { year:2022, month:9, agency:'Military Department', cat:'Capital Outlays', vendor:'FOWLER GENERAL CONSTRUCTION INC', amount:1456021.62 },
  { year:2022, month:9, agency:'Military Department', cat:'Goods and Services', vendor:'PUGET SOUND ENERGY INC', amount:143154.99 },
  { year:2022, month:9, agency:'Military Department', cat:'Goods and Services', vendor:'QWEST CORPORATION', amount:560.71 },
  { year:2022, month:9, agency:'Military Department', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:357167.19 },
  { year:2022, month:9, agency:'Military Department', cat:'Grants, Benefits & Client Services', vendor:'DOH GRANTS', amount:66626.65 },
  { year:2022, month:9, agency:'Military Department', cat:'Grants, Benefits & Client Services', vendor:'TELECOMMUNICATION SYSTEMS INC', amount:793121.28 },
  { year:2022, month:9, agency:'Military Department', cat:'Personal Service Contracts', vendor:'BREMERTON SCHOOL DISTRICT', amount:197913.37 },
  { year:2022, month:9, agency:'Military Department', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:22956.09 },
  { year:2022, month:9, agency:'Military Department', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:7129.77 },
  { year:2022, month:9, agency:'Natural Resources', cat:'Capital Outlays', vendor:'AMERESCO INC', amount:2157.03 },
  { year:2022, month:9, agency:'Natural Resources', cat:'Capital Outlays', vendor:'CLARY LONGVIEW LLC', amount:116423.67 },
  { year:2022, month:9, agency:'Natural Resources', cat:'Capital Outlays', vendor:'PAPE GROUP  THE', amount:180931.17 },
  { year:2022, month:9, agency:'Natural Resources', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:434577.09 },
  { year:2022, month:9, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN FOREST MANAGEMENT INC', amount:7070.0 },
  { year:2022, month:9, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'BERNHARD  CHARLES ALLEN', amount:3960.5 },
  { year:2022, month:9, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'ECO DIG LLC', amount:30332.0 },
  { year:2022, month:9, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'MANKOWSKI ENVIRONMENTAL LLC', amount:55051.09 },
  { year:2022, month:9, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'WEST FORK ENVIRONMENTAL INC', amount:64786.65 },
  { year:2022, month:9, agency:'Natural Resources', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:13423.51 },
  { year:2022, month:9, agency:'Natural Resources', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:16489.11 },
  { year:2022, month:9, agency:'Public Schools', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:31811.06 },
  { year:2022, month:9, agency:'Public Schools', cat:'Capital Outlays', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:10415.58 },
  { year:2022, month:9, agency:'Public Schools', cat:'Capital Outlays', vendor:'HP INC', amount:32789.82 },
  { year:2022, month:9, agency:'Public Schools', cat:'Goods and Services', vendor:'WASHINGTON SCHOOL INFO PROC COOP', amount:2782.48 },
  { year:2022, month:9, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'WALLA WALLA SCHOOL DIST 140', amount:452836.19 },
  { year:2022, month:9, agency:'Public Schools', cat:'Interagency Reimbursements', vendor:'DCYF', amount:4617.52 },
  { year:2022, month:9, agency:'Public Schools', cat:'Personal Service Contracts', vendor:'WASHINGTON SCHOOL PRINCIPALS ED', amount:1000000.0 },
  { year:2022, month:9, agency:'Public Schools', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:3966.44 },
  { year:2022, month:9, agency:'Public Schools', cat:'Travel', vendor:'WORTHY HOTELS INC', amount:2163.1 },
  { year:2022, month:9, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'DES OFFICE FACILITIES', amount:10948.53 },
  { year:2022, month:9, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'RUDEEN AND ASSOCIATES LLC', amount:47010.75 },
  { year:2022, month:9, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DFW GENERAL ACCOUNT', amount:3654880.31 },
  { year:2022, month:9, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DNR DEPOSIT ACCT', amount:855788.75 },
  { year:2022, month:9, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'PARKS CAPITAL PROJECTS', amount:359443.84 },
  { year:2022, month:9, agency:'Recreation and Conservation Office', cat:'Personal Service Contracts', vendor:'ECO LOGICAL RESEARCH INC', amount:10833.88 },
  { year:2022, month:9, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:1650.74 },
  { year:2022, month:9, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:1395.85 },
  { year:2022, month:9, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'LYDIG CONSTRUCTION INC', amount:706396.32 },
  { year:2022, month:9, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'PEASE CONSTRUCTION INC', amount:2541654.87 },
  { year:2022, month:9, agency:'Social and Health Services', cat:'Goods and Services', vendor:'KYNDRYL INC', amount:3095287.9 },
  { year:2022, month:9, agency:'Social and Health Services', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:5186561.35 },
  { year:2022, month:9, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'CONSUMER DIRECT CARE NETWORK WAS', amount:54336449.93 },
  { year:2022, month:9, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'PUBLIC PARTNERSHIPS LLC', amount:106758248.06 },
  { year:2022, month:9, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'RES-CARE OF WASHINGTON INC.', amount:12127886.03 },
  { year:2022, month:9, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'CTS SERVICES', amount:741897.97 },
  { year:2022, month:9, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'DES INFORMATION SYSTEMS 422', amount:166434.75 },
  { year:2022, month:9, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'MEDEFIS INC', amount:2474306.32 },
  { year:2022, month:9, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'PUBLIC PARTNERSHIPS LLC', amount:3214008.69 },
  { year:2022, month:9, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'UNISYS CORPORATION', amount:326000.0 },
  { year:2022, month:9, agency:'Social and Health Services', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:265112.13 },
  { year:2022, month:9, agency:'Social and Health Services', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:56001.52 },
  { year:2022, month:9, agency:'Social and Health Services', cat:'Travel', vendor:'ZIMMER  PATRICIA JO', amount:2650.95 },
  { year:2022, month:9, agency:'Transportation', cat:'Capital Outlays', vendor:'CLARK CONSTRUCTION LLC', amount:9057359.07 },
  { year:2022, month:9, agency:'Transportation', cat:'Capital Outlays', vendor:'FLATIRON WEST INC THE LANE CONST', amount:5588053.96 },
  { year:2022, month:9, agency:'Transportation', cat:'Capital Outlays', vendor:'GRAHAM CONTRACTING LTD', amount:5000674.23 },
  { year:2022, month:9, agency:'Transportation', cat:'Goods and Services', vendor:'DES RISK MGMT SELF INSUR CLAIM', amount:77123.2 },
  { year:2022, month:9, agency:'Transportation', cat:'Goods and Services', vendor:'RAINIER INC', amount:5108973.1 },
  { year:2022, month:9, agency:'Transportation', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:4656186.36 },
  { year:2022, month:9, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'KENMORE  CITY OF', amount:100122.09 },
  { year:2022, month:9, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'SHORELINE  CITY OF', amount:1016371.69 },
  { year:2022, month:9, agency:'Transportation', cat:'Intra-Agency Reimbursements', vendor:'DOT MOTOR VEHICLE ACCOUNT', amount:381.92 },
  { year:2022, month:9, agency:'Transportation', cat:'Personal Service Contracts', vendor:'JACOBS ENGINEERING GROUP INC', amount:253442.4 },
  { year:2022, month:9, agency:'Transportation', cat:'Personal Service Contracts', vendor:'LIBERUM LLC', amount:224996.25 },
  { year:2022, month:9, agency:'Transportation', cat:'Personal Service Contracts', vendor:'WSP USA INC', amount:15797.74 },
  { year:2022, month:9, agency:'Transportation', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:7844.73 },
  { year:2022, month:9, agency:'Transportation', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:52581.42 },
  { year:2022, month:10, agency:'Children, Youth, and Families', cat:'Capital Outlays', vendor:'LINCOLN CONSTRUCTION INC', amount:272880.48 },
  { year:2022, month:10, agency:'Children, Youth, and Families', cat:'Capital Outlays', vendor:'THORNBURG COMPUTER SERVICES LLC', amount:36815.72 },
  { year:2022, month:10, agency:'Children, Youth, and Families', cat:'Debt Service', vendor:'QWEST', amount:21087.09 },
  { year:2022, month:10, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:3607426.36 },
  { year:2022, month:10, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'DSHS FSO INTERAGENCY', amount:1163222.6 },
  { year:2022, month:10, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KING CO FINANCE', amount:2564174.43 },
  { year:2022, month:10, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KUEHG CORP', amount:2171012.54 },
  { year:2022, month:10, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'PUGET SOUND EDUC SVC DIST 121', amount:3793348.42 },
  { year:2022, month:10, agency:'Children, Youth, and Families', cat:'Interagency Reimbursements', vendor:'DSHS FSO INTERAGENCY', amount:2275.0 },
  { year:2022, month:10, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'IMAGINE INSTITUTE  THE', amount:647115.78 },
  { year:2022, month:10, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:147.77 },
  { year:2022, month:10, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'WASHINGTON STATE CHILD CARE RES', amount:2076153.99 },
  { year:2022, month:10, agency:'Children, Youth, and Families', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:340217.11 },
  { year:2022, month:10, agency:'Children, Youth, and Families', cat:'Travel', vendor:'FURMAN  ROGER ALLEN', amount:1778.65 },
  { year:2022, month:10, agency:'Children, Youth, and Families', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:66535.79 },
  { year:2022, month:10, agency:'Commerce', cat:'Capital Outlays', vendor:'PACIFIC HOSPITAL PRESERVATION', amount:8447.04 },
  { year:2022, month:10, agency:'Commerce', cat:'Goods and Services', vendor:'PACIFIC HOSPITAL PRESERVATION', amount:437434.27 },
  { year:2022, month:10, agency:'Commerce', cat:'Goods and Services', vendor:'SEATTLE COLLEGES', amount:108810.2 },
  { year:2022, month:10, agency:'Commerce', cat:'Goods and Services', vendor:'VINE STREET ASSOCIATES LLC', amount:135642.42 },
  { year:2022, month:10, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'KING CO HOUSING & COMM DEV', amount:33134187.44 },
  { year:2022, month:10, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'PIERCE COUNTY HOUSING PROGRAMS', amount:2500643.57 },
  { year:2022, month:10, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH COUNTY HUMAN SERVICES', amount:8215446.69 },
  { year:2022, month:10, agency:'Commerce', cat:'Personal Service Contracts', vendor:'MUNICIPAL RESEARCH & SVCS CENTER', amount:244416.67 },
  { year:2022, month:10, agency:'Commerce', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:2883.83 },
  { year:2022, month:10, agency:'Commerce', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:13241.25 },
  { year:2022, month:10, agency:'Corrections', cat:'Capital Outlays', vendor:'MOTOROLA SOLUTIONS INC', amount:275067.23 },
  { year:2022, month:10, agency:'Corrections', cat:'Capital Outlays', vendor:'NORTHEAST ELECTRIC LLC', amount:1934121.54 },
  { year:2022, month:10, agency:'Corrections', cat:'Capital Outlays', vendor:'UNIVERSITY MECHANICAL CONTRACTOR', amount:427932.76 },
  { year:2022, month:10, agency:'Corrections', cat:'Debt Service', vendor:'BANK OF NEW YORK MELLON  THE', amount:14092.52 },
  { year:2022, month:10, agency:'Corrections', cat:'Goods and Services', vendor:'CARDINAL HEALTH 130 LLC', amount:1458750.6 },
  { year:2022, month:10, agency:'Corrections', cat:'Goods and Services', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:4091082.54 },
  { year:2022, month:10, agency:'Corrections', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1287855.61 },
  { year:2022, month:10, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN BEHAVIORAL HEALTH SYS', amount:2007156.82 },
  { year:2022, month:10, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'HCA ADMIN ACCOUNTING', amount:1061625.64 },
  { year:2022, month:10, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'SBCTC FUND 001', amount:1576364.17 },
  { year:2022, month:10, agency:'Corrections', cat:'Personal Service Contracts', vendor:'KMB ARCHITECTS INC PS', amount:95427.0 },
  { year:2022, month:10, agency:'Corrections', cat:'Personal Service Contracts', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:36332.94 },
  { year:2022, month:10, agency:'Corrections', cat:'Travel', vendor:'CHEHALIS TRIBAL ENTERPRISES', amount:28089.6 },
  { year:2022, month:10, agency:'Corrections', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:370439.84 },
  { year:2022, month:10, agency:'Corrections', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:46825.7 },
  { year:2022, month:10, agency:'Ecology', cat:'Capital Outlays', vendor:'US BANK PURCHASING CARD PROGRAM', amount:95949.41 },
  { year:2022, month:10, agency:'Ecology', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:596168.74 },
  { year:2022, month:10, agency:'Ecology', cat:'Goods and Services', vendor:'DOT PROPERTY MANAGEMENT', amount:212244.0 },
  { year:2022, month:10, agency:'Ecology', cat:'Grants, Benefits & Client Services', vendor:'KING CO NATURAL RESOURCES', amount:11200229.09 },
  { year:2022, month:10, agency:'Ecology', cat:'Grants, Benefits & Client Services', vendor:'SEATTLE  CITY OF UTIL SOLID WST', amount:10228702.44 },
  { year:2022, month:10, agency:'Ecology', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:183271.49 },
  { year:2022, month:10, agency:'Ecology', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:80520.41 },
  { year:2022, month:10, agency:'Health', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:80415.49 },
  { year:2022, month:10, agency:'Health', cat:'Goods and Services', vendor:'AB STAFFING SOLUTIONS LLC', amount:5409748.55 },
  { year:2022, month:10, agency:'Health', cat:'Goods and Services', vendor:'ACI FEDERAL', amount:3716687.28 },
  { year:2022, month:10, agency:'Health', cat:'Goods and Services', vendor:'IHEALTH LABS INC', amount:16450000.0 },
  { year:2022, month:10, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'KING CO PUBLIC HEALTH', amount:13741867.01 },
  { year:2022, month:10, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH HEALTH DISTRICT', amount:1225654.27 },
  { year:2022, month:10, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'TACOMA PIERCE COUNTY HEALTH DEPT', amount:4191234.61 },
  { year:2022, month:10, agency:'Health', cat:'Personal Service Contracts', vendor:'COLEHOUR & COHEN INC', amount:6020157.37 },
  { year:2022, month:10, agency:'Health', cat:'Personal Service Contracts', vendor:'DISCOVERY HEALTH MD PLLC', amount:939125.66 },
  { year:2022, month:10, agency:'Health', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:41997.52 },
  { year:2022, month:10, agency:'Health', cat:'Travel', vendor:'ENTERPRISE HOLDINGS INC', amount:2872.6 },
  { year:2022, month:10, agency:'Health', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:45802.7 },
  { year:2022, month:10, agency:'Health Care Authority', cat:'Capital Outlays', vendor:'CDW GOVERNMENT INC', amount:173989.76 },
  { year:2022, month:10, agency:'Health Care Authority', cat:'Goods and Services', vendor:'CLIENT NETWORK SERVICES LLC', amount:2788061.32 },
  { year:2022, month:10, agency:'Health Care Authority', cat:'Goods and Services', vendor:'PUBLIC CONSULTING GROUP INC', amount:98883.0 },
  { year:2022, month:10, agency:'Health Care Authority', cat:'Goods and Services', vendor:'WASHINGTON HEALTH BENEFIT EXCHNG', amount:6689182.66 },
  { year:2022, month:10, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'AMERIGROUP WASHINGTON INC', amount:117074613.67 },
  { year:2022, month:10, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'MOLINA HEALTHCARE OF WASHINGTON', amount:395293040.71 },
  { year:2022, month:10, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'UNITED HEALTH CARE OF WASHINGTON', amount:115177451.07 },
  { year:2022, month:10, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'MILLIMAN INC', amount:1137120.0 },
  { year:2022, month:10, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'SEATTLE CHILDRENS HOSPITAL', amount:100583.0 },
  { year:2022, month:10, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'UNIV OF WA', amount:133772.0 },
  { year:2022, month:10, agency:'Health Care Authority', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:5104.16 },
  { year:2022, month:10, agency:'Health Care Authority', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:10291.06 },
  { year:2022, month:10, agency:'Military Department', cat:'Goods and Services', vendor:'PUGET SOUND ENERGY INC', amount:132362.63 },
  { year:2022, month:10, agency:'Military Department', cat:'Goods and Services', vendor:'QWEST CORPORATION', amount:880.99 },
  { year:2022, month:10, agency:'Military Department', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:328456.13 },
  { year:2022, month:10, agency:'Military Department', cat:'Grants, Benefits & Client Services', vendor:'DOH GRANTS', amount:59634.22 },
  { year:2022, month:10, agency:'Military Department', cat:'Grants, Benefits & Client Services', vendor:'TELECOMMUNICATION SYSTEMS INC', amount:909339.89 },
  { year:2022, month:10, agency:'Military Department', cat:'Personal Service Contracts', vendor:'BREMERTON SCHOOL DISTRICT', amount:99890.74 },
  { year:2022, month:10, agency:'Military Department', cat:'Personal Service Contracts', vendor:'ESI ACQUISITION INC', amount:60150.0 },
  { year:2022, month:10, agency:'Military Department', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:21701.79 },
  { year:2022, month:10, agency:'Natural Resources', cat:'Capital Outlays', vendor:'PAPE GROUP  THE', amount:1809311.7 },
  { year:2022, month:10, agency:'Natural Resources', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:521223.08 },
  { year:2022, month:10, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN FOREST MANAGEMENT INC', amount:1910.0 },
  { year:2022, month:10, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'BERNHARD  CHARLES ALLEN', amount:27320.3 },
  { year:2022, month:10, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'ECO DIG LLC', amount:38355.0 },
  { year:2022, month:10, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'TIMMONS GROUP', amount:16428.75 },
  { year:2022, month:10, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'WEST FORK ENVIRONMENTAL INC', amount:23575.0 },
  { year:2022, month:10, agency:'Natural Resources', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:17060.16 },
  { year:2022, month:10, agency:'Natural Resources', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:28895.65 },
  { year:2022, month:10, agency:'Public Schools', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:69656.34 },
  { year:2022, month:10, agency:'Public Schools', cat:'Capital Outlays', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:3529.2 },
  { year:2022, month:10, agency:'Public Schools', cat:'Capital Outlays', vendor:'HP INC', amount:160.82 },
  { year:2022, month:10, agency:'Public Schools', cat:'Goods and Services', vendor:'REGENTS OF THE UNIVERSITY OF CAL', amount:5427781.15 },
  { year:2022, month:10, agency:'Public Schools', cat:'Goods and Services', vendor:'WASHINGTON SCHOOL INFO PROC COOP', amount:11659.78 },
  { year:2022, month:10, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'AUBURN SCHOOL DISTRICT 408', amount:4831721.85 },
  { year:2022, month:10, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'FEDERAL WAY PUBLIC SCHOOLS', amount:25269200.24 },
  { year:2022, month:10, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'WALLA WALLA SCHOOL DIST 140', amount:7446280.99 },
  { year:2022, month:10, agency:'Public Schools', cat:'Personal Service Contracts', vendor:'SCHOOLS OUT WASHINGTON', amount:4346250.0 },
  { year:2022, month:10, agency:'Public Schools', cat:'Personal Service Contracts', vendor:'WASHINGTON SCHOOL PRINCIPALS ED', amount:104859.98 },
  { year:2022, month:10, agency:'Public Schools', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:5914.7 },
  { year:2022, month:10, agency:'Public Schools', cat:'Travel', vendor:'WORTHY HOTELS INC', amount:2163.1 },
  { year:2022, month:10, agency:'Recreation and Conservation Office', cat:'Capital Outlays', vendor:'KIDDER  JAY S', amount:14850.0 },
  { year:2022, month:10, agency:'Recreation and Conservation Office', cat:'Capital Outlays', vendor:'WATERFALL ENGINEERING LLC', amount:3850.0 },
  { year:2022, month:10, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'DES OFFICE FACILITIES', amount:10948.53 },
  { year:2022, month:10, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'ENVIRONMENTAL SYSTEMS RSRCH INST', amount:20400.0 },
  { year:2022, month:10, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'RUDEEN AND ASSOCIATES LLC', amount:48535.0 },
  { year:2022, month:10, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DFW GENERAL ACCOUNT', amount:2133206.98 },
  { year:2022, month:10, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'PARKS CAPITAL PROJECTS', amount:9088.39 },
  { year:2022, month:10, agency:'Recreation and Conservation Office', cat:'Personal Service Contracts', vendor:'ECO LOGICAL RESEARCH INC', amount:12025.93 },
  { year:2022, month:10, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:1972.29 },
  { year:2022, month:10, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'DOTTS  SANDRA RAE', amount:132.79 },
  { year:2022, month:10, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:208.4 },
  { year:2022, month:10, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:1400298.26 },
  { year:2022, month:10, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'LYDIG CONSTRUCTION INC', amount:359672.61 },
  { year:2022, month:10, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'PEASE CONSTRUCTION INC', amount:1585333.15 },
  { year:2022, month:10, agency:'Social and Health Services', cat:'Goods and Services', vendor:'KYNDRYL INC', amount:3066683.12 },
  { year:2022, month:10, agency:'Social and Health Services', cat:'Goods and Services', vendor:'OFM CORE FINANCIALS', amount:4383646.39 },
  { year:2022, month:10, agency:'Social and Health Services', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:2082110.72 },
  { year:2022, month:10, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'CONSUMER DIRECT CARE NETWORK WAS', amount:88203859.32 },
  { year:2022, month:10, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'PUBLIC PARTNERSHIPS LLC', amount:83496703.92 },
  { year:2022, month:10, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'RES-CARE OF WASHINGTON INC.', amount:13125863.69 },
  { year:2022, month:10, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'CTS SERVICES', amount:764366.41 },
  { year:2022, month:10, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'DES INFORMATION SYSTEMS 422', amount:183171.37 },
  { year:2022, month:10, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'MEDEFIS INC', amount:3685262.66 },
  { year:2022, month:10, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'PUBLIC PARTNERSHIPS LLC', amount:2544942.05 },
  { year:2022, month:10, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'UNISYS CORPORATION', amount:326000.0 },
  { year:2022, month:10, agency:'Social and Health Services', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:279137.02 },
  { year:2022, month:10, agency:'Social and Health Services', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:295231.13 },
  { year:2022, month:10, agency:'Social and Health Services', cat:'Travel', vendor:'ZIMMER  PATRICIA JO', amount:2475.82 },
  { year:2022, month:10, agency:'Transportation', cat:'Capital Outlays', vendor:'CLARK CONSTRUCTION LLC', amount:22340648.27 },
  { year:2022, month:10, agency:'Transportation', cat:'Capital Outlays', vendor:'FLATIRON WEST INC THE LANE CONST', amount:3796790.99 },
  { year:2022, month:10, agency:'Transportation', cat:'Capital Outlays', vendor:'GRAHAM CONTRACTING LTD', amount:1523346.91 },
  { year:2022, month:10, agency:'Transportation', cat:'Goods and Services', vendor:'RAINIER INC', amount:4815737.65 },
  { year:2022, month:10, agency:'Transportation', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:5809364.85 },
  { year:2022, month:10, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'COVINGTON  CITY OF', amount:861376.73 },
  { year:2022, month:10, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'KENMORE  CITY OF', amount:568499.44 },
  { year:2022, month:10, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'SHORELINE  CITY OF', amount:2559087.87 },
  { year:2022, month:10, agency:'Transportation', cat:'Intra-Agency Reimbursements', vendor:'DEPARTMENT OF TRANSPORTATION', amount:9738.86 },
  { year:2022, month:10, agency:'Transportation', cat:'Personal Service Contracts', vendor:'JACOBS ENGINEERING GROUP INC', amount:161815.42 },
  { year:2022, month:10, agency:'Transportation', cat:'Personal Service Contracts', vendor:'WSP USA INC', amount:77493.31 },
  { year:2022, month:10, agency:'Transportation', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:4847.53 },
  { year:2022, month:10, agency:'Transportation', cat:'Travel', vendor:'OLYMPIC SUITES INC', amount:4711.72 },
  { year:2022, month:10, agency:'Transportation', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:80407.17 },
  { year:2022, month:11, agency:'Children, Youth, and Families', cat:'Capital Outlays', vendor:'THORNBURG COMPUTER SERVICES LLC', amount:644832.39 },
  { year:2022, month:11, agency:'Children, Youth, and Families', cat:'Debt Service', vendor:'QWEST', amount:23629.59 },
  { year:2022, month:11, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:3572005.16 },
  { year:2022, month:11, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'DSHS FSO INTERAGENCY', amount:4106840.62 },
  { year:2022, month:11, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KING CO FINANCE', amount:5016189.6 },
  { year:2022, month:11, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KUEHG CORP', amount:1978666.4 },
  { year:2022, month:11, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'PUGET SOUND EDUC SVC DIST 121', amount:100000.0 },
  { year:2022, month:11, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'IMAGINE INSTITUTE  THE', amount:1063630.12 },
  { year:2022, month:11, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:1817215.16 },
  { year:2022, month:11, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'WASHINGTON STATE CHILD CARE RES', amount:2424207.5 },
  { year:2022, month:11, agency:'Children, Youth, and Families', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:386690.3 },
  { year:2022, month:11, agency:'Children, Youth, and Families', cat:'Travel', vendor:'FURMAN  ROGER ALLEN', amount:1241.39 },
  { year:2022, month:11, agency:'Children, Youth, and Families', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:55968.86 },
  { year:2022, month:11, agency:'Commerce', cat:'Capital Outlays', vendor:'PACIFIC HOSPITAL PRESERVATION', amount:206260.97 },
  { year:2022, month:11, agency:'Commerce', cat:'Goods and Services', vendor:'PACIFIC HOSPITAL PRESERVATION', amount:451581.3 },
  { year:2022, month:11, agency:'Commerce', cat:'Goods and Services', vendor:'SEATTLE COLLEGES', amount:108810.2 },
  { year:2022, month:11, agency:'Commerce', cat:'Goods and Services', vendor:'VINE STREET ASSOCIATES LLC', amount:135642.42 },
  { year:2022, month:11, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'KING CO HOUSING & COMM DEV', amount:35317127.04 },
  { year:2022, month:11, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'PIERCE COUNTY HOUSING PROGRAMS', amount:6486381.44 },
  { year:2022, month:11, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH COUNTY HUMAN SERVICES', amount:6428206.05 },
  { year:2022, month:11, agency:'Commerce', cat:'Personal Service Contracts', vendor:'MUNICIPAL RESEARCH & SVCS CENTER', amount:244416.67 },
  { year:2022, month:11, agency:'Commerce', cat:'Travel', vendor:'DAHLGREN  KARL C', amount:4310.84 },
  { year:2022, month:11, agency:'Commerce', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:6586.46 },
  { year:2022, month:11, agency:'Commerce', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:12919.24 },
  { year:2022, month:11, agency:'Corrections', cat:'Capital Outlays', vendor:'MOTOROLA SOLUTIONS INC', amount:3324214.89 },
  { year:2022, month:11, agency:'Corrections', cat:'Capital Outlays', vendor:'NORTHEAST ELECTRIC LLC', amount:844741.15 },
  { year:2022, month:11, agency:'Corrections', cat:'Capital Outlays', vendor:'UNIVERSITY MECHANICAL CONTRACTOR', amount:16159.76 },
  { year:2022, month:11, agency:'Corrections', cat:'Debt Service', vendor:'BANK OF NEW YORK MELLON  THE', amount:14092.51 },
  { year:2022, month:11, agency:'Corrections', cat:'Goods and Services', vendor:'CARDINAL HEALTH 130 LLC', amount:1750638.88 },
  { year:2022, month:11, agency:'Corrections', cat:'Goods and Services', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:4221396.42 },
  { year:2022, month:11, agency:'Corrections', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1698076.75 },
  { year:2022, month:11, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN BEHAVIORAL HEALTH SYS', amount:2585016.11 },
  { year:2022, month:11, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'HCA ADMIN ACCOUNTING', amount:1178122.88 },
  { year:2022, month:11, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'SBCTC FUND 001', amount:1576364.17 },
  { year:2022, month:11, agency:'Corrections', cat:'Personal Service Contracts', vendor:'INTEGRATED SOLUTIONS GROUP LLC', amount:81050.0 },
  { year:2022, month:11, agency:'Corrections', cat:'Personal Service Contracts', vendor:'KMB ARCHITECTS INC PS', amount:132962.98 },
  { year:2022, month:11, agency:'Corrections', cat:'Personal Service Contracts', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:31478.34 },
  { year:2022, month:11, agency:'Corrections', cat:'Travel', vendor:'CHEHALIS TRIBAL ENTERPRISES', amount:28089.6 },
  { year:2022, month:11, agency:'Corrections', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:372982.19 },
  { year:2022, month:11, agency:'Corrections', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:33629.78 },
  { year:2022, month:11, agency:'Ecology', cat:'Capital Outlays', vendor:'CANO ROOFING INC', amount:8352.0 },
  { year:2022, month:11, agency:'Ecology', cat:'Capital Outlays', vendor:'US BANK PURCHASING CARD PROGRAM', amount:108962.77 },
  { year:2022, month:11, agency:'Ecology', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:539299.34 },
  { year:2022, month:11, agency:'Ecology', cat:'Goods and Services', vendor:'DOT PROPERTY MANAGEMENT', amount:212244.0 },
  { year:2022, month:11, agency:'Ecology', cat:'Grants, Benefits & Client Services', vendor:'LOTT CLEAN WATER ALLIANCE', amount:10301579.53 },
  { year:2022, month:11, agency:'Ecology', cat:'Personal Service Contracts', vendor:'BUREAU OF RECLAMATION', amount:11880.45 },
  { year:2022, month:11, agency:'Ecology', cat:'Personal Service Contracts', vendor:'DFW GENERAL ACCOUNT', amount:31682.06 },
  { year:2022, month:11, agency:'Ecology', cat:'Personal Service Contracts', vendor:'RCFB CAPITAL PROJECTS', amount:2734720.82 },
  { year:2022, month:11, agency:'Ecology', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:191882.63 },
  { year:2022, month:11, agency:'Ecology', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:53474.42 },
  { year:2022, month:11, agency:'Health', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:69604.58 },
  { year:2022, month:11, agency:'Health', cat:'Goods and Services', vendor:'AB STAFFING SOLUTIONS LLC', amount:3508307.46 },
  { year:2022, month:11, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'KING CO PUBLIC HEALTH', amount:20667663.6 },
  { year:2022, month:11, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH HEALTH DISTRICT', amount:2938084.75 },
  { year:2022, month:11, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'TACOMA PIERCE COUNTY HEALTH DEPT', amount:805974.62 },
  { year:2022, month:11, agency:'Health', cat:'Interagency Reimbursements', vendor:'SEC IMAGING SVCS FUND 470', amount:1530.4 },
  { year:2022, month:11, agency:'Health', cat:'Personal Service Contracts', vendor:'COLEHOUR & COHEN INC', amount:1032682.15 },
  { year:2022, month:11, agency:'Health', cat:'Personal Service Contracts', vendor:'DISCOVERY HEALTH MD PLLC', amount:1429015.81 },
  { year:2022, month:11, agency:'Health', cat:'Personal Service Contracts', vendor:'OSPI GENERAL FUND 001', amount:14548855.73 },
  { year:2022, month:11, agency:'Health', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:97215.55 },
  { year:2022, month:11, agency:'Health', cat:'Travel', vendor:'ENTERPRISE HOLDINGS INC', amount:2670.0 },
  { year:2022, month:11, agency:'Health', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:91179.53 },
  { year:2022, month:11, agency:'Health Care Authority', cat:'Capital Outlays', vendor:'CDW GOVERNMENT INC', amount:34797.95 },
  { year:2022, month:11, agency:'Health Care Authority', cat:'Goods and Services', vendor:'CLIENT NETWORK SERVICES LLC', amount:3126733.75 },
  { year:2022, month:11, agency:'Health Care Authority', cat:'Goods and Services', vendor:'WASHINGTON HEALTH BENEFIT EXCHNG', amount:645252.42 },
  { year:2022, month:11, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'AMERIGROUP WASHINGTON INC', amount:113486988.54 },
  { year:2022, month:11, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'MOLINA HEALTHCARE OF WASHINGTON', amount:396770867.73 },
  { year:2022, month:11, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'UNITED HEALTH CARE OF WASHINGTON', amount:118560278.06 },
  { year:2022, month:11, agency:'Health Care Authority', cat:'Interagency Reimbursements', vendor:'CRISIS CONNECTION', amount:93750.0 },
  { year:2022, month:11, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'MILLIMAN INC', amount:782817.5 },
  { year:2022, month:11, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'SEATTLE CHILDRENS HOSPITAL', amount:267995.5 },
  { year:2022, month:11, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'UNIV OF WA', amount:269516.3 },
  { year:2022, month:11, agency:'Health Care Authority', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:5784.05 },
  { year:2022, month:11, agency:'Health Care Authority', cat:'Travel', vendor:'ORBOM  RAYAN J', amount:652.45 },
  { year:2022, month:11, agency:'Health Care Authority', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:14698.85 },
  { year:2022, month:11, agency:'Military Department', cat:'Capital Outlays', vendor:'BURTON CONSTRUCTION INC', amount:7456.9 },
  { year:2022, month:11, agency:'Military Department', cat:'Capital Outlays', vendor:'FOWLER GENERAL CONSTRUCTION INC', amount:464701.65 },
  { year:2022, month:11, agency:'Military Department', cat:'Goods and Services', vendor:'PUGET SOUND ENERGY INC', amount:132922.13 },
  { year:2022, month:11, agency:'Military Department', cat:'Goods and Services', vendor:'QWEST CORPORATION', amount:3437.59 },
  { year:2022, month:11, agency:'Military Department', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:132469.32 },
  { year:2022, month:11, agency:'Military Department', cat:'Grants, Benefits & Client Services', vendor:'DOH GRANTS', amount:64582.52 },
  { year:2022, month:11, agency:'Military Department', cat:'Personal Service Contracts', vendor:'BREMERTON SCHOOL DISTRICT', amount:99890.74 },
  { year:2022, month:11, agency:'Military Department', cat:'Personal Service Contracts', vendor:'ESI ACQUISITION INC', amount:22350.0 },
  { year:2022, month:11, agency:'Military Department', cat:'Personal Service Contracts', vendor:'HDR ENGINEERING INC', amount:10650.0 },
  { year:2022, month:11, agency:'Military Department', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:49403.8 },
  { year:2022, month:11, agency:'Military Department', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:23062.88 },
  { year:2022, month:11, agency:'Natural Resources', cat:'Capital Outlays', vendor:'PAPE GROUP  THE', amount:375363.09 },
  { year:2022, month:11, agency:'Natural Resources', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:235448.1 },
  { year:2022, month:11, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN FOREST MANAGEMENT INC', amount:10000.0 },
  { year:2022, month:11, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'BERNHARD  CHARLES ALLEN', amount:28889.0 },
  { year:2022, month:11, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'ECO DIG LLC', amount:38563.0 },
  { year:2022, month:11, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'MANKOWSKI ENVIRONMENTAL LLC', amount:27538.5 },
  { year:2022, month:11, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'TIMMONS GROUP', amount:18463.75 },
  { year:2022, month:11, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'WEST FORK ENVIRONMENTAL INC', amount:31691.82 },
  { year:2022, month:11, agency:'Natural Resources', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:21137.5 },
  { year:2022, month:11, agency:'Natural Resources', cat:'Travel', vendor:'MUNZING  DANIELLE R', amount:6854.36 },
  { year:2022, month:11, agency:'Natural Resources', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:42740.74 },
  { year:2022, month:11, agency:'Public Schools', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:23436.36 },
  { year:2022, month:11, agency:'Public Schools', cat:'Capital Outlays', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:1615.84 },
  { year:2022, month:11, agency:'Public Schools', cat:'Capital Outlays', vendor:'HP INC', amount:17910.23 },
  { year:2022, month:11, agency:'Public Schools', cat:'Goods and Services', vendor:'REGENTS OF THE UNIVERSITY OF CAL', amount:661491.04 },
  { year:2022, month:11, agency:'Public Schools', cat:'Goods and Services', vendor:'WASHINGTON SCHOOL INFO PROC COOP', amount:750.0 },
  { year:2022, month:11, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'FEDERAL WAY PUBLIC SCHOOLS', amount:4188395.6 },
  { year:2022, month:11, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'WALLA WALLA SCHOOL DIST 140', amount:6238241.69 },
  { year:2022, month:11, agency:'Public Schools', cat:'Personal Service Contracts', vendor:'CAMBIUM ASSESSMENT INC', amount:3132003.0 },
  { year:2022, month:11, agency:'Public Schools', cat:'Personal Service Contracts', vendor:'WASHINGTON SCHOOL PRINCIPALS ED', amount:329780.79 },
  { year:2022, month:11, agency:'Public Schools', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:7705.32 },
  { year:2022, month:11, agency:'Recreation and Conservation Office', cat:'Capital Outlays', vendor:'KIDDER  JAY S', amount:22410.0 },
  { year:2022, month:11, agency:'Recreation and Conservation Office', cat:'Capital Outlays', vendor:'WARRANTY PLUS SERVICE CTR INC', amount:51170.75 },
  { year:2022, month:11, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'DES OFFICE FACILITIES', amount:12838.23 },
  { year:2022, month:11, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'ENVIRONMENTAL SYSTEMS RSRCH INST', amount:7179.64 },
  { year:2022, month:11, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'RUDEEN AND ASSOCIATES LLC', amount:37896.0 },
  { year:2022, month:11, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DFW GENERAL ACCOUNT', amount:2249536.53 },
  { year:2022, month:11, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DNR DEPOSIT ACCT', amount:936746.73 },
  { year:2022, month:11, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'PARKS CAPITAL PROJECTS', amount:1391352.5 },
  { year:2022, month:11, agency:'Recreation and Conservation Office', cat:'Personal Service Contracts', vendor:'ECO LOGICAL RESEARCH INC', amount:8604.52 },
  { year:2022, month:11, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:2366.9 },
  { year:2022, month:11, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:2158.12 },
  { year:2022, month:11, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:407474.91 },
  { year:2022, month:11, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'LYDIG CONSTRUCTION INC', amount:498097.49 },
  { year:2022, month:11, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'PEASE CONSTRUCTION INC', amount:1003514.88 },
  { year:2022, month:11, agency:'Social and Health Services', cat:'Goods and Services', vendor:'KYNDRYL INC', amount:2914670.04 },
  { year:2022, month:11, agency:'Social and Health Services', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:3275643.36 },
  { year:2022, month:11, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'CONSUMER DIRECT CARE NETWORK WAS', amount:138100147.71 },
  { year:2022, month:11, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'PUBLIC PARTNERSHIPS LLC', amount:23638976.47 },
  { year:2022, month:11, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'RES-CARE OF WASHINGTON INC.', amount:12655725.37 },
  { year:2022, month:11, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'CTS SERVICES', amount:751604.93 },
  { year:2022, month:11, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'DES INFORMATION SYSTEMS 422', amount:168501.98 },
  { year:2022, month:11, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'MEDEFIS INC', amount:13140818.19 },
  { year:2022, month:11, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'PUBLIC PARTNERSHIPS LLC', amount:40741.56 },
  { year:2022, month:11, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'UNISYS CORPORATION', amount:326000.0 },
  { year:2022, month:11, agency:'Social and Health Services', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:301651.04 },
  { year:2022, month:11, agency:'Social and Health Services', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:113344.46 },
  { year:2022, month:11, agency:'Social and Health Services', cat:'Travel', vendor:'ZIMMER  PATRICIA JO', amount:2628.95 },
  { year:2022, month:11, agency:'Transportation', cat:'Capital Outlays', vendor:'CLARK CONSTRUCTION LLC', amount:21249738.58 },
  { year:2022, month:11, agency:'Transportation', cat:'Capital Outlays', vendor:'FLATIRON WEST INC THE LANE CONST', amount:4239456.04 },
  { year:2022, month:11, agency:'Transportation', cat:'Capital Outlays', vendor:'GRAHAM CONTRACTING LTD', amount:10832560.82 },
  { year:2022, month:11, agency:'Transportation', cat:'Goods and Services', vendor:'DES RISK MGMT SELF INSUR CLAIM', amount:475330.04 },
  { year:2022, month:11, agency:'Transportation', cat:'Goods and Services', vendor:'RAINIER INC', amount:5578026.41 },
  { year:2022, month:11, agency:'Transportation', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:5254982.87 },
  { year:2022, month:11, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'COVINGTON  CITY OF', amount:58554.66 },
  { year:2022, month:11, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'KENMORE  CITY OF', amount:205795.59 },
  { year:2022, month:11, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'SHORELINE  CITY OF', amount:167720.52 },
  { year:2022, month:11, agency:'Transportation', cat:'Intra-Agency Reimbursements', vendor:'DOT MOTOR VEHICLE ACCOUNT', amount:680.45 },
  { year:2022, month:11, agency:'Transportation', cat:'Personal Service Contracts', vendor:'JACOBS ENGINEERING GROUP INC', amount:203909.45 },
  { year:2022, month:11, agency:'Transportation', cat:'Personal Service Contracts', vendor:'LIBERUM LLC', amount:537717.5 },
  { year:2022, month:11, agency:'Transportation', cat:'Personal Service Contracts', vendor:'WSP USA INC', amount:112415.97 },
  { year:2022, month:11, agency:'Transportation', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:4542.31 },
  { year:2022, month:11, agency:'Transportation', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:154082.93 },
  { year:2022, month:12, agency:'Children, Youth, and Families', cat:'Capital Outlays', vendor:'BAYLEY CONSTRUCTION LP', amount:2444076.26 },
  { year:2022, month:12, agency:'Children, Youth, and Families', cat:'Capital Outlays', vendor:'LINCOLN CONSTRUCTION INC', amount:220780.57 },
  { year:2022, month:12, agency:'Children, Youth, and Families', cat:'Capital Outlays', vendor:'THORNBURG COMPUTER SERVICES LLC', amount:1798.7 },
  { year:2022, month:12, agency:'Children, Youth, and Families', cat:'Debt Service', vendor:'QWEST', amount:47998.54 },
  { year:2022, month:12, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:7374847.4 },
  { year:2022, month:12, agency:'Children, Youth, and Families', cat:'Goods and Services', vendor:'DSHS FSO INTERAGENCY', amount:178901.04 },
  { year:2022, month:12, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KING CO FINANCE', amount:2720885.03 },
  { year:2022, month:12, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'KUEHG CORP', amount:2373205.15 },
  { year:2022, month:12, agency:'Children, Youth, and Families', cat:'Grants, Benefits & Client Services', vendor:'PUGET SOUND EDUC SVC DIST 121', amount:7310473.32 },
  { year:2022, month:12, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'IMAGINE INSTITUTE  THE', amount:293761.96 },
  { year:2022, month:12, agency:'Children, Youth, and Families', cat:'Personal Service Contracts', vendor:'WASHINGTON STATE CHILD CARE RES', amount:2364242.59 },
  { year:2022, month:12, agency:'Children, Youth, and Families', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:376410.69 },
  { year:2022, month:12, agency:'Children, Youth, and Families', cat:'Travel', vendor:'FURMAN  ROGER ALLEN', amount:1361.33 },
  { year:2022, month:12, agency:'Children, Youth, and Families', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:101480.77 },
  { year:2022, month:12, agency:'Commerce', cat:'Capital Outlays', vendor:'PACIFIC HOSPITAL PRESERVATION', amount:227870.28 },
  { year:2022, month:12, agency:'Commerce', cat:'Goods and Services', vendor:'PACIFIC HOSPITAL PRESERVATION', amount:436095.96 },
  { year:2022, month:12, agency:'Commerce', cat:'Goods and Services', vendor:'SEATTLE COLLEGES', amount:108810.2 },
  { year:2022, month:12, agency:'Commerce', cat:'Goods and Services', vendor:'VINE STREET ASSOCIATES LLC', amount:161402.03 },
  { year:2022, month:12, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'KING CO HOUSING & COMM DEV', amount:3177794.84 },
  { year:2022, month:12, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'PIERCE COUNTY HOUSING PROGRAMS', amount:4802028.13 },
  { year:2022, month:12, agency:'Commerce', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH COUNTY HUMAN SERVICES', amount:4983449.72 },
  { year:2022, month:12, agency:'Commerce', cat:'Personal Service Contracts', vendor:'MUNICIPAL RESEARCH & SVCS CENTER', amount:244416.67 },
  { year:2022, month:12, agency:'Commerce', cat:'Travel', vendor:'DAHLGREN  KARL C', amount:1619.72 },
  { year:2022, month:12, agency:'Commerce', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:7236.0 },
  { year:2022, month:12, agency:'Commerce', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:38267.97 },
  { year:2022, month:12, agency:'Corrections', cat:'Capital Outlays', vendor:'MOTOROLA SOLUTIONS INC', amount:73011.37 },
  { year:2022, month:12, agency:'Corrections', cat:'Capital Outlays', vendor:'NORTHEAST ELECTRIC LLC', amount:855831.29 },
  { year:2022, month:12, agency:'Corrections', cat:'Debt Service', vendor:'BANK OF NEW YORK MELLON  THE', amount:14092.51 },
  { year:2022, month:12, agency:'Corrections', cat:'Goods and Services', vendor:'CARDINAL HEALTH 130 LLC', amount:2193344.21 },
  { year:2022, month:12, agency:'Corrections', cat:'Goods and Services', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:4532557.31 },
  { year:2022, month:12, agency:'Corrections', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1825628.12 },
  { year:2022, month:12, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN BEHAVIORAL HEALTH SYS', amount:299894.05 },
  { year:2022, month:12, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'HCA ADMIN ACCOUNTING', amount:1246238.33 },
  { year:2022, month:12, agency:'Corrections', cat:'Grants, Benefits & Client Services', vendor:'SBCTC FUND 001', amount:1576364.17 },
  { year:2022, month:12, agency:'Corrections', cat:'Personal Service Contracts', vendor:'INTEGRATED SOLUTIONS GROUP LLC', amount:132245.0 },
  { year:2022, month:12, agency:'Corrections', cat:'Personal Service Contracts', vendor:'KMB ARCHITECTS INC PS', amount:144461.0 },
  { year:2022, month:12, agency:'Corrections', cat:'Personal Service Contracts', vendor:'UW-GRANT & CONTRACT ACCOUNTING', amount:40408.7 },
  { year:2022, month:12, agency:'Corrections', cat:'Travel', vendor:'CHEHALIS TRIBAL ENTERPRISES', amount:25027.2 },
  { year:2022, month:12, agency:'Corrections', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:379122.99 },
  { year:2022, month:12, agency:'Corrections', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:53996.62 },
  { year:2022, month:12, agency:'Ecology', cat:'Capital Outlays', vendor:'US BANK PURCHASING CARD PROGRAM', amount:69994.06 },
  { year:2022, month:12, agency:'Ecology', cat:'Goods and Services', vendor:'ATG LEGAL SVCS', amount:581849.02 },
  { year:2022, month:12, agency:'Ecology', cat:'Grants, Benefits & Client Services', vendor:'SEATTLE  CITY OF UTIL SOLID WST', amount:57919.7 },
  { year:2022, month:12, agency:'Ecology', cat:'Personal Service Contracts', vendor:'BUREAU OF RECLAMATION', amount:37218.44 },
  { year:2022, month:12, agency:'Ecology', cat:'Personal Service Contracts', vendor:'DFW GENERAL ACCOUNT', amount:577099.78 },
  { year:2022, month:12, agency:'Ecology', cat:'Personal Service Contracts', vendor:'RCFB CAPITAL PROJECTS', amount:1669697.72 },
  { year:2022, month:12, agency:'Ecology', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:139677.08 },
  { year:2022, month:12, agency:'Ecology', cat:'Travel', vendor:'STEHEKIN OUTFITTERS LLC', amount:23663.55 },
  { year:2022, month:12, agency:'Ecology', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:42734.61 },
  { year:2022, month:12, agency:'Health', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:69646.74 },
  { year:2022, month:12, agency:'Health', cat:'Capital Outlays', vendor:'FORMA CONSTRUCTION COMPANY', amount:55048.56 },
  { year:2022, month:12, agency:'Health', cat:'Goods and Services', vendor:'AB STAFFING SOLUTIONS LLC', amount:30079.02 },
  { year:2022, month:12, agency:'Health', cat:'Goods and Services', vendor:'ACI FEDERAL', amount:32180492.2 },
  { year:2022, month:12, agency:'Health', cat:'Goods and Services', vendor:'IHEALTH LABS INC', amount:10970000.0 },
  { year:2022, month:12, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'KING CO PUBLIC HEALTH', amount:29606775.35 },
  { year:2022, month:12, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'SNOHOMISH HEALTH DISTRICT', amount:1324134.63 },
  { year:2022, month:12, agency:'Health', cat:'Grants, Benefits & Client Services', vendor:'TACOMA PIERCE COUNTY HEALTH DEPT', amount:45994.1 },
  { year:2022, month:12, agency:'Health', cat:'Personal Service Contracts', vendor:'COLEHOUR & COHEN INC', amount:21781.38 },
  { year:2022, month:12, agency:'Health', cat:'Personal Service Contracts', vendor:'DISCOVERY HEALTH MD PLLC', amount:2292399.78 },
  { year:2022, month:12, agency:'Health', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:51975.63 },
  { year:2022, month:12, agency:'Health', cat:'Travel', vendor:'ENTERPRISE HOLDINGS INC', amount:4352.02 },
  { year:2022, month:12, agency:'Health', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:75234.59 },
  { year:2022, month:12, agency:'Health Care Authority', cat:'Capital Outlays', vendor:'CDW GOVERNMENT INC', amount:19876.89 },
  { year:2022, month:12, agency:'Health Care Authority', cat:'Goods and Services', vendor:'CLIENT NETWORK SERVICES LLC', amount:3826116.73 },
  { year:2022, month:12, agency:'Health Care Authority', cat:'Goods and Services', vendor:'PUBLIC CONSULTING GROUP INC', amount:184511771.82 },
  { year:2022, month:12, agency:'Health Care Authority', cat:'Goods and Services', vendor:'WASHINGTON HEALTH BENEFIT EXCHNG', amount:2490850.15 },
  { year:2022, month:12, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'AMERIGROUP WASHINGTON INC', amount:6358165.14 },
  { year:2022, month:12, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'MOLINA HEALTHCARE OF WASHINGTON', amount:33895994.84 },
  { year:2022, month:12, agency:'Health Care Authority', cat:'Grants, Benefits & Client Services', vendor:'UNITED HEALTH CARE OF WASHINGTON', amount:9520798.17 },
  { year:2022, month:12, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'MILLIMAN INC', amount:771693.75 },
  { year:2022, month:12, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'SEATTLE CHILDRENS HOSPITAL', amount:102291.0 },
  { year:2022, month:12, agency:'Health Care Authority', cat:'Personal Service Contracts', vendor:'UNIV OF WA', amount:234462.91 },
  { year:2022, month:12, agency:'Health Care Authority', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:5520.51 },
  { year:2022, month:12, agency:'Health Care Authority', cat:'Travel', vendor:'ORBOM  RAYAN J', amount:822.35 },
  { year:2022, month:12, agency:'Health Care Authority', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:41168.51 },
  { year:2022, month:12, agency:'Military Department', cat:'Capital Outlays', vendor:'BURTON CONSTRUCTION INC', amount:42811.83 },
  { year:2022, month:12, agency:'Military Department', cat:'Capital Outlays', vendor:'FOWLER GENERAL CONSTRUCTION INC', amount:136766.16 },
  { year:2022, month:12, agency:'Military Department', cat:'Goods and Services', vendor:'PUGET SOUND ENERGY INC', amount:104622.23 },
  { year:2022, month:12, agency:'Military Department', cat:'Goods and Services', vendor:'QWEST CORPORATION', amount:15714.41 },
  { year:2022, month:12, agency:'Military Department', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:220805.08 },
  { year:2022, month:12, agency:'Military Department', cat:'Grants, Benefits & Client Services', vendor:'TELECOMMUNICATION SYSTEMS INC', amount:1818679.78 },
  { year:2022, month:12, agency:'Military Department', cat:'Personal Service Contracts', vendor:'BREMERTON SCHOOL DISTRICT', amount:98911.12 },
  { year:2022, month:12, agency:'Military Department', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:18214.43 },
  { year:2022, month:12, agency:'Natural Resources', cat:'Capital Outlays', vendor:'PAPE GROUP  THE', amount:180931.17 },
  { year:2022, month:12, agency:'Natural Resources', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:740275.66 },
  { year:2022, month:12, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'AMERICAN FOREST MANAGEMENT INC', amount:2850.0 },
  { year:2022, month:12, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'BERNHARD  CHARLES ALLEN', amount:5369.0 },
  { year:2022, month:12, agency:'Natural Resources', cat:'Grants, Benefits & Client Services', vendor:'ECO DIG LLC', amount:32049.0 },
  { year:2022, month:12, agency:'Natural Resources', cat:'Personal Service Contracts', vendor:'TIMMONS GROUP', amount:10925.0 },
  { year:2022, month:12, agency:'Natural Resources', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:22948.6 },
  { year:2022, month:12, agency:'Natural Resources', cat:'Travel', vendor:'MUNZING  DANIELLE R', amount:161.72 },
  { year:2022, month:12, agency:'Natural Resources', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:177891.66 },
  { year:2022, month:12, agency:'Public Schools', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:28165.82 },
  { year:2022, month:12, agency:'Public Schools', cat:'Capital Outlays', vendor:'DOC CORRECTIONAL INDUSTRIES', amount:1909.03 },
  { year:2022, month:12, agency:'Public Schools', cat:'Capital Outlays', vendor:'HP INC', amount:11855.55 },
  { year:2022, month:12, agency:'Public Schools', cat:'Goods and Services', vendor:'UNIVERSITY OF WISCONSIN', amount:27000.0 },
  { year:2022, month:12, agency:'Public Schools', cat:'Goods and Services', vendor:'WASHINGTON SCHOOL INFO PROC COOP', amount:750.0 },
  { year:2022, month:12, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'AUBURN SCHOOL DISTRICT 408', amount:503322.88 },
  { year:2022, month:12, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'FEDERAL WAY PUBLIC SCHOOLS', amount:1022370.55 },
  { year:2022, month:12, agency:'Public Schools', cat:'Grants, Benefits & Client Services', vendor:'WALLA WALLA SCHOOL DIST 140', amount:5881616.35 },
  { year:2022, month:12, agency:'Public Schools', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:9863.97 },
  { year:2022, month:12, agency:'Recreation and Conservation Office', cat:'Capital Outlays', vendor:'WATERFALL ENGINEERING LLC', amount:10861.73 },
  { year:2022, month:12, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'DES OFFICE FACILITIES', amount:10948.53 },
  { year:2022, month:12, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'ENVIRONMENTAL SYSTEMS RSRCH INST', amount:34000.0 },
  { year:2022, month:12, agency:'Recreation and Conservation Office', cat:'Goods and Services', vendor:'RUDEEN AND ASSOCIATES LLC', amount:44763.5 },
  { year:2022, month:12, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DFW GENERAL ACCOUNT', amount:892138.63 },
  { year:2022, month:12, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'DNR DEPOSIT ACCT', amount:6082.02 },
  { year:2022, month:12, agency:'Recreation and Conservation Office', cat:'Grants, Benefits & Client Services', vendor:'PARKS CAPITAL PROJECTS', amount:1435507.55 },
  { year:2022, month:12, agency:'Recreation and Conservation Office', cat:'Personal Service Contracts', vendor:'ECO LOGICAL RESEARCH INC', amount:14312.93 },
  { year:2022, month:12, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:1960.52 },
  { year:2022, month:12, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'DOTTS  SANDRA RAE', amount:1767.39 },
  { year:2022, month:12, agency:'Recreation and Conservation Office', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:1583.3 },
  { year:2022, month:12, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'DELL MARKETING LP', amount:265861.44 },
  { year:2022, month:12, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'LYDIG CONSTRUCTION INC', amount:464973.36 },
  { year:2022, month:12, agency:'Social and Health Services', cat:'Capital Outlays', vendor:'PEASE CONSTRUCTION INC', amount:742993.03 },
  { year:2022, month:12, agency:'Social and Health Services', cat:'Goods and Services', vendor:'KYNDRYL INC', amount:2981735.39 },
  { year:2022, month:12, agency:'Social and Health Services', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:4364037.32 },
  { year:2022, month:12, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'CONSUMER DIRECT CARE NETWORK WAS', amount:169972287.14 },
  { year:2022, month:12, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'PUBLIC PARTNERSHIPS LLC', amount:19084646.18 },
  { year:2022, month:12, agency:'Social and Health Services', cat:'Grants, Benefits & Client Services', vendor:'RES-CARE OF WASHINGTON INC.', amount:12844570.15 },
  { year:2022, month:12, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'CTS SERVICES', amount:700192.84 },
  { year:2022, month:12, agency:'Social and Health Services', cat:'Intra-Agency Reimbursements', vendor:'DES INFORMATION SYSTEMS 422', amount:143116.18 },
  { year:2022, month:12, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'MEDEFIS INC', amount:11421106.09 },
  { year:2022, month:12, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'PUBLIC PARTNERSHIPS LLC', amount:4800967.21 },
  { year:2022, month:12, agency:'Social and Health Services', cat:'Personal Service Contracts', vendor:'UNISYS CORPORATION', amount:326000.0 },
  { year:2022, month:12, agency:'Social and Health Services', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:281491.99 },
  { year:2022, month:12, agency:'Social and Health Services', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:156907.83 },
  { year:2022, month:12, agency:'Social and Health Services', cat:'Travel', vendor:'ZIMMER  PATRICIA JO', amount:1592.17 },
  { year:2022, month:12, agency:'Transportation', cat:'Capital Outlays', vendor:'CLARK CONSTRUCTION LLC', amount:16878238.79 },
  { year:2022, month:12, agency:'Transportation', cat:'Capital Outlays', vendor:'FLATIRON WEST INC THE LANE CONST', amount:2791745.23 },
  { year:2022, month:12, agency:'Transportation', cat:'Capital Outlays', vendor:'GRAHAM CONTRACTING LTD', amount:5771601.16 },
  { year:2022, month:12, agency:'Transportation', cat:'Debt Service', vendor:'CHELAN COUNTY TREASURER', amount:174.56 },
  { year:2022, month:12, agency:'Transportation', cat:'Goods and Services', vendor:'RAINIER INC', amount:6203669.4 },
  { year:2022, month:12, agency:'Transportation', cat:'Goods and Services', vendor:'US BANK PURCHASING CARD PROGRAM', amount:6035132.62 },
  { year:2022, month:12, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'KENMORE  CITY OF', amount:441764.08 },
  { year:2022, month:12, agency:'Transportation', cat:'Grants, Benefits & Client Services', vendor:'SHORELINE  CITY OF', amount:347892.27 },
  { year:2022, month:12, agency:'Transportation', cat:'Intra-Agency Reimbursements', vendor:'DOT FUND 784 INTERFUND', amount:283.12 },
  { year:2022, month:12, agency:'Transportation', cat:'Personal Service Contracts', vendor:'JACOBS ENGINEERING GROUP INC', amount:207341.25 },
  { year:2022, month:12, agency:'Transportation', cat:'Personal Service Contracts', vendor:'WSP USA INC', amount:47479.68 },
  { year:2022, month:12, agency:'Transportation', cat:'Travel', vendor:'DES MOTOR TRANS DIV', amount:3132.32 },
  { year:2022, month:12, agency:'Transportation', cat:'Travel', vendor:'US BANK PURCHASING CARD PROGRAM', amount:179209.64 }
];

// ── Helpers ──────────────────────────────────────────────────────
const fmt = (n: number): string => {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(0)}K`;
  return `$${n.toLocaleString()}`;
};

const card: CSSProperties = {
  background: T.cardBg,
  borderRadius: 2,
  boxShadow: T.shadow,
  border: `1px solid ${T.border}`,
};

// ── Sparkline ────────────────────────────────────────────────────
function Sparkline({ data, color }: { data: number[]; color: string }) {
  if (!data || data.length < 2) return null;
  const max = Math.max(...data), min = Math.min(...data);
  const range = max - min || 1;
  const W = 80, H = 28;
  const pts = data
    .map((v, i) => `${(i / (data.length - 1)) * W},${H - 4 - ((v - min) / range) * (H - 8)}`)
    .join(' ');
  return (
    <svg width={W} height={H} style={{ overflow: 'hidden', display: 'block' }}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
    </svg>
  );
}

// ── Custom Tooltip ────────────────────────────────────────────────
function ChartTip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ ...card, padding: '8px 12px', fontSize: 12, fontFamily: 'Roboto, sans-serif' }}>
      <div style={{ color: T.muted, marginBottom: 3 }}>{label}</div>
      <div style={{ color: T.primary, fontWeight: 500 }}>{fmt(payload[0]?.value)}</div>
    </div>
  );
}

function TreemapCell({ x, y, width, height, name, fill }: any) {
  return width > 30 && height > 20 ? (
    <g>
      <rect x={x} y={y} width={width} height={height} fill={fill} rx={2} />
      {width > 60 && <text x={x + 8} y={y + 18} fill="#fff" fontSize={11} fontFamily="Roboto">{String(name).slice(0, Math.floor(width / 7))}</text>}
    </g>
  ) : (
    <rect x={x} y={y} width={width} height={height} fill={fill} rx={2} />
  );
}

// ── Main Component ────────────────────────────────────────────────
export default function SpendingDashboard() {
  const [agency,    setAgency]    = useState('All');
  const [cat,       setCat]       = useState('All');
  const [quarter,   setQuarter]   = useState<FiscalQuarter>('All');
  const [drilldown, setDrilldown] = useState<Drilldown>({});
  const [chartMode, setChartMode] = useState<ChartMode>('bar-vertical');
  const [showLog,   setShowLog]   = useState(false);
  const [aiAngles,  setAiAngles]  = useState<any[]>([]);
  const [aiLoading, setAiLoading] = useState(false);

  // ── Filtered data ──────────────────────────────────────────────
  const filtered = useMemo(() =>
    DATA.filter((d: PaymentRecord) =>
      (agency === 'All' || d.agency === agency || drilldown.agency === d.agency) &&
      (cat    === 'All' || d.cat    === cat    || drilldown.cat    === d.cat)    &&
      (quarter === 'All' || QUARTER_MONTHS[quarter as FiscalQuarter]?.includes(d.month))           &&
      (!drilldown.agency || d.agency === drilldown.agency)                       &&
      (!drilldown.cat    || d.cat    === drilldown.cat)
    ),
    [agency, cat, quarter, drilldown]
  );

  const total = useMemo(() => filtered.reduce((s, d) => s + d.amount, 0), [filtered]);

  const byAgency = useMemo((): AgencyRow[] => {
    const m: Record<string, number> = {};
    filtered.forEach(d => { m[d.agency] = (m[d.agency] ?? 0) + d.amount; });
    return Object.entries(m)
      .map(([name, amount]) => ({ name: name.length > 18 ? name.slice(0, 16) + '…' : name, fullName: name, amount }))
      .sort((a, b) => b.amount - a.amount).slice(0, 8);
  }, [filtered]);

  const byCat = useMemo((): CategoryRow[] => {
    const m: Record<string, number> = {};
    filtered.forEach(d => { m[d.cat] = (m[d.cat] ?? 0) + d.amount; });
    return Object.entries(m)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [filtered]);

  const byMonth = useMemo((): MonthRow[] => {
    const m: Record<string, number> = {};
    filtered.forEach(d => {
      const k = `${d.year}-${String(d.month).padStart(2, '0')}`;
      m[k] = (m[k] ?? 0) + d.amount;
    });
    return Object.entries(m).sort(([a], [b]) => a < b ? -1 : 1)
      .map(([month, amount]) => ({ month, amount }));
  }, [filtered]);

  const byVendor = useMemo((): VendorRow[] => {
    const m: Record<string, number> = {};
    filtered.forEach(d => { m[d.vendor] = (m[d.vendor] ?? 0) + d.amount; });
    return Object.entries(m)
      .map(([vendor, total]) => ({
        vendor, total,
        agency: filtered.find(d => d.vendor === vendor)?.agency ?? '',
      }))
      .sort((a, b) => b.total - a.total).slice(0, 10);
  }, [filtered]);

  const treemapData = useMemo((): TreemapRow[] =>
    byAgency.map((a, i) => ({ name: a.name, size: a.amount, fill: CHART_COLORS[i % CHART_COLORS.length] })),
    [byAgency]
  );

  const scatterData = useMemo((): ScatterPoint[] =>
    filtered.map(d => ({
      x: (d.year - 2021) * 12 + (d.month - 1),
      y: d.amount / 1e6,
      name: d.vendor,
    })),
    [filtered]
  );

  const insights = useMemo(() => generateInsights(filtered), [filtered]);

  // ── Breadcrumb ──────────────────────────────────────────────────
  const breadcrumbs = [
    { label: 'All Agencies', active: !drilldown.agency, onClick: () => setDrilldown({}) },
    ...(drilldown.agency ? [{ label: drilldown.agency, active: !drilldown.cat, onClick: () => setDrilldown({ agency: drilldown.agency }) }] : []),
    ...(drilldown.cat    ? [{ label: drilldown.cat,    active: true,           onClick: null }] : []),
  ];

  const agencies = useMemo(() => ['All', ...[...new Set(DATA.map(d => d.agency))].sort()], []);
  const cats     = useMemo(() => ['All', ...[...new Set(DATA.map(d => d.cat))].sort()],    []);

  const CHART_MODES: { id: ChartMode; label: string }[] = [
    { id: 'bar-vertical',   label: 'Column' },
    { id: 'bar-horizontal', label: 'Bar'    },
    { id: 'line',           label: 'Line'   },
    { id: 'area',           label: 'Area'   },
    { id: 'treemap',        label: 'Treemap'},
    { id: 'scatter',        label: 'Scatter'},
    { id: 'table',          label: 'Table'  },
  ];

  // ── AI Story Angles ─────────────────────────────────────────────
  const getAngles = async () => {
    setAiLoading(true);
    const summary = { totalSpend: fmt(total), topAgency: byAgency[0]?.fullName, topVendor: byVendor[0]?.vendor, filters: { agency, cat, quarter } };
    const requestBody = {
      model: ANTHROPIC_MODEL,
      max_tokens: 800,
      messages: [{ role: 'user', content: `Return ONLY JSON array of 3 investigative story angles for WA State spending data: total ${summary.totalSpend}, top agency ${summary.topAgency}, top vendor ${summary.topVendor}. Format: [{"headline":"...","angle":"...","dataPoint":"..."}]` }],
    };
    logAiEvent({ source: 'story_angles', kind: 'input', input: requestBody, meta: summary });
    try {
      if (!ANTHROPIC_API_KEY) {
        throw new Error('Missing VITE_ANTHROPIC_API_KEY');
      }
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify(requestBody),
      });
      const data = await res.json();
      const text = data.content.map((c: any) => c.text || '').join('').replace(/```json|```/g, '').trim();
      logAiEvent({ source: 'story_angles', kind: 'output', input: summary, output: text });
      setAiAngles(JSON.parse(text));
    } catch (e) {
      logAiEvent({ source: 'story_angles', kind: 'error', input: summary, output: String(e) });
    }
    setAiLoading(false);
  };

  // ── Shared style helpers ─────────────────────────────────────────
  const selStyle: CSSProperties = {
    border: `1px solid ${T.borderMd}`, borderRadius: 2, padding: '5px 10px',
    fontSize: 13, fontFamily: 'Roboto, sans-serif', color: T.text,
    background: T.cardBg, cursor: 'pointer', outline: 'none',
  };

  // ── Primary chart renderer ────────────────────────────────────────
  const renderPrimaryChart = () => {
    if (byAgency.length === 0) return <div style={{ textAlign: 'center', color: T.muted, padding: 40 }}>No data</div>;

    switch (chartMode) {
      case 'bar-vertical':
        return (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={byAgency} margin={{ left: 8, right: 16, top: 8, bottom: 40 }}>
              <CartesianGrid vertical={false} stroke={T.border} />
              <XAxis dataKey="name" tick={{ fill: T.muted, fontSize: 10, fontFamily: 'Roboto' }} angle={-35} textAnchor="end" axisLine={false} tickLine={false} />
              <YAxis tickFormatter={fmt} tick={{ fill: T.muted, fontSize: 10, fontFamily: 'Roboto' }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTip />} cursor={{ fill: T.primaryBg }} />
              <Bar dataKey="amount" radius={[2, 2, 0, 0]} onClick={(d: any) => setDrilldown({ agency: d.fullName || d.name })}>
                {byAgency.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        );

      case 'bar-horizontal':
        return (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={byAgency} layout="vertical" margin={{ left: 8, right: 32, top: 4, bottom: 4 }}>
              <CartesianGrid horizontal={false} stroke={T.border} />
              <XAxis type="number" tickFormatter={fmt} tick={{ fill: T.muted, fontSize: 10, fontFamily: 'Roboto' }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" width={130} tick={{ fill: T.text, fontSize: 11, fontFamily: 'Roboto' }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTip />} cursor={{ fill: T.primaryBg }} />
              <Bar dataKey="amount" radius={[0, 2, 2, 0]} onClick={(d: any) => setDrilldown({ agency: d.fullName || d.name })}>
                {byAgency.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        );

      case 'line':
        return (
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={byMonth} margin={{ left: 8, right: 16, top: 8, bottom: 4 }}>
              <CartesianGrid stroke={T.border} vertical={false} />
              <XAxis dataKey="month" tick={{ fill: T.muted, fontSize: 10, fontFamily: 'Roboto' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={fmt} tick={{ fill: T.muted, fontSize: 10, fontFamily: 'Roboto' }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTip />} />
              <Line type="monotone" dataKey="amount" stroke={T.primary} strokeWidth={2.5} dot={{ fill: T.primary, r: 3 }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        );

      case 'area':
        return (
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={byMonth} margin={{ left: 8, right: 16, top: 8, bottom: 4 }}>
              <defs>
                <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor={T.primary} stopOpacity={0.15} />
                  <stop offset="95%" stopColor={T.primary} stopOpacity={0}    />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={T.border} vertical={false} />
              <XAxis dataKey="month" tick={{ fill: T.muted, fontSize: 10, fontFamily: 'Roboto' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={fmt} tick={{ fill: T.muted, fontSize: 10, fontFamily: 'Roboto' }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTip />} />
              <Area type="monotone" dataKey="amount" stroke={T.primary} strokeWidth={2} fill="url(#areaGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        );

      case 'treemap':
        return (
          <ResponsiveContainer width="100%" height={280}>
            <Treemap data={treemapData} dataKey="size" stroke={T.cardBg}
              content={<TreemapCell />}
            />
          </ResponsiveContainer>
        );

      case 'scatter':
        return (
          <ResponsiveContainer width="100%" height={280}>
            <ScatterChart margin={{ left: 8, right: 16, top: 8, bottom: 4 }}>
              <CartesianGrid stroke={T.border} />
              <XAxis dataKey="x" type="number" name="Month Index" tick={{ fill: T.muted, fontSize: 10, fontFamily: 'Roboto' }} axisLine={false} tickLine={false} />
              <YAxis dataKey="y" type="number" name="Amount ($M)" tickFormatter={v => `$${v}M`} tick={{ fill: T.muted, fontSize: 10, fontFamily: 'Roboto' }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ strokeDasharray: '3 3' }} formatter={(v: any, name: string) => [name === 'y' ? `$${(+v).toFixed(1)}M` : v, name === 'y' ? 'Amount' : 'Month']} contentStyle={{ ...card, fontSize: 12, fontFamily: 'Roboto' }} />
              <Scatter data={scatterData} fill={T.primary} fillOpacity={0.6} />
            </ScatterChart>
          </ResponsiveContainer>
        );

      case 'table':
        return (
          <div style={{ overflowX: 'auto', maxHeight: 280 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, fontFamily: 'Roboto' }}>
              <thead>
                <tr style={{ background: T.pageBg }}>
                  {['Agency', 'Total Spend', '% of Total'].map(h => (
                    <th key={h} style={{ padding: '8px 12px', textAlign: h === 'Agency' ? 'left' : 'right', fontSize: 11, fontWeight: 500, color: T.muted, borderBottom: `2px solid ${T.borderMd}` }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {byAgency.map((a, i) => (
                  <tr key={i} style={{ borderBottom: `1px solid ${T.border}`, cursor: 'pointer' }}
                    onClick={() => setDrilldown({ agency: (a as any).fullName || a.name })}>
                    <td style={{ padding: '8px 12px', color: T.primary }}>{(a as any).fullName || a.name}</td>
                    <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 500 }}>{fmt(a.amount)}</td>
                    <td style={{ padding: '8px 12px', textAlign: 'right', color: T.muted }}>{total > 0 ? ((a.amount / total) * 100).toFixed(1) + '%' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
    }
  };

  // ── Render ────────────────────────────────────────────────────────
  return (
    <div style={{ background: T.pageBg, minHeight: '100vh', fontFamily: 'Roboto, sans-serif', color: T.text }}>

      {/* HEADER */}
      <header style={{ background: T.primary, padding: '0 24px', height: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 28, height: 28, background: 'rgba(255,255,255,0.2)', borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ color: '#fff', fontWeight: 700, fontSize: 14 }}>📊</span>
          </div>
          <span style={{ color: '#fff', fontFamily: 'Poppins, sans-serif', fontWeight: 600, fontSize: 16 }}>
            Washington State · Spending Tracker
          </span>
          <span style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12, marginLeft: 4 }}>FY 2022 · Jul 2021–Jun 2022</span>
        </div>
            <button onClick={() => setShowLog(v => !v)} style={{ background: 'rgba(255,255,255,0.15)', border: 'none', color: '#fff', padding: '4px 10px', borderRadius: 2, cursor: 'pointer', fontSize: 11, fontFamily: 'Roboto' }}>
          AI Log ({getAiAuditLog().length})
        </button>
      </header>

      {/* BREADCRUMB */}
      <div style={{ background: T.cardBg, borderBottom: `1px solid ${T.border}`, padding: '8px 24px', display: 'flex', alignItems: 'center', gap: 0 }}>
        {breadcrumbs.map((b, i) => (
          <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 0 }}>
            {i > 0 && <span style={{ color: T.light, margin: '0 8px', fontSize: 12 }}>›</span>}
            {b.onClick
              ? <button onClick={b.onClick} style={{ background: 'none', border: 'none', color: T.primary, cursor: 'pointer', fontSize: 13, padding: 0, fontFamily: 'Roboto' }}>{b.label}</button>
              : <span style={{ color: b.active ? T.text : T.muted, fontSize: 13, fontWeight: b.active ? 500 : 400 }}>{b.label}</span>
            }
          </span>
        ))}
      </div>

      <div style={{ padding: '16px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>

        {/* FILTERS + CHART MODE */}
        <div style={{ ...card, padding: '12px 16px', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, color: T.muted, fontWeight: 500 }}>Filter:</span>
            <select style={selStyle} value={agency} onChange={e => setAgency(e.target.value)}>{agencies.map(a => <option key={a}>{a}</option>)}</select>
            <select style={selStyle} value={cat}    onChange={e => setCat(e.target.value)}>{cats.map(c => <option key={c}>{c}</option>)}</select>
            <select style={selStyle} value={quarter} onChange={e => setQuarter(e.target.value as FiscalQuarter)}>
              <option value="All">All Quarters</option>
              <option>Q1 (Jul–Sep)</option>
              <option>Q2 (Oct–Dec)</option>
              <option>Q3 (Jan–Mar)</option>
              <option>Q4 (Apr–Jun)</option>
            </select>
            {(agency !== 'All' || cat !== 'All' || quarter !== 'All') && (
              <button
                onClick={() => {
                  setAgency('All');
                  setCat('All');
                  setQuarter('All');
                  setDrilldown({});
                }}
                style={{ ...selStyle, color: T.danger, borderColor: T.danger }}
              >
                ✕ Clear
              </button>
            )}
          </div>
          {/* Chart Mode Toggle */}
          <div style={{ display: 'flex', gap: 2, background: T.pageBg, borderRadius: 3, padding: 2 }}>
            {CHART_MODES.map(m => (
              <button key={m.id} onClick={() => setChartMode(m.id)} style={{
                padding: '4px 10px', borderRadius: 2, border: 'none', cursor: 'pointer',
                fontSize: 11, fontFamily: 'Roboto',
                background: chartMode === m.id ? T.cardBg : 'transparent',
                color:      chartMode === m.id ? T.primary : T.muted,
                fontWeight: chartMode === m.id ? 500 : 400,
                boxShadow:  chartMode === m.id ? T.shadow : 'none',
              }}>{m.label}</button>
            ))}
          </div>
        </div>

        {/* KPI CARDS */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12 }}>
          {[
            { label: 'Total Spend',     val: fmt(total),                                              icon: '💰', color: T.primary  },
            { label: 'Transactions',    val: filtered.length.toLocaleString(),                        icon: '📋', color: T.success  },
            { label: 'Top Agency',      val: (byAgency[0] as any)?.fullName || byAgency[0]?.name || '—', icon: '🏛️', color: T.warning  },
            { label: 'Largest Vendor',  val: byVendor[0] ? `${byVendor[0].vendor.split(' ').slice(0,2).join(' ')} — ${fmt(byVendor[0].total)}` : '—', icon: '🏢', color: T.purple },
          ].map((k, i) => (
            <div key={i} style={{ ...card, padding: '14px 16px', borderTop: `3px solid ${k.color}` }}>
              <div style={{ fontSize: 11, color: T.muted, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>{k.label}</div>
              <div style={{ fontSize: i < 2 ? 22 : 13, fontFamily: i < 2 ? 'Poppins, sans-serif' : 'Roboto', fontWeight: 600, color: k.color, lineHeight: 1.3 }}>{k.val}</div>
            </div>
          ))}
        </div>

        {/* MAIN CHART + CATEGORY PIE */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: 14 }}>
          <div style={{ ...card, padding: '14px 4px 8px' }}>
            <div style={{ paddingLeft: 14, marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 13, fontFamily: 'Poppins, sans-serif', fontWeight: 600, color: T.text }}>
                {drilldown.agency ? drilldown.agency : 'Spending by Agency'}
              </span>
              {!['treemap','scatter','table','line','area'].includes(chartMode) && (
                <span style={{ fontSize: 11, color: T.muted }}>Click bar to drill down</span>
              )}
            </div>
            {renderPrimaryChart()}
          </div>

          <div style={{ ...card, padding: '14px 14px 10px' }}>
            <div style={{ fontSize: 13, fontFamily: 'Poppins, sans-serif', fontWeight: 600, color: T.text, marginBottom: 10 }}>By Category</div>
            <ResponsiveContainer width="100%" height={160}>
              <PieChart>
                <Pie data={byCat} cx="50%" cy="50%" innerRadius={42} outerRadius={68} dataKey="value" paddingAngle={2}
                  onClick={(d: any) => setDrilldown(prev => ({ ...prev, cat: d.name }))}>
                  {byCat.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v: any) => [fmt(+v), '']} contentStyle={{ ...card, fontSize: 12, fontFamily: 'Roboto' }} />
              </PieChart>
            </ResponsiveContainer>
            {byCat.map((c, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: `1px solid ${T.border}`, cursor: 'pointer' }}
                onClick={() => setDrilldown(prev => ({ ...prev, cat: c.name }))}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <div style={{ width: 8, height: 8, borderRadius: 1, background: CHART_COLORS[i % CHART_COLORS.length], flexShrink: 0 }} />
                  <span style={{ fontSize: 11, color: T.text }}>{c.name}</span>
                </div>
                <span style={{ fontSize: 11, color: T.muted, fontWeight: 500 }}>{fmt(c.value)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* TREND */}
        {byMonth.length >= 2 && (
          <div style={{ ...card, padding: '14px 4px 8px' }}>
            <div style={{ paddingLeft: 14, marginBottom: 10, fontSize: 13, fontFamily: 'Poppins, sans-serif', fontWeight: 600, color: T.text }}>
              Monthly Spending Trend
            </div>
            <ResponsiveContainer width="100%" height={130}>
              <AreaChart data={byMonth} margin={{ left: 8, right: 16, top: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor={T.primary} stopOpacity={0.12} />
                    <stop offset="95%" stopColor={T.primary} stopOpacity={0}    />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={T.border} vertical={false} />
                <XAxis dataKey="month" tick={{ fill: T.muted, fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={fmt} tick={{ fill: T.muted, fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTip />} />
                <Area type="monotone" dataKey="amount" stroke={T.primary} strokeWidth={2} fill="url(#trendGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* ML INSIGHTS */}
        <div>
          <div style={{ fontSize: 13, fontFamily: 'Poppins, sans-serif', fontWeight: 600, color: T.text, marginBottom: 10 }}>
            ML Analytics Insights
            <span style={{ fontSize: 11, color: T.muted, fontWeight: 400, marginLeft: 8 }}>
              Linear regression · Z-score anomaly · Moving avg forecast · HHI concentration · YoY growth
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 10 }}>
            {insights.map(ins => {
              const sev = SEV_MAP[ins.severity];
              return (
                <div key={ins.id} style={{ ...card, padding: 14, borderLeft: `3px solid ${sev.bar}` }}>
                  <div style={{ fontSize: 10, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.06em', color: T.muted, marginBottom: 6 }}>{ins.title}</div>
                  <div style={{ fontSize: 18, fontFamily: 'Poppins, sans-serif', fontWeight: 700, color: sev.color, marginBottom: 4 }}>{ins.value}</div>
                  {ins.sparkData && <div style={{ marginBottom: 6 }}><Sparkline data={ins.sparkData} color={sev.bar} /></div>}
                  <div style={{ fontSize: 10, color: T.muted, lineHeight: 1.5 }}>{ins.description}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* VENDOR TABLE */}
        <div style={{ ...card, overflow: 'hidden' }}>
          <div style={{ padding: '12px 16px', borderBottom: `1px solid ${T.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13, fontFamily: 'Poppins, sans-serif', fontWeight: 600, color: T.text }}>Top Vendors</span>
            <button onClick={getAngles} disabled={aiLoading} style={{ background: T.primary, border: 'none', color: '#fff', padding: '5px 14px', borderRadius: 2, cursor: 'pointer', fontSize: 12, fontFamily: 'Roboto', opacity: aiLoading ? 0.7 : 1 }}>
              {aiLoading ? 'Analyzing…' : '✦ Story Angles'}
            </button>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ background: T.pageBg }}>
                {['#', 'Vendor', 'Agency', 'Total Paid', '% Share'].map((h, i) => (
                  <th key={h} style={{ padding: '7px 14px', textAlign: i > 2 ? 'right' : 'left', fontSize: 11, fontWeight: 500, color: T.muted, borderBottom: `2px solid ${T.borderMd}` }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {byVendor.map((v, i) => (
                <tr key={v.vendor} style={{ borderBottom: `1px solid ${T.border}` }}>
                  <td style={{ padding: '8px 14px', color: T.light, fontSize: 11 }}>{i + 1}</td>
                  <td style={{ padding: '8px 14px', color: T.primary, fontWeight: i === 0 ? 500 : 400 }}>{v.vendor}</td>
                  <td style={{ padding: '8px 14px', color: T.muted }}>{v.agency.split(' ').slice(0, 3).join(' ')}</td>
                  <td style={{ padding: '8px 14px', textAlign: 'right', fontWeight: 500 }}>{fmt(v.total)}</td>
                  <td style={{ padding: '8px 14px', textAlign: 'right', color: T.muted }}>{total > 0 ? ((v.total / total) * 100).toFixed(1) + '%' : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* AI Story Angles */}
        {aiAngles.length > 0 && (
          <div>
            <div style={{ fontSize: 13, fontFamily: 'Poppins, sans-serif', fontWeight: 600, marginBottom: 10, color: T.text }}>
              Story Angles <span style={{ color: T.muted, fontWeight: 400, fontSize: 11 }}>· AI generated · logged</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12 }}>
              {aiAngles.map((a: any, i: number) => (
                <div key={i} style={{ ...card, padding: 16, borderTop: `3px solid ${CHART_COLORS[i]}` }}>
                  <div style={{ fontSize: 14, fontFamily: 'Poppins, sans-serif', fontWeight: 600, marginBottom: 8, color: T.text, lineHeight: 1.35 }}>{a.headline}</div>
                  <div style={{ fontSize: 12, color: T.muted, lineHeight: 1.65, marginBottom: 8 }}>{a.angle}</div>
                  {a.dataPoint && <div style={{ fontSize: 10, color: T.primary, borderTop: `1px solid ${T.border}`, paddingTop: 8 }}>DATA: {a.dataPoint}</div>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* AI Audit Log */}
        {showLog && (
          <div style={{ ...card, padding: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 500, color: T.muted, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>AI Audit Log ({getAiAuditLog().length})</div>
            <div style={{ maxHeight: 260, overflowY: 'auto', paddingRight: 8 }}>
              {getAiAuditLog().length === 0
                ? <div style={{ color: T.light, fontSize: 12 }}>No AI interactions yet.</div>
                : getAiAuditLog().map((e, i) => (
                  <div key={i} style={{ borderTop: `1px solid ${T.border}`, padding: '7px 0', fontSize: 11 }}>
                    <span style={{ color: T.primary }}>[{e.id}]</span> <span style={{ color: T.muted }}>{e.ts}</span> <span>{e.source}:{e.kind}</span>
                    <div style={{ color: T.light, fontSize: 10, marginTop: 2 }}>{String(e.input).slice(0, 150)}</div>
                  </div>
                ))
              }
            </div>
          </div>
        )}

      </div>
    </div>
  );
}