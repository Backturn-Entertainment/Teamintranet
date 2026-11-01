import { api } from "./api";
import type {
  AppNotification,
  AuditEntry,
  Ban,
  CloudFile,
  CloudResponse,
  DashboardData,
  DiscordStatus,
  ListResponse,
  MeResponse,
  NewsItem,
  NotificationsResponse,
  PermissionInfo,
  Project,
  RankChange,
  Role,
  TwoFactorChallenge,
  TwoFactorSetup,
  User,
  UsersResponse,
  Vacation,
  VacationsResponse,
  Warning
} from "./types";

export const endpoints = {
  auth: {
    login: (username: string, password: string) =>
      api.post<MeResponse | TwoFactorChallenge>("/auth/login", { username, password }),
    verifyTwoFactor: (challenge: string, code: string) =>
      api.post<MeResponse>("/auth/2fa", { challenge, code }),
    me: () => api.get<MeResponse>("/auth/me"),
    logout: () => api.post<{ ok: boolean }>("/auth/logout")
  },

  profile: {
    update: (data: { displayName?: string; email?: string; background?: string }) =>
      api.patch<MeResponse>("/me", data),
    changePassword: (currentPassword: string, newPassword: string) =>
      api.post<{ ok: boolean }>("/me/password", { currentPassword, newPassword }),
    uploadAvatar: (formData: FormData) => api.upload<MeResponse>("/me/avatar", formData),
    uploadBackground: (formData: FormData) => api.upload<MeResponse>("/me/background", formData)
  },

  twoFactor: {
    setup: () => api.post<TwoFactorSetup>("/me/2fa/setup"),
    enable: (code: string) => api.post<MeResponse>("/me/2fa/enable", { code }),
    disable: (password: string, code: string) =>
      api.post<MeResponse>("/me/2fa/disable", { password, code })
  },

  dashboard: () => api.get<DashboardData>("/dashboard"),

  users: {
    list: () => api.get<UsersResponse>("/users"),
    create: (data: {
      username: string;
      email: string;
      displayName: string;
      password: string;
      roleId: number;
    }) => api.post<User>("/users", data),
    update: (id: number, data: { roleId?: number; isActive?: boolean; displayName?: string }) =>
      api.patch<User>(`/users/${id}`, data),
    setPassword: (id: number, password: string) =>
      api.post<{ ok: boolean }>(`/users/${id}/password`, { password })
  },

  roles: {
    list: () => api.get<ListResponse<Role>>("/roles"),
    permissions: () => api.get<ListResponse<PermissionInfo>>("/permissions"),
    create: (data: {
      name: string;
      color: string;
      level: number;
      permissions: string[];
    }) => api.post<Role>("/roles", data),
    update: (id: number, data: {
      name: string;
      color: string;
      level: number;
      permissions: string[];
    }) => api.patch<Role>(`/roles/${id}`, data),
    remove: (id: number) => api.delete<{ ok: boolean }>(`/roles/${id}`)
  },

  news: {
    list: () => api.get<ListResponse<NewsItem>>("/news"),
    create: (data: { title: string; body: string; pinned: boolean }) =>
      api.post<NewsItem>("/news", data),
    update: (id: number, data: { title: string; body: string; pinned: boolean }) =>
      api.patch<NewsItem>(`/news/${id}`, data),
    remove: (id: number) => api.delete<{ ok: boolean }>(`/news/${id}`)
  },

  projects: {
    list: () => api.get<ListResponse<Project>>("/projects"),
    create: (data: ProjectInput) => api.post<Project>("/projects", data),
    update: (id: number, data: ProjectInput) => api.patch<Project>(`/projects/${id}`, data),
    remove: (id: number) => api.delete<{ ok: boolean }>(`/projects/${id}`)
  },

  warnings: {
    list: () => api.get<ListResponse<Warning>>("/warnings"),
    create: (data: { userId: number; reason: string; severity: string; points: number }) =>
      api.post<Warning>("/warnings", data),
    revoke: (id: number) => api.post<Warning>(`/warnings/${id}/revoke`)
  },

  bans: {
    list: () => api.get<ListResponse<Ban>>("/bans"),
    create: (data: { userId: number; reason: string; durationHours: number }) =>
      api.post<Ban>("/bans", data),
    lift: (id: number) => api.post<{ ok: boolean }>(`/bans/${id}/lift`)
  },

  ranks: {
    list: () => api.get<ListResponse<RankChange>>("/rank-changes"),
    create: (data: { userId: number; direction: string; reason: string }) =>
      api.post<RankChange>("/rank-changes", data)
  },

  vacations: {
    list: () => api.get<VacationsResponse>("/vacations"),
    create: (data: { startDate: string; endDate: string; reason: string }) =>
      api.post<Vacation>("/vacations", data),
    decide: (id: number, status: "approved" | "rejected") =>
      api.post<Vacation>(`/vacations/${id}/decide`, { status }),
    remove: (id: number) => api.delete<{ ok: boolean }>(`/vacations/${id}`)
  },

  cloud: {
    list: () => api.get<CloudResponse>("/cloud"),
    upload: (formData: FormData) => api.upload<CloudFile>("/cloud", formData),
    remove: (id: number) => api.delete<{ ok: boolean }>(`/cloud/${id}`),
    downloadUrl: (id: number) => `/api/cloud/${id}/download`
  },

  notifications: {
    list: () => api.get<NotificationsResponse>("/notifications"),
    read: (id: number) => api.post<{ ok: boolean }>(`/notifications/${id}/read`),
    readAll: () => api.post<{ ok: boolean }>("/notifications/read-all")
  },

  discord: {
    get: () => api.get<DiscordStatus>("/discord"),
    update: (webhookUrl: string) => api.put<DiscordStatus>("/discord", { webhookUrl }),
    test: () => api.post<{ ok: boolean }>("/discord/test")
  },

  audit: {
    list: () => api.get<ListResponse<AuditEntry>>("/audit")
  }
};

export interface ProjectInput {
  name: string;
  description: string;
  status: string;
  progress: number;
  link: string;
}

export type { AppNotification };
