export type PublicScreen =
  | 'home'
  | 'branches'
  | 'tree'
  | 'events'
  | 'memory'
  | 'profile'
  | 'about'
  | 'additions'
  | 'familyLab'
  | 'person'
  | 'giving'
  | 'quran'
  | 'aidRequest'
  | 'familyBoard'
  | 'womenAdmin'
  | 'familyAdmin'
  | 'delegateInbox';

export type BranchWorkStatusCounts = {
  employed: number;
  retired: number;
  unemployed: number;
  unset: number;
};

export type BranchEducationDegreeCounts = {
  intermediate: number;
  secondary: number;
  diploma: number;
  bachelor: number;
  master: number;
  doctorate: number;
  unset: number;
};

export type Branch = {
  id: string;
  name: string;
  fullName?: string;
  summary: string;
  familiesCount: number;
  membersCount: number;
  /** أحياء حسب الحالة الوظيفية — إن وُجد العمود في المصدر. */
  workStatus?: BranchWorkStatusCounts;
  /** أحياء حسب الدرجة العلمية — إن وُجد العمود في المصدر. */
  educationDegree?: BranchEducationDegreeCounts;
};

export type TreeParent = {
  id: number;
  branchKey: string;
  name: string;
};

export type TreeChild = {
  id: number;
  branchKey: string;
  parentName: string;
  name: string;
  birthOrder: number | null;
  birthDateGregorian: string | null;
  birthDateHijri: string | null;
  birthYear: number | null;
  deathDateGregorian?: string | null;
  deathDateHijri?: string | null;
  city: string | null;
  area: string | null;
  isDeceased: boolean | null;
  gender?: string | null;
  photoUrl?: string | null;
  /** employed | retired | unemployed */
  workStatus?: string | null;
  /** جهة العمل / وين موظف — نص حر */
  workplace?: string | null;
  /** intermediate | secondary | diploma | bachelor | master | doctorate */
  educationDegree?: string | null;
  /**
   * Family woman married to a husband outside the Zidan tree.
   * Self path: no widow/divorced label and no husband name.
   */
  marriedOutside?: boolean | null;
};

export type TreePerson = {
  id: string;
  name: string;
  fullName?: string;
  birthOrder?: number | null;
  birthDateGregorian?: string | null;
  birthDateHijri?: string | null;
  birthYear?: number | null;
  deathDateGregorian?: string | null;
  deathDateHijri?: string | null;
  city?: string | null;
  area?: string | null;
  isDeceased?: boolean | null;
  photoUrl?: string | null;
  meta?: string;
  children?: TreePerson[];
};

export type FamilyEvent = {
  id: string;
  category: 'happy' | 'health' | 'condolence';
  categoryLabel: string;
  title: string;
  type?: string;
  person: string;
  date: string;
  eventDate?: string;
  details: string;
  imageUrl?: string;
  videoUrl?: string;
  branch: string;
  branchKey?: string;
  sourcePhone?: string | null;
  hospitalName?: string;
  hospitalDepartment?: string;
  contactMethod?: 'visit' | 'call' | 'whatsapp' | string;
  contactPhone?: string;
  visitDateFrom?: string;
  visitDateTo?: string;
  visitTimeFrom?: string;
  visitTimeTo?: string;
  placeKind?: string;
  placeName?: string;
  lat?: number | null;
  lng?: number | null;
  createdAt?: string;
  showDays?: number | null;
  showAt?: string;
  endAt?: string;
  showBeforeDays?: number | null;
  manualHidden?: boolean;
  rawDetails?: string | Record<string, unknown> | null;
};

export type PublicAffinityStats = {
  total: number;
  insideCount: number;
  outsideCount: number;
  unknownCount: number;
  insidePct: number;
  outsidePct: number;
  unknownPct: number;
  topInsideBranches: Array<{ name: string; count: number }>;
};

export type MemberRequest = {
  id: string;
  requestId: string;
  kind: string;
  status: 'pending' | 'approved' | 'rejected' | string;
  branchKey?: string;
  createdAt?: string;
  decisionDate?: string;
  rejectionReason?: string;
};
