'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, CheckCircle2, Plane, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Icon } from '@/components/ui/icon';
import { SelectField } from '@/components/ui/select-field';
import { TextField } from '@/components/ui/text-field';
import { apiFetch } from '@/lib/api/client';
import { ErrorCode, isApiError } from '@/lib/api/errors';
import type { Schemas } from '@/lib/api/types';
import {
  createAirlineSchema,
  createHotelSchema,
  type CreateAirlineFormValues,
  type CreateHotelFormValues,
} from '@/lib/validation/provider';
import styles from './new-provider.module.css';

export type CityOption = {
  id: string;
  label: string;
};

export type NewProviderFormProps =
  | { type: 'airline'; cities?: undefined }
  | { type: 'hotel'; cities: CityOption[] };

type CreatedProvider = {
  id: string;
  type: 'airline' | 'hotel';
  name: string;
  code?: string;
};

const STAR_RATING_OPTIONS = [
  { value: '', label: 'Not rated' },
  { value: '1', label: '1 star' },
  { value: '2', label: '2 stars' },
  { value: '3', label: '3 stars' },
  { value: '4', label: '4 stars' },
  { value: '5', label: '5 stars' },
];

function CreatedSuccessPanel({ created }: { created: CreatedProvider }) {
  return (
    <section
      aria-labelledby="created-heading"
      className={styles.successCard}
      role="status"
    >
      <div className={styles.successHeader}>
        <span className={styles.successIcon}>
          <Icon icon={CheckCircle2} size={24} />
        </span>
        <div>
          <h2 id="created-heading" className="type-section-title">
            {created.name} created
          </h2>
          <p className={`${styles.subtitle} type-body-sm`}>
            {created.type === 'airline'
              ? `Airline${created.code ? ` (${created.code})` : ''} is ready. Add its moderator so they can manage flights and policies.`
              : 'Hotel is ready. Add its moderator so they can manage rooms and reservations.'}
          </p>
        </div>
      </div>

      <div className={styles.successActions}>
        <Button
          variant="primary"
          iconStart={UserPlus}
          href={`/admin/accounts/new-moderator?type=${created.type}&providerId=${created.id}`}
          prefetch={false}
        >
          Add its moderator
        </Button>
        <Button variant="secondary" href="/admin/providers" prefetch={false}>
          Back to providers
        </Button>
      </div>
    </section>
  );
}

