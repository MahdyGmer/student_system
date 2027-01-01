import React from 'react';

const AVATAR_COLORS = [
  ['#4f46e5', '#818cf8'],
  ['#0891b2', '#22d3ee'],
  ['#059669', '#34d399'],
  ['#d97706', '#fbbf24'],
  ['#dc2626', '#f87171'],
  ['#7c3aed', '#a78bfa'],
  ['#db2777', '#f472b6'],
  ['#2563eb', '#60a5fa'],
  ['#ea580c', '#fb923c'],
  ['#65a30d', '#a3e635'],
];

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function getColor(name: string) {
  const index = hashCode(name) % AVATAR_COLORS.length;
  return AVATAR_COLORS[index];
}

interface Props {
  name: string;
  image?: string | null;
  size?: number;
  className?: string;
}

export default function StudentAvatar({ name, image, size = 40, className = '' }: Props) {
  const [bg, text] = getColor(name);
  const initials = getInitials(name);

  if (image) {
    const src = image.startsWith('data:') || image.startsWith('http') ? image : `/storage/${image}`;
    return (
      <img
        src={src}
        alt={name}
        className={`object-cover ${className}`}
        style={{ width: size, height: size, borderRadius: 'inherit' }}
      />
    );
  }

  return (
    <div
      className={`flex items-center justify-center font-black text-white select-none ${className}`}
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, ${bg}, ${text})`,
        fontSize: Math.max(size * 0.35, 10),
        borderRadius: 'inherit',
      }}
      title={name}
    >
      {initials}
    </div>
  );
}
