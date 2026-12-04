import { UserRole } from '../types';

export interface RolePermissions {
  canManageAnnouncements: boolean;
  canManageSchedules: boolean;
  canManagePodcasts: boolean;
  canUploadSongs: boolean;
  canControlLiveRadio: boolean;
  canApproveHostApplications: boolean;
  canPromoteRemoveHosts: boolean;
  canManageUsers: boolean;
  canViewAnalytics: boolean;
  canManageSongRequests: boolean;
  canRequestSongs: boolean;
  canChatLive: boolean;
  canDeleteChats: boolean;
  canApplyForHost: boolean;
}

export const getRolePermissions = (role?: UserRole): RolePermissions => {
  switch (role) {
    case 'admin':
      return {
        canManageAnnouncements: true,
        canManageSchedules: true,
        canManagePodcasts: true,
        canUploadSongs: true,
        canControlLiveRadio: true,
        canApproveHostApplications: true,
        canPromoteRemoveHosts: true,
        canManageUsers: true,
        canViewAnalytics: true,
        canManageSongRequests: true,
        canRequestSongs: true,
        canChatLive: true,
        canDeleteChats: true,
        canApplyForHost: false, // Already Admin
      };

    case 'broadcaster': // Radio Host
      return {
        canManageAnnouncements: true,
        canManageSchedules: true,
        canManagePodcasts: true,
        canUploadSongs: true,
        canControlLiveRadio: true,
        canApproveHostApplications: false, // Radio Hosts cannot approve applications
        canPromoteRemoveHosts: false,     // Radio Hosts cannot promote or remove users
        canManageUsers: false,            // Radio Hosts cannot manage admin accounts
        canViewAnalytics: true,
        canManageSongRequests: true,      // Accept or play song requests
        canRequestSongs: true,
        canChatLive: true,
        canDeleteChats: false,
        canApplyForHost: false, // Already an approved host
      };

    case 'student':
      return {
        canManageAnnouncements: false,
        canManageSchedules: false,
        canManagePodcasts: false,
        canUploadSongs: false,
        canControlLiveRadio: false,
        canApproveHostApplications: false,
        canPromoteRemoveHosts: false,
        canManageUsers: false,
        canViewAnalytics: false,
        canManageSongRequests: false,
        canRequestSongs: true,
        canChatLive: true,
        canDeleteChats: false,
        canApplyForHost: true,
      };

    case 'faculty':
      return {
        canManageAnnouncements: false,
        canManageSchedules: false,
        canManagePodcasts: false,
        canUploadSongs: false,
        canControlLiveRadio: false,
        canApproveHostApplications: false,
        canPromoteRemoveHosts: false,
        canManageUsers: false,
        canViewAnalytics: false,
        canManageSongRequests: false,
        canRequestSongs: true,
        canChatLive: true,
        canDeleteChats: false,
        canApplyForHost: true,
      };

    case 'guest':
    default:
      return {
        canManageAnnouncements: false,
        canManageSchedules: false,
        canManagePodcasts: false,
        canUploadSongs: false,
        canControlLiveRadio: false,
        canApproveHostApplications: false,
        canPromoteRemoveHosts: false,
        canManageUsers: false,
        canViewAnalytics: false,
        canManageSongRequests: false,
        canRequestSongs: true,  // Registered guests can submit song requests
        canChatLive: true,      // Registered guests can participate in live chat
        canDeleteChats: false,
        canApplyForHost: false, // Guests cannot apply for Radio Host
      };
  }
};
