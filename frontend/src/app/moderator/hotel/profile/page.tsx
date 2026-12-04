import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Avatar } from '@/components/ui/avatar';
import { TextLink } from '@/components/ui/text-link';
import { requireRole } from '@/lib/auth';
import { isApiError } from '@/lib/api/errors';
import { serverFetch } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import { HotelNavigation } from '../hotel-navigation';
import layout from '../dashboard.module.css';
import { loadProfileCities } from './data';
import { HotelProfileForm } from './hotel-profile-form';

export const metadata: Metadata = {
  title: 'Hotel profile | Voyara',
  robots: { index: false, follow: false },
};

export default async function HotelProfilePage() {
  const me = await requireRole('hotel_moderator');
  if (me.moderatorOf?.providerType !== 'hotel') notFound();

  const [hotel, cities] = await Promise.all([
    serverFetch<Schemas['HotelProfileResponseDto']>(
      `/hotels/${encodeURIComponent(me.moderatorOf.providerId)}`,
    ).catch((error: unknown) => {
      if (isApiError(error) && error.statusCode === 404) notFound();
      throw error;
    }),
    loadProfileCities(),
  ]);

  return (
    <div className={layout.frame}>
      <HotelNavigation activeHref="/moderator/hotel/profile" />
      <main id="main" className={layout.main}>
        <header className={layout.topBar}>
          <div>
            <p className="type-label">Hotel moderator</p>
            <h1 className="type-page-title">Hotel profile</h1>
            <p className={layout.hotelName}>{hotel.name}</p>
          </div>
          <Avatar name={me.name} />
        </header>
        <TextLink href="/moderator/hotel" prefetch={false}>
          Back to dashboard
        </TextLink>
        <HotelProfileForm hotel={hotel} cities={cities} />
      </main>
    </div>
  );
}
