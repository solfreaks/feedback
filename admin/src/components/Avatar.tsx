import { useState } from "react";

interface AvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: number;
  className?: string;
}

// Muted tones from the palette, picked by name so each person keeps a colour.
const TONES = [
  "bg-pine-100 text-pine-800",
  "bg-dusk-100 text-dusk-800",
  "bg-ochre-100 text-ochre-800",
  "bg-gray-200 text-gray-700",
  "bg-brick-100 text-brick-800",
];

function toneFor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return TONES[h % TONES.length];
}

export default function Avatar({ name, avatarUrl, size = 32, className = "" }: AvatarProps) {
  const [imgError, setImgError] = useState(false);
  const fontSize = size <= 24 ? "text-[10px]" : size <= 32 ? "text-xs" : size <= 40 ? "text-sm" : "text-base";

  if (avatarUrl && !imgError) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`rounded-full object-cover flex-shrink-0 ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <div
      className={`rounded-full ${toneFor(name)} flex items-center justify-center font-semibold flex-shrink-0 ${fontSize} ${className}`}
      aria-hidden
      style={{ width: size, height: size }}
    >
      {name.charAt(0).toUpperCase()}
    </div>
  );
}
