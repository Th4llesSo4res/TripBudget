import { useState } from "react";
import type { googleProfile } from "../services/profile";
type Profile = NonNullable<ReturnType<typeof googleProfile>>;
export function Avatar({
  profile,
  large = false,
}: {
  profile: Profile;
  large?: boolean;
}) {
  const [failed, setFailed] = useState("");
  const size = large ? 58 : 32;
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-grid",
        placeItems: "center",
        width: size,
        height: size,
        flexShrink: 0,
        background: "var(--tint)",
        color: "var(--accent)",
        fontWeight: 800,
        fontSize: large ? 20 : 13,
        borderRadius: "50%",
        overflow: "hidden",
      }}
    >
      {profile.photo && profile.photo !== failed ? (
        <img
          alt=""
          referrerPolicy="no-referrer"
          src={profile.photo}
          style={{ width: size, height: size, objectFit: "cover" }}
          onError={() => setFailed(profile.photo!)}
        />
      ) : (
        profile.initials
      )}
    </span>
  );
}
