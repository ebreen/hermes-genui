// One person: a round photo (their initials when there is no photo, the host loads no remote images, or the photo
// fails to load), then the name and the role. The name is a link only when the host can open things outside.
import { useContext, useState } from "react";
import { HostCapsContext } from "../../core/info/context";
import type { PersonBlock } from "./read";

/** The letters in the round photo's place: the first and last word's first letters, in capitals.
 *  "Ada Lovelace" → "AL";  "Ada King Lovelace" → "AL";  "Cher" → "C" */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = Array.from(words[0] ?? "")[0] ?? "";
  const last = words.length > 1 ? Array.from(words[words.length - 1])[0] : "";
  return (first + last).toLocaleUpperCase();
}

export function Person({ name, role, image, url }: Omit<PersonBlock, "type">) {
  const { remoteImages, openOutside } = useContext(HostCapsContext);
  const [failed, setFailed] = useState(false);
  const photo = image && remoteImages && !failed;
  return (
    <div className="hb-person">
      <div className="hb-person-photo" aria-hidden="true">
        {photo
          ? <img src={image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
          : initialsOf(name)}
      </div>
      <div className="hb-person-words">
        <div className="hb-person-name">
          {url && openOutside ? <a href={url} target="_blank" rel="noreferrer">{name}</a> : name}
        </div>
        {role && <div className="hb-person-role">{role}</div>}
      </div>
    </div>
  );
}
