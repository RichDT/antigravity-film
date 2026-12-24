// The hex icon for each general category type, shared by the person header tickets and the awards history cards.
import { Film, Clapperboard, UserStar, PenTool, Camera, Music, Award } from "lucide-react";
import type React from "react";

export const GROUP_ICONS: Record<string, React.ElementType> = {
  film: Film, directing: Clapperboard, acting: UserStar, writing: PenTool, visual: Camera, sound: Music,
};
export const groupIcon = (id: string): React.ElementType => GROUP_ICONS[id] ?? Award;
