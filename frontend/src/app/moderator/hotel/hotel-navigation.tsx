'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  BedDouble,
  CalendarDays,
  ClipboardList,
  Hotel,
  LayoutDashboard,
  Menu,
  ShieldCheck,
} from 'lucide-react';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { Logo } from '@/components/ui/logo';
import styles from './dashboard.module.css';

const links = [
  { href: '/moderator/hotel', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/moderator/hotel/profile', label: 'Hotel profile', icon: Hotel },
  { href: '/moderator/hotel/policies', label: 'Policies', icon: ShieldCheck },
  { href: '/moderator/hotel/rooms', label: 'Rooms', icon: BedDouble },
  {
    href: '/moderator/hotel/calendar',
    label: 'Room calendar',
    icon: CalendarDays,
  },
  {
    href: '/moderator/hotel/reservations',
    label: 'Reservations',
    icon: ClipboardList,
  },
];

export function HotelNavigation({
  activeHref = '/moderator/hotel',
}: {
  activeHref?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <aside className={`${styles.sidebar} on-dark`}>
      <div className={styles.menuHeader}>
        <Logo href="/" tone="dark" />
        <IconButton
          icon={Menu}
          label={open ? 'Close hotel menu' : 'Open hotel menu'}
          tone="dark"
          aria-expanded={open}
          aria-controls="hotel-menu"
          onClick={() => setOpen(!open)}
          className={styles.menuToggle}
        />
      </div>
      <nav
        id="hotel-menu"
        aria-label="Hotel management"
        className={`${styles.menu} ${open ? styles.menuOpen : ''}`}
      >
        {links.map(({ href, label, icon }) => (
          <Link
            key={href}
            href={href}
            prefetch={false}
            aria-current={href === activeHref ? 'page' : undefined}
          >
            <Icon icon={icon} />
            {label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
