import Svg, { Path } from "react-native-svg";
import { useColors } from "./theme";

const PATHS = {
  charts: "M12 4.5a7.5 7.5 0 1 0 7.5 7.5H12zM15.5 3.5a7 7 0 0 1 5 5h-5z",
  home: "M4.5 11 12 4.5 19.5 11M6.5 9.5v10h11v-10M10 19.5v-5h4v5",
  saved: "M7 4h10v16l-5-4-5 4z",
  share: "M12 15V4M8 7.5 12 3.5l4 4M5 12v7.5h14V12",
  plus: "M12 5.5v13M5.5 12h13",
  trash: "M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7M10.5 10.5v5.5M13.5 10.5v5.5",
  search: "M10.5 5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM15 15l4.5 4.5",
  loan: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
  months: "M5 6h14v14H5zM5 10.5h14M9 3.5V7M15 3.5V7",
  statement: "M7 3.5h7l4 4V20.5H7zM14 3.5v4h4M10 12h5M10 16h5",
  settings:
    "M12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6zM10.2 5.6L10.5 3.1L13.5 3.1L13.8 5.6L15.3 6.3L17.2 4.7L19.3 6.8L17.7 8.7L18.4 10.2L20.9 10.5L20.9 13.5L18.4 13.8L17.7 15.3L19.3 17.2L17.2 19.3L15.3 17.7L13.8 18.4L13.5 20.9L10.5 20.9L10.2 18.4L8.7 17.7L6.8 19.3L4.7 17.2L6.3 15.3L5.6 13.8L3.1 13.5L3.1 10.5L5.6 10.2L6.3 8.7L4.7 6.8L6.8 4.7L8.7 6.3z",
  back: "M14.5 5.5 8 12l6.5 6.5",
  next: "M9.5 5.5 16 12l-6.5 6.5",
  down: "M6 9.5 12 15.5 18 9.5",
  copy: "M9 9h10.5v10.5H9zM15 9V4.5H4.5V15H9",
  check: "M5 12.5 10 17.5 19.5 7",
  alert: "M12 4 21 19.5H3zM12 10v4.2M12 16.9v.1",
} as const;

export type IconName = keyof typeof PATHS;

export const Icon = ({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) => {
  const c = useColors();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <Path
        d={PATHS[name]}
        stroke={color ?? c.ink}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};
