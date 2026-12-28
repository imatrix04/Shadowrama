export type IconName =
  | 'text' | 'title' | 'image' | 'shape' | 'smile' | 'carousel' | 'globe' | 'reload' | 'pin' | 'video' | 'pause' | 'clock' | 'chart' | 'table'
  | 'slides' | 'chevronLeft' | 'chevronRight'
  | 'new' | 'save' | 'open' | 'export' | 'play' | 'undo' | 'redo'
  | 'ultra' | 'motion' | 'effects' | 'transition' | 'background' | 'palette'
  | 'animNone' | 'animFade' | 'animSlideLeft' | 'animSlideRight' | 'animSlideUp' | 'animZoom'
  | 'settings' | 'sun' | 'moon' | 'monitor' | 'lock' | 'hash' | 'align' | 'star' | 'sparkles' | 'send' | 'stop' | 'close' | 'paperclip' | 'copy' | 'trash' | 'plus' | 'layerFront' | 'layerForward' | 'layerBackward' | 'layerBack'

interface Props {
  name: IconName
  size?: number
  className?: string
}

const PATHS: Record<IconName, React.ReactNode> = {
  text: (
    <>
      <path d="M4 7h16" />
      <path d="M4 12h11" />
      <path d="M4 17h7" />
    </>
  ),
  title: (
    <>
      <path d="M5 6h14" />
      <path d="M12 6v12" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="8.5" cy="10" r="1.5" />
      <path d="M21 16l-5-5-6 6" />
    </>
  ),
  carousel: (
    <>
      <rect x="7" y="5" width="10" height="14" rx="2" />
      <path d="M4 8v8" />
      <path d="M20 8v8" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c2.6 2.7 4 5.7 4 9s-1.4 6.3-4 9c-2.6-2.7-4-5.7-4-9s1.4-6.3 4-9z" />
    </>
  ),
  reload: (
    <>
      <path d="M20 12a8 8 0 1 1-2.5-5.8" />
      <path d="M20 4v5h-5" />
    </>
  ),
  pin: (
    <>
      <path d="M9 4h6l-1 6 3 3H7l3-3z" />
      <path d="M12 13v7" />
    </>
  ),
  video: (
    <>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M10 9.5v5l4.5-2.5z" />
    </>
  ),
  table: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="2" />
      <path d="M4 10h16" />
      <path d="M10 10v9" />
      <path d="M15 10v9" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20h16" />
      <rect x="6" y="11" width="3" height="9" rx="1" />
      <rect x="10.5" y="6" width="3" height="14" rx="1" />
      <rect x="15" y="13" width="3" height="7" rx="1" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  pause: (
    <>
    <path d="M9 5v14" />
    <path d="M15 5v14" />
    </>
  ),
  shape: (
    <>
      <rect x="3" y="3" width="11" height="11" rx="1.5" />
      <circle cx="16" cy="16" r="5" />
    </>
  ),
  slides: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8" />
    </>
  ),
  chevronLeft: <path d="M15 5l-7 7 7 7" />,
  chevronRight: <path d="M9 5l7 7-7 7" />,

  ultra: (
    <>
      <path d="M12 3l1.9 4.6L18.5 9.5 13.9 11.4 12 16l-1.9-4.6L5.5 9.5l4.6-1.9z" />
      <path d="M18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z" />
    </>
  ),
  motion: (
    <>
      <path d="M3 17c4 0 5-10 9-10s5 5 9 5" />
      <circle cx="3" cy="17" r="1.4" />
    </>
  ),
  transition: (
    <>
      <rect x="2" y="6" width="8" height="12" rx="1.5" />
      <rect x="14" y="6" width="8" height="12" rx="1.5" />
      <path d="M10.5 12h3" />
      <path d="M12.2 10.5l1.5 1.5-1.5 1.5" />
    </>
  ),
  effects: (
    <>
      <circle cx="9" cy="9" r="6" />
      <circle cx="15" cy="15" r="6" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-1.6-1-1.6-1-2.9 0-1 .8-1.6 1.8-1.6H17a4 4 0 0 0 4-4C21 6.3 17 3 12 3z" />
      <path d="M7.5 12h.01M9.5 7.8h.01M14.5 7.8h.01" />
    </>
  ),
  background: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 15l4.5-4.5 3.5 3.5 5-6 5.5 6.5" />
    </>
  ),
  new: (
    <>
      <path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" />
      <path d="M14 3v5h5" />
      <path d="M12 12v4M10 14h4" />
    </>
  ),
  save: (
    <>
      <path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z" />
      <path d="M17 21v-8H7v8" />
      <path d="M7 3v5h8" />
    </>
  ),
  open: (
    <>
      <path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
    </>
  ),
  export: (
    <>
      <path d="M12 15V3" />
      <path d="M7 8l5-5 5 5" />
      <path d="M5 15v4a2 2 0 002 2h10a2 2 0 002-2v-4" />
    </>
  ),
  hash: (
    <>
      <path d="M5 9h14" />
      <path d="M5 15h14" />
      <path d="M10 4L8 20" />
      <path d="M16 4l-2 16" />
    </>
  ),
  play: <path d="M7 4l12 8-12 8z" />,
  undo: (
    <>
      <path d="M9 14L4 9l5-5" />
      <path d="M4 9h9a7 7 0 010 14H8" />
    </>
  ),
  redo: (
    <>
      <path d="M15 14l5-5-5-5" />
      <path d="M20 9h-9a7 7 0 000 14h5" />
    </>
  ),

  // Les icônes d'animation figurent le mouvement : un repère fixe (le cadre)
  // et une flèche indiquant le sens d'entrée.
  animNone: (
    <>
      <rect x="4" y="6" width="16" height="12" rx="2" />
      <path d="M4 4l16 16" />
    </>
  ),
  animFade: (
    <>
      <rect x="4" y="6" width="16" height="12" rx="2" />
      <path d="M9 6v12" strokeOpacity="0.45" />
      <path d="M14 6v12" strokeOpacity="0.75" />
    </>
  ),
  animSlideLeft: (
    <>
      <rect x="10" y="6" width="10" height="12" rx="2" />
      <path d="M7 12H2" />
      <path d="M5 9l-3 3 3 3" />
    </>
  ),
  animSlideRight: (
    <>
      <rect x="4" y="6" width="10" height="12" rx="2" />
      <path d="M17 12h5" />
      <path d="M19 9l3 3-3 3" />
    </>
  ),
  animSlideUp: (
    <>
      <rect x="6" y="3" width="12" height="10" rx="2" />
      <path d="M12 22v-5" />
      <path d="M9 19l3-3 3 3" />
    </>
  ),
  animZoom: (
    <>
      <rect x="7" y="8" width="10" height="8" rx="1.5" />
      <path d="M3 3h4M3 3v4" />
      <path d="M21 21h-4M21 21v-4" />
    </>
  ),

  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z" />,
  monitor: (
    <>
      <rect x="3" y="4" width="18" height="13" rx="1.5" />
      <path d="M8 21h8M12 17v4" />
    </>
  ),
  align: (
    <>
      <path d="M4 4v16" />
      <rect x="8" y="6" width="12" height="4" rx="1" />
      <rect x="8" y="14" width="7" height="4" rx="1" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="1.5" />
      <path d="M8 11V7a4 4 0 018 0v4" />
    </>
  ),
  star: <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" />,
  sparkles: (
    <>
      <path d="M10 4l1.6 4.4L16 10l-4.4 1.6L10 16l-1.6-4.4L4 10l4.4-1.6z" />
      <path d="M18 3v4M16 5h4" />
      <path d="M18 16v4M16 18h4" />
    </>
  ),
  smile: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 14s1.5 2 4 2 4-2 4-2" />
      <path d="M9 9.5h.01M15 9.5h.01" />
    </>
  ),
  send: <path d="M4 12l16-8-6 16-3-7z" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="2" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2.5" />
      <path d="M5 15V6.5A2.5 2.5 0 017.5 4H15" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M10 11v6M14 11v6" />
      <path d="M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4.5A1.5 1.5 0 0110.5 3h3A1.5 1.5 0 0115 4.5V7" />
    </>
  ),
  layerFront: <path d="M5 4h14M12 20V9M7 13l5-5 5 5" />,
  layerForward: <path d="M7 14l5-5 5 5" />,
  layerBackward: <path d="M7 10l5 5 5-5" />,
  layerBack: <path d="M5 20h14M12 4v11M7 11l5 5 5-5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  paperclip: <path d="M20 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.6-8.6a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9" />,
}

export default function Icon({ name, size = 16, className }: Props) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  )
}