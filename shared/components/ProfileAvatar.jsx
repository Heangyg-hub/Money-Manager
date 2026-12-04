import { resolveAvatarSrc } from '../utils/resolveAvatarSrc';

/** Avatar image or initial letter fallback. */
export default function ProfileAvatar({ avatarUrl, name, role = 'user', className = '' }) {
  const initial = (name?.trim()?.[0] || '?').toUpperCase();
  const src = resolveAvatarSrc(avatarUrl);

  if (src) {
    return (
      <div className={`profile-avatar profile-avatar--image ${className}`.trim()} data-role={role}>
        <img src={src} alt="" className="profile-avatar-img" />
      </div>
    );
  }

  return (
    <div
      className={`sidebar-profile-avatar profile-avatar profile-avatar--initial ${className}`.trim()}
      data-role={role}
      aria-hidden="true"
    >
      {initial}
    </div>
  );
}