function AirlineForm({
  onCreated,
}: {
  onCreated: (created: CreatedProvider) => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CreateAirlineFormValues>({
    resolver: zodResolver(createAirlineSchema),
    defaultValues: { name: '', code: '' },
  });

  const submitAirline = async (values: CreateAirlineFormValues) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setSubmitting(true);
    setFormError(null);

    try {
      const created = await apiFetch<Schemas['AirlineResponseDto']>(
        '/airlines',
        {
          method: 'POST',
          json: {
            name: values.name,
            code: values.code,
          },
        },
      );
      onCreated({
        id: created._id,
        type: 'airline',
        name: created.name,
        code: created.code,
      });
    } catch (error) {
      if (isApiError(error)) {
        let mappedCode = false;
        let mappedAny = false;
        for (const detail of error.details) {
          if (detail.field === 'name' || detail.field === 'code') {
            setError(detail.field, { message: detail.message });
            mappedAny = true;
            if (detail.field === 'code') mappedCode = true;
          }
        }
        if (
          !mappedCode &&
          (error.statusCode === 409 || error.code === ErrorCode.Conflict)
        ) {
          setError('code', { message: error.message });
          mappedAny = true;
        }
        if (!mappedAny) {
          setFormError(error.message);
        }
      } else {
        setFormError('Could not create airline. Please try again.');
      }
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const codeField = register('code', {
    onChange: (event) => {
      event.target.value = String(event.target.value).toUpperCase();
    },
    onBlur: (event) => {
      event.target.value = String(event.target.value).trim().toUpperCase();
    },
  });

  return (
    <form
      className={styles.form}
      onSubmit={(event) => void handleSubmit(submitAirline)(event)}
      noValidate
    >
      {formError && <ErrorBanner message={formError} />}

      <TextField
        label="Airline name"
        required
        disabled={submitting}
        placeholder="Cairo Air"
        error={errors.name?.message}
        {...register('name')}
      />

      <TextField
        label="Airline code"
        required
        disabled={submitting}
        placeholder="CA"
        hint="2 or 3 letters or digits (A–Z, 0–9)."
        error={errors.code?.message}
        {...codeField}
      />

      <div className={styles.actions}>
        <Button
          type="submit"
          variant="primary"
          iconStart={Plane}
          loading={submitting}
          disabled={submitting}
          aria-busy={submitting || undefined}
        >
          {submitting ? 'Creating airline...' : 'Create airline'}
        </Button>
      </div>
    </form>
  );
}

function HotelForm({
  cities,
  onCreated,
}: {
  cities: CityOption[];
  onCreated: (created: CreatedProvider) => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CreateHotelFormValues>({
    resolver: zodResolver(createHotelSchema),
    defaultValues: { name: '', address: '', cityId: '', starRating: '' },
  });

  const submitHotel = async (values: CreateHotelFormValues) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setSubmitting(true);
    setFormError(null);

    const payload: Schemas['CreateHotelDto'] = {
      name: values.name,
      address: values.address,
      cityId: values.cityId,
    };
    if (values.starRating !== '') {
      payload.starRating = Number(values.starRating);
    }

    try {
      const created = await apiFetch<Schemas['HotelProfileResponseDto']>(
        '/hotels',
        {
          method: 'POST',
          json: payload,
        },
      );
      onCreated({
        id: created._id,
        type: 'hotel',
        name: created.name,
      });
    } catch (error) {
      if (isApiError(error)) {
        let mappedAny = false;
        for (const detail of error.details) {
          if (
            detail.field === 'name' ||
            detail.field === 'address' ||
            detail.field === 'cityId' ||
            detail.field === 'starRating'
          ) {
            setError(detail.field, { message: detail.message });
            mappedAny = true;
          }
        }
        if (!mappedAny) {
          setFormError(error.message);
        }
      } else {
        setFormError('Could not create hotel. Please try again.');
      }
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const cityOptions = [
    { value: '', label: 'Select a city' },
    ...cities.map((city) => ({ value: city.id, label: city.label })),
  ];

  return (
    <form
      className={styles.form}
      onSubmit={(event) => void handleSubmit(submitHotel)(event)}
      noValidate
    >
      {formError && <ErrorBanner message={formError} />}

      <TextField
        label="Hotel name"
        required
        disabled={submitting}
        placeholder="Nile View Hotel"
        error={errors.name?.message}
        {...register('name')}
      />

      <TextField
        label="Address"
        required
        disabled={submitting}
        placeholder="12 Corniche El Nil"
        error={errors.address?.message}
        {...register('address')}
      />

      <SelectField
        label="City"
        required
        disabled={submitting}
        options={cityOptions}
        error={errors.cityId?.message}
        {...register('cityId')}
      />

      <SelectField
        label="Star rating"
        disabled={submitting}
        options={STAR_RATING_OPTIONS}
        error={errors.starRating?.message}
        {...register('starRating')}
      />

      <div className={styles.actions}>
        <Button
          type="submit"
          variant="primary"
          iconStart={Building2}
          loading={submitting}
          disabled={submitting}
          aria-busy={submitting || undefined}
        >
          {submitting ? 'Creating hotel...' : 'Create hotel'}
        </Button>
      </div>
    </form>
  );
}

export function NewProviderForm({ type, cities }: NewProviderFormProps) {
  const [created, setCreated] = useState<CreatedProvider | null>(null);

  return (
    <main id="main" className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerText}>
          <h1 className="type-page-title">New provider</h1>
          <p className={`${styles.subtitle} type-body-sm`}>
            Register an airline or hotel, then assign its moderator.
          </p>
        </div>
        <Button variant="secondary" href="/admin/providers" prefetch={false}>
          Back to providers
        </Button>
      </header>

      {created ? (
        <CreatedSuccessPanel created={created} />
      ) : (
        <>
          <nav aria-label="Provider type" className={styles.typeSwitch}>
            <Link
              href="/admin/providers/new?type=airline"
              prefetch={false}
              className={styles.switchLink}
              aria-current={type === 'airline' ? 'page' : undefined}
            >
              Airline
            </Link>
            <Link
              href="/admin/providers/new?type=hotel"
              prefetch={false}
              className={styles.switchLink}
              aria-current={type === 'hotel' ? 'page' : undefined}
            >
              Hotel
            </Link>
          </nav>

          {type === 'airline' ? (
            <AirlineForm onCreated={setCreated} />
          ) : (
            <HotelForm cities={cities} onCreated={setCreated} />
          )}
        </>
      )}
    </main>
  );
}
