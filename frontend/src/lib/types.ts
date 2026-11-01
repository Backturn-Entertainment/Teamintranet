export interface User {
  id: number;
  username: string;
  email?: string;
  displayName: string;
  roleId: number;
  roleName: string;
  roleColor: string;
  roleLevel: number;
  permissions: string[];
  avatar: string;
  background: string;
  totpEnabled: boolean;
  isActive: boolean;
  isBanned: boolean;
  banReason?: string;
  banUntil?: string;
  createdAt: string;
  lastSeenAt?: string;
}

export interface Role {
  id: number;
  name: string;
  color: string;
  level: number;
  permissions: string[];
  isSystem: boolean;
  userCount: number;
  createdAt: string;
}

export interface PermissionInfo {
  key: string;
  label: string;
  group: string;
}

export interface MeResponse {
  user: User;
  unreadNotifications: number;
}

export interface TwoFactorChallenge {
  twoFactorRequired: true;
  challenge: string;
}

export interface NewsItem {
  id: number;
  title: string;
  body: string;
  pinned: boolean;
  authorId: number;
  authorName: string;
  authorAvatar: string;
  authorRoleColor: string;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: number;
  name: string;
  description: string;
  status: "active" | "paused" | "completed" | "archived";
  progress: number;
  link: string;
  ownerId: number;
  ownerName: string;
  ownerAvatar: string;
  createdAt: string;
}

export interface Warning {
  id: number;
  userId: number;
  userName: string;
  userAvatar: string;
  moderatorId: number;
  moderatorName: string;
  reason: string;
  severity: "low" | "medium" | "high";
  points: number;
  active: boolean;
  revokedByName: string;
  revokedAt: string;
  createdAt: string;
}

export interface Ban {
  id: number;
  userId: number;
  userName: string;
  userAvatar: string;
  moderatorId: number;
  moderatorName: string;
  reason: string;
  expiresAt: string;
  active: boolean;
  liftedByName: string;
  liftedAt: string;
  createdAt: string;
}

export interface RankChange {
  id: number;
  userId: number;
  userName: string;
  userAvatar: string;
  actorId: number;
  actorName: string;
  type: "promote" | "demote" | "change";
  fromRoleName: string;
  toRoleName: string;
  reason: string;
  createdAt: string;
}

export interface Vacation {
  id: number;
  userId: number;
  userName: string;
  userAvatar: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  decidedByName: string;
  decidedAt: string;
  createdAt: string;
}

export interface CloudFile {
  id: number;
  name: string;
  size: number;
  mime: string;
  ownerId: number;
  ownerName: string;
  ownerAvatar: string;
  visibility: "team" | "private";
  folder: string;
  createdAt: string;
}

export interface AppNotification {
  id: number;
  title: string;
  body: string;
  kind: "info" | "success" | "warning" | "danger";
  link: string;
  read: boolean;
  createdAt: string;
}

export interface AuditEntry {
  id: number;
  actorId: number;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface OnlineMember {
  id: number;
  displayName: string;
  avatar: string;
  roleName: string;
  roleColor: string;
  lastSeenAt: string;
}

export interface MonthlyCount {
  month: string;
  count: number;
}

export interface DashboardData {
  counts: {
    members: number;
    online: number;
    warnings: number;
    bans: number;
    pendingVacations: number;
    activeProjects: number;
    news: number;
    cloudFiles: number;
  };
  unreadNotifications: number;
  warningsByMonth: MonthlyCount[];
  recentNews: NewsItem[];
  projects: Project[];
  upcomingAbsences: Vacation[];
  onlineMembers: OnlineMember[];
  recentActivity?: AuditEntry[];
}

export interface DiscordStatus {
  configured: boolean;
  masked: string;
  source: "" | "settings" | "environment";
  events: string[];
}

export interface ListResponse<T> {
  items: T[];
}

export interface UsersResponse extends ListResponse<User> {
  canManage: boolean;
}

export interface VacationsResponse extends ListResponse<Vacation> {
  canManage: boolean;
}

export interface CloudResponse extends ListResponse<CloudFile> {
  totalSize: number;
}

export interface NotificationsResponse extends ListResponse<AppNotification> {
  unread: number;
}

export interface TwoFactorSetup {
  secret: string;
  otpauthUrl: string;
}
