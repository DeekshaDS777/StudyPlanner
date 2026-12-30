const iconProps = (size = 18, className = '') => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  className,
  'aria-hidden': true
});

export const BrandMark = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="2.5" y="2.5" width="19" height="19" rx="6" fill="currentColor" />
    <path d="M7.5 9.25h9M7.5 13h6M7.5 16.5h3.5" stroke="#F6F4EF" strokeWidth="1.9" strokeLinecap="round" />
    <circle cx="16.5" cy="15.5" r="2" fill="#E8B86D" />
  </svg>
);

export const LayoutIcon = ({ size = 18, className = '' }) => (
  <svg {...iconProps(size, className)}>
    <rect x="3" y="3" width="7" height="7" rx="1.8" />
    <rect x="14" y="3" width="7" height="7" rx="1.8" />
    <rect x="14" y="14" width="7" height="7" rx="1.8" />
    <rect x="3" y="14" width="7" height="7" rx="1.8" />
  </svg>
);

export const TimerIcon = ({ size = 18, className = '' }) => (
  <svg {...iconProps(size, className)}>
    <circle cx="12" cy="13" r="8" />
    <path d="M12 9v4l2.5 2.5" />
    <path d="M9.5 2.5h5" />
    <path d="M12 2.5V5" />
  </svg>
);

export const CalendarIcon = ({ size = 18, className = '' }) => (
  <svg {...iconProps(size, className)}>
    <rect x="3" y="4.5" width="18" height="16.5" rx="2.5" />
    <path d="M8 2.5v4M16 2.5v4M3 9.5h18" />
  </svg>
);

export const CheckCircleIcon = ({ size = 18, className = '' }) => (
  <svg {...iconProps(size, className)}>
    <circle cx="12" cy="12" r="9" />
    <path d="m8.75 12.25 2.25 2.25 4.5-4.75" />
  </svg>
);

export const NotebookIcon = ({ size = 18, className = '' }) => (
  <svg {...iconProps(size, className)}>
    <path d="M6 3.5h11a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 6 3.5Z" />
    <path d="M8.5 3.5v17" />
    <path d="M12 8.5h4M12 12h4" />
  </svg>
);

export const PlayIcon = ({ size = 16, className = '' }) => (
  <svg {...iconProps(size, className)} fill="currentColor" stroke="none">
    <path d="M7.5 5.6v12.8c0 .85.94 1.36 1.66.9l10.2-6.4a1.06 1.06 0 0 0 0-1.8L9.16 4.7a1.06 1.06 0 0 0-1.66.9Z" />
  </svg>
);

export const PauseIcon = ({ size = 16, className = '' }) => (
  <svg {...iconProps(size, className)} fill="currentColor" stroke="none">
    <rect x="6.5" y="5" width="4" height="14" rx="1.4" />
    <rect x="13.5" y="5" width="4" height="14" rx="1.4" />
  </svg>
);

export const ResetIcon = ({ size = 16, className = '' }) => (
  <svg {...iconProps(size, className)}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3.5V8h4.5" />
  </svg>
);

export const SkipIcon = ({ size = 16, className = '' }) => (
  <svg {...iconProps(size, className)}>
    <path d="m5.5 6.5 8 5.5-8 5.5V6.5Z" />
    <path d="M18 6v12" />
  </svg>
);

export const PlusIcon = ({ size = 16, className = '' }) => (
  <svg {...iconProps(size, className)}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const TrashIcon = ({ size = 15, className = '' }) => (
  <svg {...iconProps(size, className)}>
    <path d="M4 6.5h16" />
    <path d="M9.5 6.5V4.8c0-.44.36-.8.8-.8h3.4c.44 0 .8.36.8.8v1.7" />
    <path d="M6.5 6.5l.8 12.2a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12.2" />
  </svg>
);

export const SearchIcon = ({ size = 15, className = '' }) => (
  <svg {...iconProps(size, className)}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.8-3.8" />
  </svg>
);

export const CheckIcon = ({ size = 13, className = '' }) => (
  <svg {...iconProps(size, className)} strokeWidth={2.4}>
    <path d="m5 12.5 4.2 4.2L19 7" />
  </svg>
);

export const ArrowRightIcon = ({ size = 14, className = '' }) => (
  <svg {...iconProps(size, className)}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export const EditIcon = ({ size = 15, className = '' }) => (
  <svg {...iconProps(size, className)}>
    <path d="M12 20h8.5" />
    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);
